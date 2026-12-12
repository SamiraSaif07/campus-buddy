import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

// The fixtures load .env, so they must come before any file that creates the pool.
import {
  addStudent, closeSandbox, openSandbox, pool, skipReason,
} from './helpers/db-fixtures.js';
import { listBuddies } from '../server/routes/buddies.js';
import { countBuddies } from '../server/routes/deck.js';

after(() => pool.end());

async function inSandbox(run) {
  const db = await openSandbox();
  try {
    await run(db);
  } finally {
    await closeSandbox(db);
  }
}

async function swipeAt(db, swiperId, targetId, direction, createdAt) {
  await db.query(
    `INSERT INTO swipes (id, swiper_id, target_id, direction, created_at)
     VALUES ('SWP_' || md5(random()::text), $1, $2, $3, $4)`,
    [swiperId, targetId, direction, createdAt],
  );
}

describe('ticket 09: buddies list', { skip: skipReason }, () => {
  test('lists only mutual matches, newest match first, with contact details', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const rania = await addStudent(db, { firstName: 'Rania' });
    const yara = await addStudent(db, { firstName: 'Yara' });
    const huda = await addStudent(db, { firstName: 'Huda' });
    const oneSided = await addStudent(db, { firstName: 'OneSided' });
    const passed = await addStudent(db, { firstName: 'Passed' });

    // Yara's match completes last, so she comes first even though Rania liked earliest.
    await swipeAt(db, rania, viewer, 'like', '2026-12-01T08:00:00Z');
    await swipeAt(db, viewer, rania, 'like', '2026-12-05T08:00:00Z');
    await swipeAt(db, viewer, yara, 'like', '2026-12-02T08:00:00Z');
    await swipeAt(db, yara, viewer, 'like', '2026-12-09T08:00:00Z');
    await swipeAt(db, viewer, huda, 'like', '2026-12-03T08:00:00Z');
    await swipeAt(db, huda, viewer, 'like', '2026-12-04T08:00:00Z');
    await swipeAt(db, viewer, oneSided, 'like', '2026-12-10T08:00:00Z');
    await swipeAt(db, viewer, passed, 'like', '2026-12-10T08:00:00Z');
    await swipeAt(db, passed, viewer, 'pass', '2026-12-10T09:00:00Z');

    const buddies = await listBuddies(db, viewer);
    assert.deepEqual(buddies.map((buddy) => buddy.first_name), ['Yara', 'Rania', 'Huda']);
    assert.equal(buddies[0].whatsapp_number, '962790000000');
    assert.equal(buddies[0].matched_at.toISOString(), '2026-12-09T08:00:00.000Z');
    assert.equal('password_hash' in buddies[0], false);
    assert.equal('gender' in buddies[0], false);
    assert.equal(buddies.length, await countBuddies(db, viewer));
  }));

  test('a student with no mutual match gets an empty list', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const other = await addStudent(db);
    await swipeAt(db, other, viewer, 'like', '2026-12-10T08:00:00Z');
    assert.deepEqual(await listBuddies(db, viewer), []);
  }));
});
