import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

// The fixtures load .env, so they must come before any file that creates the pool.
import { closeSandbox, openSandbox, pool, skipReason, verifyEmail } from './helpers/db-fixtures.js';
import { jpegDataUrl, kb } from './helpers/photo-fixtures.js';
import { ownGenderPreference } from '../server/helpers/profile-lists.js';
import { createProfile, messages } from '../server/routes/profile.js';

after(() => pool.end());

const email = '202599961@students.asu.edu.jo';
const password = 'campusbuddy10';

function profileWith(changes = {}) {
  return {
    first_name: 'Lina', last_name: 'Haddad', major: 'CS', academic_year: 'First Year', gender: 'Female',
    gender_preference: 'Only Girls', buddy_preference: 'Study', whatsapp_number: '962791234567',
    prompts: [{ question: 'Ask me about…', answer: 'Loops.' }], interest_tags: [],
    schedule_blocks: Array(25).fill(false),
    photos: [jpegDataUrl(20 * kb), jpegDataUrl(20 * kb), null, null],
    ...changes,
  };
}

async function afterFirstSave(run) {
  const db = await openSandbox();
  try {
    const verificationToken = await verifyEmail(db, email);
    const first = await createProfile(db, { email, password, profile: profileWith(), verificationToken });
    assert.equal(first.status, 'created');
    await run(db, first, verificationToken);
  } finally {
    await closeSandbox(db);
  }
}

async function students(db) {
  return (await db.query('SELECT id, first_name, gender FROM students')).rows;
}

// The first save worked, but its answer never reached the phone, so the phone sends it again.
describe('Batch 7: repeating a first save', { skip: skipReason }, () => {
  test('the same save again returns the same account and session, not an error', () => (
    afterFirstSave(async (db, first, verificationToken) => {
      const again = await createProfile(db, { email, password, profile: profileWith(), verificationToken });
      assert.deepEqual(again, first);
      assert.equal((await students(db)).length, 1);
    })
  ));

  test('edits made before the retry are saved too', () => (
    afterFirstSave(async (db, first, verificationToken) => {
      const again = await createProfile(db, { email, password, profile: profileWith({ first_name: 'Leen' }), verificationToken });
      assert.deepEqual(again, first);
      assert.deepEqual(await students(db), [{ id: first.studentId, first_name: 'Leen', gender: 'Female' }]);
    })
  ));

  test('a wrong password gets no session and changes nothing', () => (
    afterFirstSave(async (db, first, verificationToken) => {
      const result = await createProfile(db, {
        email, password: 'not-the-password', profile: profileWith({ first_name: 'Mallory' }), verificationToken,
      });
      assert.equal(result.status, 'email_taken');
      assert.equal(result.sessionToken, undefined);
      assert.equal((await students(db))[0].first_name, 'Lina');
    })
  ));

  test('it is no way around the gender lock', () => (
    afterFirstSave(async (db, first, verificationToken) => {
      const result = await createProfile(db, {
        email, password, profile: profileWith({ gender: 'Male', gender_preference: ownGenderPreference.Male }), verificationToken,
      });
      assert.equal(result.status, 'invalid');
      assert.equal(result.errors.gender, messages.genderLocked);
      assert.equal((await students(db))[0].gender, 'Female');
    })
  ));
});
