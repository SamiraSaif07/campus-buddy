import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

// The fixtures load .env, so they must come before any file that creates the pool.
import {
  addStudent, addSwipe, addViewLogs, closeSandbox, openSandbox, pool, skipReason,
} from './helpers/db-fixtures.js';
import { deleteAccount, feedbackUrl } from '../server/routes/account.js';
import { countBuddies, getDeck } from '../server/routes/deck.js';
import { hashPassword } from '../server/helpers/password.js';
import { createSessionToken } from '../server/helpers/session.js';

after(() => pool.end());

async function inSandbox(run) {
  const db = await openSandbox();
  try {
    await run(db);
  } finally {
    await closeSandbox(db);
  }
}

describe('Batch 1: session token', () => {
  test('a token is 64 hex characters and never repeats', () => {
    const first = createSessionToken();
    assert.match(first, /^[0-9a-f]{64}$/);
    assert.notEqual(first, createSessionToken());
  });
});

describe('Batch 1: feedback link', () => {
  test('only an http(s) link is offered', () => {
    assert.equal(feedbackUrl('https://forms.gle/abc'), 'https://forms.gle/abc');
    assert.equal(feedbackUrl(''), null);
    assert.equal(feedbackUrl('javascript:alert(1)'), null);
    assert.equal(feedbackUrl('not a url'), null);
  });
});

describe('Batch 1: delete account', { skip: skipReason }, () => {
  test('a wrong password deletes nothing', () => inSandbox(async (db) => {
    const lina = await addStudent(db);
    await db.query('UPDATE students SET password_hash = $2 WHERE id = $1', [lina, await hashPassword('right-password')]);

    assert.deepEqual(await deleteAccount(db, lina, 'wrong-password'), { status: 'wrong_password' });
    assert.equal((await db.query('SELECT 1 FROM students WHERE id = $1', [lina])).rowCount, 1);
  }));

  test('the right password removes the student, both directions of swipes and view logs, and every match', () => inSandbox(async (db) => {
    const lina = await addStudent(db);
    const dana = await addStudent(db);
    const sara = await addStudent(db);
    await db.query('UPDATE students SET password_hash = $2 WHERE id = $1', [lina, await hashPassword('right-password')]);
    await addSwipe(db, lina, dana);
    await addSwipe(db, dana, lina);
    await addSwipe(db, sara, lina, 'pass');
    await addViewLogs(db, lina, dana, 1);
    await addViewLogs(db, sara, lina, 1);
    assert.equal(await countBuddies(db, dana), 1);

    assert.deepEqual(await deleteAccount(db, lina, 'right-password'), { status: 'deleted' });

    assert.equal((await db.query('SELECT 1 FROM students WHERE id = $1', [lina])).rowCount, 0);
    assert.equal((await db.query('SELECT 1 FROM swipes WHERE swiper_id = $1 OR target_id = $1', [lina])).rowCount, 0);
    assert.equal((await db.query(
      'SELECT 1 FROM daily_view_logs WHERE user_id = $1 OR viewed_profile_id = $1', [lina],
    )).rowCount, 0);
    // Dana loses the match, and Lina no longer appears in anyone's deck.
    assert.equal(await countBuddies(db, dana), 0);
    assert.ok(!(await getDeck(db, sara)).cards.some((card) => card.id === lina));
  }));
});
