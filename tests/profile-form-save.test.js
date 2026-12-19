import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

// The fixtures load .env, so they must come before any file that creates the pool.
import { addStudent, closeSandbox, openSandbox, pool, skipReason, verifyEmail } from './helpers/db-fixtures.js';
import { jpegDataUrl, kb, webpDataUrl } from './helpers/photo-fixtures.js';
import { verifyPassword } from '../server/helpers/password.js';
import { getDeck } from '../server/routes/deck.js';
import {
  checkProfile, createProfile, getOwnProfile, messages, updateProfile,
} from '../server/routes/profile.js';

after(() => pool.end());

async function inSandbox(run) {
  const db = await openSandbox();
  try {
    await run(db);
  } finally {
    await closeSandbox(db);
  }
}

// Lina from design.md, Screen 2, Full state.
function linaProfile(overrides = {}) {
  return {
    first_name: 'Lina',
    last_name: 'Haddad',
    major: 'Computer Science',
    academic_year: 'Second Year',
    gender: 'Female',
    gender_preference: 'Only Girls',
    buddy_preference: 'Study',
    whatsapp_number: '962791234567',
    birthday: '03-14',
    mbti: 'INFJ',
    favourite_spot: '360 Square',
    instagram_handle: '@lina.codes',
    discord_handle: null,
    x_handle: null,
    prompts: [
      { question: 'My go-to spot on campus is… because…', answer: '360 Square between lectures, because the shade and the falafel stand win every time.' },
      { question: 'The class I\'d happily explain to anyone is…', answer: 'Structured Programming. I tutor it, so bring your loops!' },
    ],
    interest_tags: ['💻 Coding', '🥇 Competitive programming', '♟️ Chess player', '🎌 Anime', '📚 Big bookworm', '🎧 Creating playlists', '🧩 Puzzles'],
    schedule_blocks: Array.from({ length: 25 }, (_, cell) => [4, 5, 15, 6, 13, 11].includes(cell)),
    photos: [webpDataUrl(50 * kb), jpegDataUrl(40 * kb), webpDataUrl(30 * kb), null],
    ...overrides,
  };
}

describe('ticket 11: profile check (R5, R6, R15, N5, N8)', () => {
  test('a complete profile passes and is cleaned for storage', () => {
    const { errors, values } = checkProfile(linaProfile());
    assert.deepEqual(errors, {});
    assert.equal(values.instagram_handle, 'lina.codes', 'the @ is dropped so Screen 4 can build the link');
    assert.equal(values.extra_photos.length, 2);
    assert.equal(values.schedule_blocks.length, 25);
  });

  test('each of the 11 required inputs is marked when missing', () => {
    const { errors } = checkProfile(linaProfile({
      first_name: ' ', last_name: '', major: '', academic_year: '', gender: '', gender_preference: '',
      buddy_preference: '', whatsapp_number: '', photos: [null, null, null, null], prompts: [],
    }));
    for (const field of ['first_name', 'last_name', 'major', 'academic_year', 'gender', 'gender_preference',
      'buddy_preference', 'whatsapp_number', 'photo_0', 'photo_1', 'prompts']) {
      assert.ok(errors[field], `${field} should be marked`);
    }
    assert.equal(errors.photo_1, messages.secondPhoto);
    assert.equal(errors.prompts, messages.promptMissing);
    assert.equal(errors.whatsapp_number, messages.whatsapp);
  });

  test('WhatsApp must be 962 plus exactly 9 digits', () => {
    for (const bad of ['791234567', '96279123456', '9627912345678', '+962791234567', '962 79123456', '962abcdefghi']) {
      assert.ok(checkProfile(linaProfile({ whatsapp_number: bad })).errors.whatsapp_number, bad);
    }
    assert.equal(checkProfile(linaProfile({ whatsapp_number: '962791234567' })).errors.whatsapp_number, undefined);
  });

  test('prompts: from prompts.md, each once, 1 to 3, answers at most 150 characters', () => {
    const question = 'Ask me about…';
    assert.equal(checkProfile(linaProfile({ prompts: [{ question, answer: 'x'.repeat(150) }] })).errors.prompts, undefined);
    assert.equal(checkProfile(linaProfile({ prompts: [{ question, answer: 'x'.repeat(151) }] })).errors.prompts, messages.promptLength);
    assert.equal(checkProfile(linaProfile({ prompts: [{ question: 'Tell me a secret…', answer: 'No.' }] })).errors.prompts, messages.promptChoice);
    assert.equal(checkProfile(linaProfile({ prompts: [{ question, answer: 'A' }, { question, answer: 'B' }] })).errors.prompts, messages.promptChoice);
    const four = ['Ask me about…', 'My ideal study session looks like…', 'A study habit I swear by is…', 'Something that always makes my day is…']
      .map((text) => ({ question: text, answer: 'Yes.' }));
    assert.equal(checkProfile(linaProfile({ prompts: four })).errors.prompts, messages.promptChoice);
  });

  test('interests: at most 8, all from interests.md, no repeats; none is fine', () => {
    assert.equal(checkProfile(linaProfile({ interest_tags: [] })).errors.interest_tags, undefined);
    assert.ok(checkProfile(linaProfile({ interest_tags: ['Coding'] })).errors.interest_tags, 'the emoji is part of the tag');
    assert.ok(checkProfile(linaProfile({ interest_tags: ['💻 Coding', '💻 Coding'] })).errors.interest_tags);
    const nine = ['📝 Study groups', '☕ Café study', '🤫 Silent study', '📖 Exam prep', '💻 Coding', '🎨 Painting', '🧶 Crocheting', '♟️ Chess player', '🎮 Gaming fan'];
    assert.ok(checkProfile(linaProfile({ interest_tags: nine })).errors.interest_tags);
    assert.equal(checkProfile(linaProfile({ interest_tags: nine.slice(0, 8) })).errors.interest_tags, undefined);
  });

  test('R15: only the student\'s own gender\'s option or Both', () => {
    assert.ok(checkProfile(linaProfile({ gender: 'Female', gender_preference: 'Only Boys' })).errors.gender_preference);
    assert.ok(checkProfile(linaProfile({ gender: 'Male', gender_preference: 'Only Girls' })).errors.gender_preference);
    assert.equal(checkProfile(linaProfile({ gender: 'Male', gender_preference: 'Only Boys' })).errors.gender_preference, undefined);
    assert.equal(checkProfile(linaProfile({ gender: 'Female', gender_preference: 'Both' })).errors.gender_preference, undefined);
  });

  test('N5: birthday is MM-DD with no year; MBTI is one of the 16 types; spot is from the list', () => {
    for (const bad of ['2004-03-14', '3-14', '13-01', '02-30', '04-31', 'March 14']) {
      assert.ok(checkProfile(linaProfile({ birthday: bad })).errors.birthday, bad);
    }
    assert.equal(checkProfile(linaProfile({ birthday: '02-29' })).errors.birthday, undefined);
    assert.equal(checkProfile(linaProfile({ birthday: null, mbti: null, favourite_spot: null })).errors.birthday, undefined);
    assert.ok(checkProfile(linaProfile({ mbti: 'ABCD' })).errors.mbti);
    assert.ok(checkProfile(linaProfile({ favourite_spot: 'The moon' })).errors.favourite_spot);
  });

  test('R6: the schedule is exactly 25 booleans', () => {
    assert.ok(checkProfile(linaProfile({ schedule_blocks: Array(24).fill(false) })).errors.schedule_blocks);
    assert.ok(checkProfile(linaProfile({ schedule_blocks: Array(25).fill(1) })).errors.schedule_blocks);
  });

  test('N8: there is no About me field to store', () => {
    const { values } = checkProfile(linaProfile({ about_me: 'A free-text bio' }));
    assert.equal('about_me' in values, false);
  });
});

describe('ticket 11: first save and edits', { skip: skipReason }, () => {
  test('the first save creates the row with a random STU_ id and a scrypt hash', () => inSandbox(async (db) => {
    const result = await createProfile(db, {
      email: '202410587@students.asu.edu.jo', password: 'campusbuddy10', profile: linaProfile(),
      verificationToken: await verifyEmail(db, '202410587@students.asu.edu.jo'),
    });
    assert.equal(result.status, 'created');
    assert.match(result.studentId, /^STU_[0-9a-f]{16}$/);

    const stored = (await db.query('SELECT * FROM students WHERE id = $1', [result.studentId])).rows[0];
    assert.equal(stored.email, '202410587@students.asu.edu.jo');
    assert.notEqual(stored.password_hash, 'campusbuddy10');
    assert.ok(await verifyPassword('campusbuddy10', stored.password_hash));
    assert.equal(stored.birthday, '03-14');
    assert.equal(stored.whatsapp_number, '962791234567');
    assert.deepEqual(stored.schedule_blocks, linaProfile().schedule_blocks);
    assert.equal(stored.prompts.length, 2);
  }));

  test('a registered email is refused and no second account is made', () => inSandbox(async (db) => {
    await addStudent(db, { email: '202410587@students.asu.edu.jo' });
    const result = await createProfile(db, {
      email: '202410587@students.asu.edu.jo', password: 'campusbuddy10', profile: linaProfile(),
      verificationToken: await verifyEmail(db, '202410587@students.asu.edu.jo'),
    });
    assert.equal(result.status, 'email_taken');
    const count = await db.query("SELECT count(*)::int AS total FROM students WHERE email = '202410587@students.asu.edu.jo'");
    assert.equal(count.rows[0].total, 1);
  }));

  test('a bad email, a short password or a bad field stores nothing', () => inSandbox(async (db) => {
    const bad = await createProfile(db, { email: 'lina@gmail.com', password: 'short', profile: linaProfile({ whatsapp_number: '1' }) });
    assert.equal(bad.status, 'invalid');
    assert.ok(bad.errors.email && bad.errors.password && bad.errors.whatsapp_number);
    const count = await db.query('SELECT count(*)::int AS total FROM students');
    assert.equal(count.rows[0].total, 0);
  }));

  test('an edit overwrites in place, keeps stored photos and reloads the same grid', () => inSandbox(async (db) => {
    const { studentId } = await createProfile(db, {
      email: '202410587@students.asu.edu.jo', password: 'campusbuddy10', profile: linaProfile(),
      verificationToken: await verifyEmail(db, '202410587@students.asu.edu.jo'),
    });
    const before = (await db.query('SELECT main_photo, extra_photos FROM students WHERE id = $1', [studentId])).rows[0];

    const blocks = Array.from({ length: 25 }, (_, cell) => cell === 24);
    const result = await updateProfile(db, studentId, linaProfile({
      first_name: 'Leena', schedule_blocks: blocks, birthday: null,
      photos: [{ keep: 'main' }, { keep: 2 }, null, { keep: 1 }],
    }));
    assert.equal(result.status, 'saved');

    const own = await getOwnProfile(db, studentId);
    assert.equal(own.first_name, 'Leena');
    assert.equal(own.birthday, null);
    assert.deepEqual(own.schedule_blocks, blocks);
    assert.equal(own.photo_count, 3);
    assert.equal('password_hash' in own, false, 'N9');
    const after = (await db.query('SELECT main_photo, extra_photos FROM students WHERE id = $1', [studentId])).rows[0];
    assert.equal(after.main_photo, before.main_photo);
    assert.deepEqual(after.extra_photos, [before.extra_photos[1], before.extra_photos[0]]);
    const count = await db.query('SELECT count(*)::int AS total FROM students');
    assert.equal(count.rows[0].total, 1, 'edits never add rows');
  }));

  test('gender is locked after the first save (decided 2026-12-12)', () => inSandbox(async (db) => {
    const { studentId } = await createProfile(db, {
      email: '202410587@students.asu.edu.jo', password: 'campusbuddy10', profile: linaProfile(),
      verificationToken: await verifyEmail(db, '202410587@students.asu.edu.jo'),
    });
    const result = await updateProfile(db, studentId, linaProfile({ gender: 'Male', gender_preference: 'Only Boys' }));
    assert.equal(result.status, 'invalid');
    assert.equal(result.errors.gender, messages.genderLocked);
    const stored = await getOwnProfile(db, studentId);
    assert.equal(stored.gender, 'Female');
  }));

  test('R15: switching to Both changes the very next deck', () => inSandbox(async (db) => {
    const { studentId } = await createProfile(db, {
      email: '202410587@students.asu.edu.jo', password: 'campusbuddy10', profile: linaProfile(),
      verificationToken: await verifyEmail(db, '202410587@students.asu.edu.jo'),
    });
    const girl = await addStudent(db, { gender: 'Female', genderPreference: 'Only Girls' });
    const boyOpen = await addStudent(db, { gender: 'Male', genderPreference: 'Both' });
    const boyClosed = await addStudent(db, { gender: 'Male', genderPreference: 'Only Boys' });

    const before = (await getDeck(db, studentId)).cards.map((card) => card.id);
    assert.deepEqual(before, [girl]);

    await updateProfile(db, studentId, linaProfile({ gender_preference: 'Both', photos: [{ keep: 'main' }, { keep: 1 }, null, null] }));
    const after = (await getDeck(db, studentId)).cards.map((card) => card.id).sort();
    assert.deepEqual(after, [girl, boyOpen].sort());
    assert.ok(!after.includes(boyClosed), 'the filter stays mutual');

    await updateProfile(db, studentId, linaProfile({ gender_preference: 'Only Girls', photos: [{ keep: 'main' }, { keep: 1 }, null, null] }));
    assert.deepEqual((await getDeck(db, studentId)).cards.map((card) => card.id), [girl]);
  }));
});
