// Must stay the first import: the pool reads DATABASE_URL as soon as it is loaded.
import 'dotenv/config';
import { randomBytes } from 'node:crypto';

import pool from '../../server/db/pool.js';

export { pool };

export const skipReason = process.env.DATABASE_URL
  ? false
  : 'Set DATABASE_URL in .env (and run the table script) to run the database tests';

// Temporary tables are found before the real ones, so every query in the routes hits these copies.
// The transaction is always rolled back, so tests never add rows to the real database,
// which has no deletion routine (data-model.md, "No rows are ever deleted").
export async function openSandbox() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const table of ['students', 'daily_view_logs', 'swipes', 'reports']) {
      await client.query(`CREATE TEMP TABLE ${table} (LIKE public.${table} INCLUDING ALL) ON COMMIT DROP`);
    }
    return client;
  } catch (error) {
    // A client that is never released makes pool.end() wait forever, so a missing table would hang the run.
    client.release(true);
    throw new Error(`Test tables could not be made (${error.message}). Run: node --env-file=.env server/db/create-tables.js`);
  }
}

export async function closeSandbox(client) {
  try {
    await client.query('ROLLBACK');
  } finally {
    client.release();
  }
}

function createId(prefix) {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}

// freeBlocks lists the free cells (index = day * 5 + block), like the seed profiles.
export async function addStudent(db, {
  firstName = 'Test',
  gender = 'Female',
  genderPreference = 'Only Girls',
  major = 'Computer Science',
  buddyPreference = 'Study',
  freeBlocks = [],
  email = `${randomBytes(4).readUInt32BE()}${Date.now()}@students.asu.edu.jo`,
  birthday = null,
} = {}) {
  const id = createId('STU');
  await db.query(
    `INSERT INTO students (
       id, email, password_hash, first_name, last_name, major, academic_year, buddy_preference,
       gender, gender_preference, whatsapp_number, main_photo, extra_photos, prompts,
       instagram_handle, discord_handle, x_handle, schedule_blocks, birthday
     ) VALUES ($1, $2, 'salt:hash', $3, 'Student', $4, 'First Year', $5, $6, $7, '962790000000',
       'data:image/jpeg;base64,AA==', ARRAY['data:image/jpeg;base64,AA=='], $8,
       'insta_handle', 'discord_handle', 'x_handle', $9, $10)`,
    [
      id, email, firstName, major, buddyPreference, gender, genderPreference,
      JSON.stringify([{ question: 'Ask me about…', answer: 'Tests.' }]),
      Array.from({ length: 25 }, (_, cell) => freeBlocks.includes(cell)), birthday,
    ],
  );
  return id;
}

export async function addSwipe(db, swiperId, targetId, direction = 'like') {
  await db.query(
    'INSERT INTO swipes (id, swiper_id, target_id, direction) VALUES ($1, $2, $3, $4)',
    [createId('SWP'), swiperId, targetId, direction],
  );
}

export async function addViewLogs(db, userId, viewedProfileId, count, viewedAt = new Date()) {
  for (let index = 0; index < count; index += 1) {
    await db.query(
      'INSERT INTO daily_view_logs (id, user_id, viewed_profile_id, viewed_at) VALUES ($1, $2, $3, $4)',
      [createId('LOG'), userId, viewedProfileId, viewedAt],
    );
  }
}

export const allCells = Array.from({ length: 25 }, (_, cell) => cell);
