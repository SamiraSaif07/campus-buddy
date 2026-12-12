import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  addStudent, addSwipe, addViewLogs, closeSandbox, openSandbox, pool, skipReason,
} from './helpers/db-fixtures.js';
import { resetDemo } from '../seed/seed.js';

after(() => pool.end());

const demoEmail = '202400000@students.asu.edu.jo';

// The shape seed.js prepares for the demo profile, with stand-in photos.
const demoSeed = {
  email: demoEmail,
  passwordHash: 'salt:seeded',
  firstName: 'Sara',
  lastName: 'Nasser',
  major: 'Computer Science',
  academicYear: 'Second Year',
  buddyPreference: 'Both',
  gender: 'Female',
  genderPreference: 'Only Girls',
  whatsappNumber: '962700000001',
  mainPhotoData: 'data:image/jpeg;base64,AA==',
  extraPhotoData: ['data:image/jpeg;base64,AA=='],
  prompts: [{ question: 'Ask me about…', answer: 'C++ pointers.' }],
  favouriteSpot: 'IT Faculty Lab',
  interestTags: ['💻 Coding'],
  scheduleBlocks: Array.from({ length: 25 }, (_, cell) => cell < 3),
};

async function count(db, sql, params) {
  return (await db.query(sql, params)).rows[0].total;
}

describe('ticket 14: --reset-demo', { skip: skipReason }, () => {
  test('clears only the demo account\'s swipes and view logs, restores its profile and its pre-likes', async () => {
    const db = await openSandbox();
    try {
      const demo = await addStudent(db, { email: demoEmail, firstName: 'Sara', genderPreference: 'Both' });
      const likerA = await addStudent(db, { email: '202510101@students.asu.edu.jo' });
      const likerB = await addStudent(db, { email: '202420187@students.asu.edu.jo' });
      const other = await addStudent(db);
      const another = await addStudent(db);

      // A rehearsal: the demo account swiped everyone and switched to Both (R15).
      for (const target of [likerA, likerB, other]) await addSwipe(db, demo, target, 'like');
      await addViewLogs(db, demo, other, 3);
      await db.query("UPDATE students SET first_name = 'Rehearsal', mbti = 'ENFP' WHERE id = $1", [demo]);
      // likerA still likes the demo account; likerB's like was lost and became a pass.
      await addSwipe(db, likerA, demo, 'like');
      await addSwipe(db, likerB, demo, 'pass');
      // Other students' rows, including ones aimed at the demo account, must survive.
      await addSwipe(db, other, another, 'like');
      await addSwipe(db, another, demo, 'pass');
      await addViewLogs(db, other, demo, 2);

      const counts = await resetDemo(db, demoSeed, ['202510101@students.asu.edu.jo', '202420187@students.asu.edu.jo']);
      assert.deepEqual(counts, { swipesRemoved: 3, viewLogsRemoved: 3, preLikesReinserted: 1, preLikesTotal: 2 });

      assert.equal(await count(db, 'SELECT count(*)::int AS total FROM swipes WHERE swiper_id = $1', [demo]), 0);
      assert.equal(await count(db, 'SELECT count(*)::int AS total FROM daily_view_logs WHERE user_id = $1', [demo]), 0);
      assert.equal(await count(db, "SELECT count(*)::int AS total FROM swipes WHERE target_id = $1 AND direction = 'like'", [demo]), 2);
      assert.equal(await count(db, 'SELECT count(*)::int AS total FROM swipes WHERE swiper_id = $1', [other]), 1);
      assert.equal(await count(db, "SELECT count(*)::int AS total FROM swipes WHERE swiper_id = $1 AND direction = 'pass'", [another]), 1);
      assert.equal(await count(db, 'SELECT count(*)::int AS total FROM daily_view_logs WHERE user_id = $1', [other]), 2);
      assert.equal(await count(db, 'SELECT count(*)::int AS total FROM students', []), 5, 'no student row is deleted');

      const restored = (await db.query('SELECT id, first_name, gender_preference, mbti FROM students WHERE email = $1', [demoEmail])).rows[0];
      assert.equal(restored.id, demo, 'the id stays, so every swipe still points at it');
      assert.equal(restored.first_name, 'Sara');
      assert.equal(restored.gender_preference, 'Only Girls');
      assert.equal(restored.mbti, null);
    } finally {
      await closeSandbox(db);
    }
  });

  test('a missing pre-liking profile fails, so the caller rolls back and nothing changes', async () => {
    const db = await openSandbox();
    try {
      const demo = await addStudent(db, { email: demoEmail });
      const target = await addStudent(db);
      await addSwipe(db, demo, target, 'like');
      await db.query('SAVEPOINT before_reset');
      await assert.rejects(resetDemo(db, demoSeed, ['202599999@students.asu.edu.jo']), /missing/);
      await db.query('ROLLBACK TO SAVEPOINT before_reset');
      assert.equal(await count(db, 'SELECT count(*)::int AS total FROM swipes WHERE swiper_id = $1', [demo]), 1);
    } finally {
      await closeSandbox(db);
    }
  });

  test('without the demo account the reset refuses to run', async () => {
    const db = await openSandbox();
    try {
      await assert.rejects(resetDemo(db, demoSeed, []), /does not exist yet/);
    } finally {
      await closeSandbox(db);
    }
  });
});
