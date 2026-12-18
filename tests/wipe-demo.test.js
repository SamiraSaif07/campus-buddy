import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

// The fixtures load .env, so they must come before any file that creates the pool.
import {
  addStudent, addSwipe, addViewLogs, closeSandbox, openSandbox, pool, skipReason,
} from './helpers/db-fixtures.js';
import { demoEmail, profiles } from '../seed/profiles.js';
import { wipeDemo } from '../seed/seed.js';
import { hashPassword } from '../server/helpers/password.js';
import { deleteAccount } from '../server/routes/account.js';
import { listBuddies, reportBuddy } from '../server/routes/buddies.js';
import { getDeck } from '../server/routes/deck.js';

after(() => pool.end());

async function inSandbox(run) {
  const db = await openSandbox();
  try {
    await run(db);
  } finally {
    await closeSandbox(db);
  }
}

// All 20 seeded identities, as seed.js stores them. Returns a map from email to id.
async function addSeededProfiles(db) {
  const ids = new Map();
  for (const { email, whatsappNumber, firstName } of profiles) {
    ids.set(email, await addStudent(db, { email, whatsappNumber, firstName }));
  }
  return ids;
}

async function addMatch(db, first, second) {
  await addSwipe(db, first, second, 'like');
  await addSwipe(db, second, first, 'like');
}

async function count(db, table) {
  return (await db.query(`SELECT count(*)::int AS total FROM ${table}`)).rows[0].total;
}

const [linaEmail, ramaEmail] = profiles.filter((profile) => profile.email !== demoEmail).map((profile) => profile.email);

describe('Batch 4: --wipe-demo', { skip: skipReason }, () => {
  test('removes all 20 demo profiles and every row that touches them, and nothing between real students', () => inSandbox(async (db) => {
    const seeded = await addSeededProfiles(db);
    const demo = seeded.get(demoEmail);
    const lina = seeded.get(linaEmail);
    const rama = seeded.get(ramaEmail);
    const samira = await addStudent(db, { firstName: 'Samira' });
    const raghad = await addStudent(db, { firstName: 'Raghad' });
    const huda = await addStudent(db, { firstName: 'Huda' });

    // Demo with demo, and real with demo in both directions.
    await addSwipe(db, lina, demo, 'like');
    await addMatch(db, samira, lina);
    await addMatch(db, rama, samira);
    await addSwipe(db, raghad, demo, 'pass');
    await addViewLogs(db, samira, lina, 1);
    await addViewLogs(db, demo, raghad, 2);
    await reportBuddy(db, samira, lina, 'Testing on a demo profile');
    await reportBuddy(db, rama, samira, 'Testing from a demo profile');

    // Real with real: all of this must survive.
    await addMatch(db, samira, raghad);
    await addMatch(db, samira, huda);
    await addViewLogs(db, samira, raghad, 1);
    await reportBuddy(db, samira, huda, 'A real report');

    assert.deepEqual(await wipeDemo(db), {
      profilesRemoved: 20,
      swipesRemoved: 6,
      viewLogsRemoved: 3,
      reportsRemoved: 2,
      studentsLeft: 3,
      keptEmails: [],
    });

    const left = await db.query('SELECT id FROM students ORDER BY id');
    assert.deepEqual(left.rows.map((row) => row.id), [samira, raghad, huda].sort());
    assert.equal(await count(db, 'swipes'), 4);
    assert.equal(await count(db, 'daily_view_logs'), 1);
    assert.deepEqual((await db.query('SELECT reason FROM reports')).rows, [{ reason: 'A real report' }]);
    assert.deepEqual((await listBuddies(db, samira)).map((buddy) => buddy.first_name), ['Raghad']);
    assert.deepEqual((await getDeck(db, raghad)).cards.map((card) => card.id), [huda], 'only real students are left in the deck');
  }));

  test('a real student who owns a seeded email is kept, with their rows, and is named in the result', () => inSandbox(async (db) => {
    const realLina = await addStudent(db, { email: linaEmail, whatsappNumber: '962791234567' });
    const friend = await addStudent(db);
    await addMatch(db, realLina, friend);

    const result = await wipeDemo(db);
    assert.equal(result.profilesRemoved, 0);
    assert.deepEqual(result.keptEmails, [linaEmail]);
    assert.equal((await listBuddies(db, realLina)).length, 1);
  }));

  test('a report about a real student who had a seeded email and left is kept', () => inSandbox(async (db) => {
    const realLina = await addStudent(db, { email: linaEmail, whatsappNumber: '962791234567' });
    const friend = await addStudent(db);
    await addMatch(db, realLina, friend);
    await reportBuddy(db, friend, realLina, 'A real report');
    await db.query('UPDATE students SET password_hash = $2 WHERE id = $1', [realLina, await hashPassword('right-password')]);
    await deleteAccount(db, realLina, 'right-password');

    assert.equal((await wipeDemo(db)).reportsRemoved, 0);
    assert.equal(await count(db, 'reports'), 1);
  }));

  test('the demo login goes even if its WhatsApp number was edited while testing', () => inSandbox(async (db) => {
    await addStudent(db, { email: demoEmail, whatsappNumber: '962791234567' });
    const result = await wipeDemo(db);
    assert.equal(result.profilesRemoved, 1);
    assert.deepEqual(result.keptEmails, []);
  }));

  test('reports left behind by a demo login that deleted its own account go too', () => inSandbox(async (db) => {
    const demo = await addStudent(db, { email: demoEmail });
    const samira = await addStudent(db);
    await addMatch(db, samira, demo);
    await reportBuddy(db, samira, demo, 'Testing');
    await db.query('UPDATE students SET password_hash = $2 WHERE id = $1', [demo, await hashPassword('right-password')]);
    await deleteAccount(db, demo, 'right-password');
    assert.equal(await count(db, 'reports'), 1);

    assert.equal((await wipeDemo(db)).reportsRemoved, 1);
    assert.equal(await count(db, 'reports'), 0);
  }));

  test('a second run finds nothing to remove', () => inSandbox(async (db) => {
    await addSeededProfiles(db);
    const samira = await addStudent(db);
    await wipeDemo(db);
    assert.deepEqual(await wipeDemo(db), {
      profilesRemoved: 0, swipesRemoved: 0, viewLogsRemoved: 0, reportsRemoved: 0, studentsLeft: 1, keptEmails: [],
    });
    assert.equal((await db.query('SELECT 1 FROM students WHERE id = $1', [samira])).rowCount, 1);
  }));
});
