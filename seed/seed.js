import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';

import pool from '../server/db/pool.js';
import { hashPassword } from '../server/helpers/password.js';
import { demoEmail, profiles } from './profiles.js';

const maxPhotoBytes = 100 * 1024;
const scheduleCells = 25;

function createId(prefix) {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}

// The docs stay the single source for both lists, so the seed cannot drift from them.
async function readDocList(fileName) {
  const text = await readFile(new URL(`../docs/${fileName}`, import.meta.url), 'utf8');
  return new Set([...text.matchAll(/^\d+\. (.+?)\s*$/gm)].map((match) => match[1]));
}

async function readPhoto(fileName) {
  const bytes = await readFile(new URL(`./photos/${fileName}`, import.meta.url));
  if (bytes.length > maxPhotoBytes) {
    throw new Error(`Photo ${fileName} is larger than 100 KB`);
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error(`Photo ${fileName} is not a JPEG`);
  }
  return `data:image/jpeg;base64,${bytes.toString('base64')}`;
}

function checkProfile(profile, questions, tags) {
  const fail = (reason) => {
    throw new Error(`Seed profile ${profile.email}: ${reason}`);
  };
  const asked = profile.prompts.map((prompt) => prompt.question);

  if (!/^\d+@students\.asu\.edu\.jo$/.test(profile.email)) fail('email must be digits only');
  if (!/^962\d{9}$/.test(profile.whatsappNumber)) fail('bad WhatsApp number');
  if (asked.length < 1 || asked.length > 3) fail('needs 1 to 3 prompts');
  if (new Set(asked).size !== asked.length) fail('repeats a prompt');
  if (!asked.every((question) => questions.has(question))) fail('prompt not in prompts.md');
  if (!profile.prompts.every(({ answer }) => answer && answer.length <= 150)) fail('bad answer length');
  if (profile.interestTags.length > 8) fail('more than 8 interests');
  if (new Set(profile.interestTags).size !== profile.interestTags.length) fail('repeats an interest');
  if (!profile.interestTags.every((tag) => tags.has(tag))) fail('interest not in interests.md');
  if (profile.extraPhotos.length < 1 || profile.extraPhotos.length > 3) fail('needs 1 to 3 extra photos');
  // Stored without "@" and spaces, so Screen 4 can build https://instagram.com/<handle> and https://x.com/<handle>.
  for (const handle of [profile.instagramHandle, profile.discordHandle, profile.xHandle]) {
    if (handle !== undefined && !/^[A-Za-z0-9._]{2,32}$/.test(handle)) fail(`bad social handle "${handle}"`);
  }
  if (!profile.freeBlocks.every((cell) => Number.isInteger(cell) && cell >= 0 && cell < scheduleCells)) {
    fail('free block outside the grid');
  }
}

// Everything slow or likely to fail happens before the transaction opens.
async function prepareStudents(demoPassword) {
  const questions = await readDocList('prompts.md');
  const tags = await readDocList('interests.md');

  return Promise.all(profiles.map(async (profile) => {
    checkProfile(profile, questions, tags);
    const password = profile.email === demoEmail ? demoPassword : randomBytes(24).toString('base64url');

    return {
      ...profile,
      passwordHash: await hashPassword(password),
      mainPhotoData: await readPhoto(profile.mainPhoto),
      extraPhotoData: await Promise.all(profile.extraPhotos.map(readPhoto)),
      scheduleBlocks: Array.from({ length: scheduleCells }, (_, cell) => profile.freeBlocks.includes(cell)),
    };
  }));
}

// Upsert on email keeps each existing id, so Swipes stay valid and no row is ever deleted.
async function upsertStudent(client, student) {
  const result = await client.query(
    `INSERT INTO students (
       id, email, password_hash, first_name, last_name, major, academic_year, buddy_preference,
       gender, gender_preference, whatsapp_number, main_photo, extra_photos, prompts,
       favourite_spot, interest_tags, schedule_blocks, instagram_handle, discord_handle, x_handle
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
     ON CONFLICT (email) DO UPDATE SET
       password_hash = EXCLUDED.password_hash,
       first_name = EXCLUDED.first_name,
       last_name = EXCLUDED.last_name,
       major = EXCLUDED.major,
       academic_year = EXCLUDED.academic_year,
       buddy_preference = EXCLUDED.buddy_preference,
       gender = EXCLUDED.gender,
       gender_preference = EXCLUDED.gender_preference,
       whatsapp_number = EXCLUDED.whatsapp_number,
       main_photo = EXCLUDED.main_photo,
       extra_photos = EXCLUDED.extra_photos,
       prompts = EXCLUDED.prompts,
       favourite_spot = EXCLUDED.favourite_spot,
       interest_tags = EXCLUDED.interest_tags,
       schedule_blocks = EXCLUDED.schedule_blocks,
       instagram_handle = EXCLUDED.instagram_handle,
       discord_handle = EXCLUDED.discord_handle,
       x_handle = EXCLUDED.x_handle
     RETURNING id`,
    [
      createId('STU'), student.email, student.passwordHash, student.firstName, student.lastName,
      student.major, student.academicYear, student.buddyPreference, student.gender,
      student.genderPreference, student.whatsappNumber, student.mainPhotoData,
      // pg would send a JS array as a Postgres array, which a JSONB column rejects.
      student.extraPhotoData, JSON.stringify(student.prompts), student.favouriteSpot,
      student.interestTags, student.scheduleBlocks,
      // A profile without a handle stores NULL, which Screen 4 and Screen 5 read as "not added".
      student.instagramHandle ?? null, student.discordHandle ?? null, student.xHandle ?? null,
    ],
  );
  return result.rows[0].id;
}

async function writeSeed(students) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const ids = new Map();
    for (const student of students) {
      ids.set(student.email, await upsertStudent(client, student));
    }

    for (const student of students.filter((candidate) => candidate.likesDemo)) {
      await client.query(
        `INSERT INTO swipes (id, swiper_id, target_id, direction)
         VALUES ($1, $2, $3, 'like')
         ON CONFLICT (swiper_id, target_id) DO NOTHING`,
        [createId('SWP'), ids.get(student.email), ids.get(demoEmail)],
      );
    }

    const total = await client.query('SELECT count(*)::int AS total FROM students');
    await client.query('COMMIT');
    return total.rows[0].total;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('Rollback failed:', rollbackError.message || rollbackError.code);
    }
    throw error;
  } finally {
    client.release();
  }
}

async function runSeed() {
  const { DATABASE_URL: databaseUrl, SEED_DEMO_PASSWORD: demoPassword } = process.env;
  if (!databaseUrl || !demoPassword) {
    throw new Error('Set DATABASE_URL and SEED_DEMO_PASSWORD in .env before seeding');
  }

  const students = await prepareStudents(demoPassword);
  const total = await writeSeed(students);

  console.log(`Seeded ${students.length} profiles. Students in the database: ${total}.`);
  if (total > students.length) {
    console.warn('The database also holds students that are not part of the seed; they were left untouched.');
  }
}

try {
  await runSeed();
} catch (error) {
  console.error('Seed failed:', error.message || error.code);
  process.exitCode = 1;
} finally {
  await pool.end();
}
