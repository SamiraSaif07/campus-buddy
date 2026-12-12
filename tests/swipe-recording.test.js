import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

// The fixtures load .env, so they must come before any file that creates the pool.
import {
  addStudent, addSwipe, addViewLogs, closeSandbox, openSandbox, pool, skipReason,
} from './helpers/db-fixtures.js';
import { countSwipesToday, getDeck, recordSwipe } from '../server/routes/deck.js';

after(() => pool.end());

async function inSandbox(run) {
  const db = await openSandbox();
  try {
    await run(db);
  } finally {
    await closeSandbox(db);
  }
}

async function countRows(db, table, column, id) {
  const result = await db.query(`SELECT count(*)::int AS total FROM ${table} WHERE ${column} = $1`, [id]);
  return result.rows[0].total;
}

describe('ticket 07: swipe recording', { skip: skipReason }, () => {
  test('a swipe writes one swipe row and one view log row, both with UTC timestamps', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const target = await addStudent(db);
    const now = new Date('2026-12-10T09:15:00Z');

    const result = await recordSwipe(db, viewer, target, 'like', now);
    assert.equal(result.status, 'recorded');
    assert.equal(result.matched, false);

    const swipes = await db.query('SELECT id, direction, created_at FROM swipes WHERE swiper_id = $1', [viewer]);
    const logs = await db.query('SELECT id, viewed_profile_id, viewed_at FROM daily_view_logs WHERE user_id = $1', [viewer]);
    assert.equal(swipes.rowCount, 1);
    assert.equal(logs.rowCount, 1);
    assert.match(swipes.rows[0].id, /^SWP_[0-9a-f]{16}$/);
    assert.match(logs.rows[0].id, /^LOG_[0-9a-f]{16}$/);
    assert.equal(swipes.rows[0].direction, 'like');
    assert.equal(logs.rows[0].viewed_profile_id, target);
    assert.equal(swipes.rows[0].created_at.toISOString(), now.toISOString());
    assert.equal(logs.rows[0].viewed_at.toISOString(), now.toISOString());
  }));

  test('N7: a duplicate swipe is rejected and writes nothing', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const target = await addStudent(db);
    await recordSwipe(db, viewer, target, 'pass');

    const second = await recordSwipe(db, viewer, target, 'like');
    assert.equal(second.status, 'duplicate');
    assert.equal(await countRows(db, 'swipes', 'swiper_id', viewer), 1);
    assert.equal(await countRows(db, 'daily_view_logs', 'user_id', viewer), 1);
    const kept = await db.query('SELECT direction FROM swipes WHERE swiper_id = $1', [viewer]);
    assert.equal(kept.rows[0].direction, 'pass');
  }));

  test('N3: the 16th swipe in one Asia/Amman day is refused and writes nothing', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const targets = [];
    for (let index = 0; index < 16; index += 1) {
      targets.push(await addStudent(db));
    }
    const now = new Date('2026-12-10T12:00:00Z');

    for (const target of targets.slice(0, 15)) {
      assert.equal((await recordSwipe(db, viewer, target, 'pass', now)).status, 'recorded');
    }
    const sixteenth = await recordSwipe(db, viewer, targets[15], 'like', now);
    assert.equal(sixteenth.status, 'cap_reached');
    assert.equal(await countRows(db, 'swipes', 'swiper_id', viewer), 15);
    assert.equal(await countRows(db, 'daily_view_logs', 'user_id', viewer), 15);
    assert.equal((await getDeck(db, viewer, now)).status, 'cap_reached');
  }));

  test('N3: on the next Asia/Amman date the deck serves cards again', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const seen = await addStudent(db);
    await addStudent(db);
    // 20:30 UTC on the 10th is 23:30 on the 10th in Amman (UTC+3).
    await addViewLogs(db, viewer, seen, 15, new Date('2026-12-10T20:30:00Z'));

    assert.equal((await getDeck(db, viewer, new Date('2026-12-10T20:45:00Z'))).status, 'cap_reached');
    // 21:05 UTC on the 10th is already 00:05 on the 11th in Amman.
    assert.equal((await getDeck(db, viewer, new Date('2026-12-10T21:05:00Z'))).status, 'cards');
  }));

  test('N3: the day is counted on the Asia/Amman calendar, not the UTC one', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const other = await addStudent(db);
    // 22:00 UTC on the 10th belongs to the 11th in Amman.
    await addViewLogs(db, viewer, other, 3, new Date('2026-12-10T22:00:00Z'));

    assert.equal(await countSwipesToday(db, viewer, new Date('2026-12-11T10:00:00Z')), 3);
    assert.equal(await countSwipesToday(db, viewer, new Date('2026-12-10T12:00:00Z')), 0);
  }));

  test('R11: a like that completes a mutual like reports the match and the new buddy count', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const admirer = await addStudent(db);
    const stranger = await addStudent(db);
    await addSwipe(db, admirer, viewer, 'like');

    const oneSided = await recordSwipe(db, viewer, stranger, 'like');
    assert.equal(oneSided.matched, false);
    assert.equal(oneSided.buddy_count, 0);

    const mutual = await recordSwipe(db, viewer, admirer, 'like');
    assert.equal(mutual.matched, true);
    assert.equal(mutual.buddy_count, 1);
  }));

  test('a pass on someone who liked you is not a match', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const admirer = await addStudent(db);
    await addSwipe(db, admirer, viewer, 'like');

    const result = await recordSwipe(db, viewer, admirer, 'pass');
    assert.equal(result.matched, false);
    assert.equal(result.buddy_count, 0);
  }));

  test('R15: the swipe route refuses the student’s own card and anyone outside the gender filter', () => inSandbox(async (db) => {
    const viewer = await addStudent(db, { gender: 'Female', genderPreference: 'Only Girls' });
    const boy = await addStudent(db, { gender: 'Male', genderPreference: 'Both' });

    assert.equal((await recordSwipe(db, viewer, viewer, 'like')).status, 'not_found');
    assert.equal((await recordSwipe(db, viewer, boy, 'like')).status, 'not_found');
    assert.equal((await recordSwipe(db, viewer, 'STU_0000000000000000', 'like')).status, 'not_found');
    assert.equal(await countRows(db, 'swipes', 'swiper_id', viewer), 0);
  }));
});
