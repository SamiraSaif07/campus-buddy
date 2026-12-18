import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

// The fixtures load .env, so they must come before any file that creates the pool.
import {
  addStudent, addSwipe, closeSandbox, openSandbox, pool, skipReason,
} from './helpers/db-fixtures.js';
import { hashPassword } from '../server/helpers/password.js';
import { deleteAccount } from '../server/routes/account.js';
import { checkReason, listBuddies, maxReasonLength, reportBuddy } from '../server/routes/buddies.js';
import { countBuddies, countSwipesToday, getDeck, recordSwipe } from '../server/routes/deck.js';
import { getMatchDetails, getStudentCard } from '../server/routes/match-revealed.js';

after(() => pool.end());

async function inSandbox(run) {
  const db = await openSandbox();
  try {
    await run(db);
  } finally {
    await closeSandbox(db);
  }
}

async function addMatch(db, first, second) {
  await addSwipe(db, first, second, 'like');
  await addSwipe(db, second, first, 'like');
}

async function directionOf(db, swiperId, targetId) {
  const result = await db.query('SELECT direction FROM swipes WHERE swiper_id = $1 AND target_id = $2', [swiperId, targetId]);
  return result.rows[0]?.direction;
}

async function allReports(db) {
  return (await db.query('SELECT * FROM reports ORDER BY created_at')).rows;
}

describe('Batch 3: report reason', () => {
  test('the reason is optional, trimmed, and limited in length', () => {
    assert.deepEqual(checkReason(undefined), { ok: true, reason: null });
    assert.deepEqual(checkReason(null), { ok: true, reason: null });
    assert.deepEqual(checkReason('   '), { ok: true, reason: null });
    assert.deepEqual(checkReason('  Rude messages \n'), { ok: true, reason: 'Rude messages' });
    assert.equal(checkReason('a'.repeat(maxReasonLength)).ok, true);
    assert.equal(checkReason('a'.repeat(maxReasonLength + 1)).ok, false);
    assert.equal(checkReason({ text: 'x' }).ok, false);
  });
});

describe('Batch 3: report / unmatch', { skip: skipReason }, () => {
  test('my like becomes a pass, the match ends for both, and one report is logged', () => inSandbox(async (db) => {
    const lina = await addStudent(db, { firstName: 'Lina' });
    const dana = await addStudent(db, { firstName: 'Dana' });
    const sara = await addStudent(db, { firstName: 'Sara' });
    await addMatch(db, lina, dana);
    await addMatch(db, lina, sara);
    const now = new Date('2026-12-18T19:00:00Z');

    const result = await reportBuddy(db, lina, dana, 'Rude messages', now);
    assert.deepEqual(result, { status: 'reported', buddy_count: 1 });

    assert.equal(await directionOf(db, lina, dana), 'pass');
    assert.equal(await directionOf(db, dana, lina), 'like', 'the other student\'s own swipe is not rewritten');
    assert.deepEqual((await listBuddies(db, lina)).map((buddy) => buddy.first_name), ['Sara'], 'other matches stay');
    assert.deepEqual(await listBuddies(db, dana), []);
    assert.equal(await countBuddies(db, dana), 0);

    const [report, ...others] = await allReports(db);
    assert.equal(others.length, 0);
    assert.match(report.id, /^RPT_[0-9a-f]{16}$/);
    assert.equal(report.reporter_id, lina);
    assert.equal(report.reported_id, dana);
    assert.equal(report.reason, 'Rude messages');
    assert.equal(report.created_at.toISOString(), now.toISOString());
  }));

  test('contact details and the card close for both students at once', () => inSandbox(async (db) => {
    const lina = await addStudent(db);
    const dana = await addStudent(db);
    await addMatch(db, lina, dana);
    assert.ok(await getMatchDetails(db, dana, lina));

    await reportBuddy(db, lina, dana, null);
    for (const [viewer, other] of [[lina, dana], [dana, lina]]) {
      assert.equal(await getMatchDetails(db, viewer, other), null);
      assert.equal(await getStudentCard(db, viewer, other), null);
    }
  }));

  test('neither student comes back in the other\'s deck, they cannot re-match, and no daily swipe is used', () => inSandbox(async (db) => {
    const lina = await addStudent(db);
    const dana = await addStudent(db);
    const stranger = await addStudent(db);
    await addMatch(db, lina, dana);
    await reportBuddy(db, lina, dana, null);

    for (const viewer of [lina, dana]) {
      assert.deepEqual((await getDeck(db, viewer)).cards.map((card) => card.id), [stranger]);
      assert.equal(await countSwipesToday(db, viewer), 0);
    }
    assert.equal((await recordSwipe(db, lina, dana, 'like')).status, 'duplicate');
    assert.equal((await recordSwipe(db, dana, lina, 'like')).status, 'duplicate');
    assert.equal(await countBuddies(db, lina), 0);
  }));

  test('without a reason the report is still logged, with NULL', () => inSandbox(async (db) => {
    const lina = await addStudent(db);
    const dana = await addStudent(db);
    await addMatch(db, lina, dana);
    await reportBuddy(db, lina, dana, checkReason('').reason);
    const reports = await allReports(db);
    assert.equal(reports.length, 1);
    assert.equal(reports[0].reason, null);
  }));

  test('a second tap ends nothing and logs nothing', () => inSandbox(async (db) => {
    const lina = await addStudent(db);
    const dana = await addStudent(db);
    await addMatch(db, lina, dana);
    await reportBuddy(db, lina, dana, 'First');
    assert.deepEqual(await reportBuddy(db, lina, dana, 'Second'), { status: 'not_found', buddy_count: 0 });
    assert.deepEqual((await allReports(db)).map((report) => report.reason), ['First']);
  }));

  test('only a mutual match can be reported; every other swipe stays as it was', () => inSandbox(async (db) => {
    const lina = await addStudent(db);
    const likedOnly = await addStudent(db);
    const passedBack = await addStudent(db);
    const likesLina = await addStudent(db);
    await addSwipe(db, lina, likedOnly, 'like');
    await addSwipe(db, lina, passedBack, 'like');
    await addSwipe(db, passedBack, lina, 'pass');
    await addSwipe(db, likesLina, lina, 'like');

    for (const target of [likedOnly, passedBack, likesLina, lina, 'STU_0000000000000000']) {
      assert.equal((await reportBuddy(db, lina, target, 'x')).status, 'not_found');
    }
    assert.equal(await directionOf(db, lina, likedOnly), 'like');
    assert.equal(await directionOf(db, lina, passedBack), 'like');
    assert.equal(await directionOf(db, likesLina, lina), 'like');
    assert.deepEqual(await allReports(db), []);
  }));

  test('delete account keeps every report: mine lose my name, the ones about me keep my email', () => inSandbox(async (db) => {
    const linaEmail = '202599901@students.asu.edu.jo';
    const lina = await addStudent(db, { email: linaEmail });
    const dana = await addStudent(db);
    const sara = await addStudent(db);
    await addMatch(db, lina, dana);
    await addMatch(db, sara, lina);
    await addMatch(db, sara, dana);
    await reportBuddy(db, lina, dana, 'Sent by Lina', new Date('2026-12-18T08:00:00Z'));
    await reportBuddy(db, sara, lina, 'About Lina', new Date('2026-12-18T09:00:00Z'));
    await reportBuddy(db, sara, dana, 'Not about Lina', new Date('2026-12-18T10:00:00Z'));
    await db.query('UPDATE students SET password_hash = $2 WHERE id = $1', [lina, await hashPassword('right-password')]);

    assert.deepEqual(await deleteAccount(db, lina, 'right-password'), { status: 'deleted' });
    assert.equal((await db.query('SELECT 1 FROM students WHERE id = $1', [lina])).rowCount, 0);

    const kept = (await allReports(db)).map((report) => [report.reason, report.reporter_id, report.reported_id, report.reported_email]);
    assert.deepEqual(kept, [
      ['Sent by Lina', null, dana, null],
      ['About Lina', sara, null, linaEmail],
      ['Not about Lina', sara, dana, null],
    ]);
  }));

  test('a report survives both accounts being deleted, and a new sign-up with the same email', () => inSandbox(async (db) => {
    const linaEmail = '202599902@students.asu.edu.jo';
    const lina = await addStudent(db, { email: linaEmail });
    const sara = await addStudent(db);
    await addMatch(db, sara, lina);
    await reportBuddy(db, sara, lina, 'Rude messages');
    const passwordHash = await hashPassword('right-password');
    await db.query('UPDATE students SET password_hash = $1', [passwordHash]);

    for (const student of [lina, sara]) {
      assert.deepEqual(await deleteAccount(db, student, 'right-password'), { status: 'deleted' });
    }
    await addStudent(db, { email: linaEmail });

    const [report, ...others] = await allReports(db);
    assert.equal(others.length, 0);
    assert.equal(report.reason, 'Rude messages');
    assert.equal(report.reporter_id, null);
    assert.equal(report.reported_id, null);
    assert.equal(report.reported_email, linaEmail);
  }));

  test('a wrong password leaves the reports exactly as they were', () => inSandbox(async (db) => {
    const lina = await addStudent(db);
    const sara = await addStudent(db);
    await addMatch(db, sara, lina);
    await reportBuddy(db, sara, lina, 'About Lina');
    await db.query('UPDATE students SET password_hash = $2 WHERE id = $1', [lina, await hashPassword('right-password')]);

    assert.deepEqual(await deleteAccount(db, lina, 'wrong-password'), { status: 'wrong_password' });
    const [report] = await allReports(db);
    assert.equal(report.reported_id, lina);
    assert.equal(report.reported_email, null);
  }));
});

describe('Batch 5: a reported student who deletes their account and signs up again', { skip: skipReason }, () => {
  const linaEmail = '202599903@students.asu.edu.jo';

  async function deckIds(db, viewer) {
    return (await getDeck(db, viewer)).cards.map((card) => card.id).sort();
  }

  // Deletes through the real route logic, then signs the same email up again under a new id.
  async function leaveAndReturn(db, studentId, email) {
    await db.query('UPDATE students SET password_hash = $2 WHERE id = $1', [studentId, await hashPassword('right-password')]);
    assert.deepEqual(await deleteAccount(db, studentId, 'right-password'), { status: 'deleted' });
    return addStudent(db, { email });
  }

  test('stays out of the reporter\'s deck, and the reporter stays out of theirs', () => inSandbox(async (db) => {
    const sara = await addStudent(db);
    const lina = await addStudent(db, { email: linaEmail });
    const stranger = await addStudent(db);
    await addMatch(db, sara, lina);
    await reportBuddy(db, sara, lina, 'Rude messages');

    const returned = await leaveAndReturn(db, lina, linaEmail);
    assert.notEqual(returned, lina);
    assert.deepEqual(await deckIds(db, sara), [stranger]);
    assert.deepEqual(await deckIds(db, returned), [stranger]);
    assert.deepEqual(await deckIds(db, stranger), [sara, returned].sort(), 'students who never reported anyone still see both');
  }));

  test('cannot be swiped by the reporter or swipe them, even with a hand-made request', () => inSandbox(async (db) => {
    const sara = await addStudent(db);
    const lina = await addStudent(db, { email: linaEmail });
    await addMatch(db, sara, lina);
    await reportBuddy(db, sara, lina, null);
    const returned = await leaveAndReturn(db, lina, linaEmail);

    assert.equal((await recordSwipe(db, sara, returned, 'like')).status, 'not_found');
    assert.equal((await recordSwipe(db, returned, sara, 'like')).status, 'not_found');
    assert.equal((await db.query('SELECT 1 FROM swipes')).rowCount, 0);
    assert.equal(await countSwipesToday(db, sara), 0, 'a refused swipe is not counted');
    assert.equal((await getDeck(db, sara)).status, 'deck_exhausted');
  }));

  test('stays out after leaving and returning a second time', () => inSandbox(async (db) => {
    const sara = await addStudent(db);
    const lina = await addStudent(db, { email: linaEmail });
    await addMatch(db, sara, lina);
    await reportBuddy(db, sara, lina, null);

    const returned = await leaveAndReturn(db, lina, linaEmail);
    await leaveAndReturn(db, returned, linaEmail);
    assert.deepEqual(await deckIds(db, sara), []);
  }));

  test('a student who leaves and returns without a report shows up as usual', () => inSandbox(async (db) => {
    const sara = await addStudent(db);
    const lina = await addStudent(db, { email: linaEmail });
    const dana = await addStudent(db);
    await addMatch(db, sara, lina);
    await addMatch(db, sara, dana);
    await reportBuddy(db, sara, dana, 'About somebody else');

    const returned = await leaveAndReturn(db, lina, linaEmail);
    assert.deepEqual(await deckIds(db, sara), [returned]);
    assert.equal((await recordSwipe(db, sara, returned, 'like')).status, 'recorded');
  }));
});
