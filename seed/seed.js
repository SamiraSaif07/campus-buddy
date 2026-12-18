import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
async function prepareStudents(demoPassword, include = () => true) {
  const questions = await readDocList('prompts.md');
  const tags = await readDocList('interests.md');

  return Promise.all(profiles.filter(include).map(async (profile) => {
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

// ---------- Demo Night reset (ticket 14) ----------

// The seeded profile fields the reset puts back, so a rehearsal that switched the demo account to
// "Both" (R15) or edited its card starts the next run as seeded (decided 2026-12-12, with Samira).
// id, email and created_at stay as they are, so every other student's swipes still point at it.
async function restoreDemoProfile(db, demo) {
  const result = await db.query(
    `UPDATE students SET
       password_hash = $2, first_name = $3, last_name = $4, major = $5, academic_year = $6,
       buddy_preference = $7, gender = $8, gender_preference = $9, whatsapp_number = $10,
       main_photo = $11, extra_photos = $12, prompts = $13, favourite_spot = $14, interest_tags = $15,
       schedule_blocks = $16, instagram_handle = $17, discord_handle = $18, x_handle = $19,
       mbti = $20, birthday = $21
     WHERE email = $1
     RETURNING id`,
    [
      demo.email, demo.passwordHash, demo.firstName, demo.lastName, demo.major, demo.academicYear,
      demo.buddyPreference, demo.gender, demo.genderPreference, demo.whatsappNumber,
      demo.mainPhotoData, demo.extraPhotoData, JSON.stringify(demo.prompts), demo.favouriteSpot,
      demo.interestTags, demo.scheduleBlocks, demo.instagramHandle ?? null, demo.discordHandle ?? null,
      demo.xHandle ?? null, demo.mbti ?? null, demo.birthday ?? null,
    ],
  );
  return result.rows[0]?.id ?? null;
}

// Must run inside a transaction the caller opens, so a failure part-way changes nothing.
// It deletes the demo account's own rows only: swipes it made and view logs it wrote.
// Other students' rows are never touched.
export async function resetDemo(db, demo, likerEmails) {
  const demoId = await restoreDemoProfile(db, demo);
  if (!demoId) throw new Error(`The demo account ${demo.email} does not exist yet. Run the seed without --reset-demo first.`);

  const swipes = await db.query('DELETE FROM swipes WHERE swiper_id = $1', [demoId]);
  const viewLogs = await db.query('DELETE FROM daily_view_logs WHERE user_id = $1', [demoId]);

  const likers = await db.query('SELECT id, email FROM students WHERE email = ANY($1::text[])', [likerEmails]);
  if (likers.rowCount !== likerEmails.length) {
    const found = new Set(likers.rows.map((row) => row.email));
    throw new Error(`Pre-liking profiles missing from the database: ${likerEmails.filter((email) => !found.has(email)).join(', ')}. Run the seed first.`);
  }

  // A pre-like that is still in place is left alone; one that went missing or became a pass is put back as a like.
  let reinserted = 0;
  for (const liker of likers.rows) {
    const result = await db.query(
      `INSERT INTO swipes (id, swiper_id, target_id, direction)
       VALUES ($1, $2, $3, 'like')
       ON CONFLICT (swiper_id, target_id) DO UPDATE SET direction = 'like'
         WHERE swipes.direction <> 'like'`,
      [createId('SWP'), liker.id, demoId],
    );
    reinserted += result.rowCount;
  }

  return {
    swipesRemoved: swipes.rowCount,
    viewLogsRemoved: viewLogs.rowCount,
    preLikesReinserted: reinserted,
    preLikesTotal: likers.rowCount,
  };
}

async function runReset(demoPassword) {
  const [demo] = await prepareStudents(demoPassword, (profile) => profile.email === demoEmail);
  const likerEmails = profiles.filter((profile) => profile.likesDemo).map((profile) => profile.email);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const counts = await resetDemo(client, demo, likerEmails);
    await client.query('COMMIT');
    console.log(`Demo reset for ${demoEmail}: profile restored to its seeded values.`);
    console.log(`Removed ${counts.swipesRemoved} swipes and ${counts.viewLogsRemoved} view log rows.`);
    console.log(`Re-inserted ${counts.preLikesReinserted} pre-liked swipes (${counts.preLikesTotal - counts.preLikesReinserted} were already in place, ${counts.preLikesTotal} in total).`);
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

// ---------- Wipe before real students join (Batch 4) ----------

// Must run inside a transaction the caller opens, so a failure part-way deletes nothing.
// A seeded email looks like any student number, so a real student may own one. Email alone is
// therefore not enough: the seed's placeholder WhatsApp number must match too.
// The demo login is the exception. It is the one seeded account a person can open and edit, and its
// password is in the README, so it must never survive the wipe because its number was changed.
export async function wipeDemo(db) {
  // Locked first, so nobody can swipe a demo profile between these deletes.
  const matches = await db.query(
    `SELECT students.id, students.email,
            students.email = $3 OR students.whatsapp_number = seeded.whatsapp_number AS is_demo
       FROM students
       JOIN unnest($1::text[], $2::text[]) AS seeded (email, whatsapp_number) ON seeded.email = students.email
        FOR UPDATE OF students`,
    [profiles.map((profile) => profile.email), profiles.map((profile) => profile.whatsappNumber), demoEmail],
  );
  const ids = matches.rows.filter((row) => row.is_demo).map((row) => row.id);

  // None of the foreign keys cascade, so the rows that point at the profiles go first.
  const swipes = await db.query('DELETE FROM swipes WHERE swiper_id = ANY($1::text[]) OR target_id = ANY($1::text[])', [ids]);
  const viewLogs = await db.query('DELETE FROM daily_view_logs WHERE user_id = ANY($1::text[]) OR viewed_profile_id = ANY($1::text[])', [ids]);
  // The email covers a demo login that was already removed through Delete account, which keeps its reports.
  const reports = await db.query(
    'DELETE FROM reports WHERE reporter_id = ANY($1::text[]) OR reported_id = ANY($1::text[]) OR reported_email = $2',
    [ids, demoEmail],
  );
  const students = await db.query('DELETE FROM students WHERE id = ANY($1::text[])', [ids]);
  const left = await db.query('SELECT count(*)::int AS total FROM students');

  return {
    profilesRemoved: students.rowCount,
    swipesRemoved: swipes.rowCount,
    viewLogsRemoved: viewLogs.rowCount,
    reportsRemoved: reports.rowCount,
    studentsLeft: left.rows[0].total,
    keptEmails: matches.rows.filter((row) => !row.is_demo).map((row) => row.email),
  };
}

async function runWipe(dryRun) {
  // The host says which database this is, without printing the password in DATABASE_URL.
  // Read before anything is deleted, so a malformed address cannot fail after the commit.
  const { host, pathname } = new URL(process.env.DATABASE_URL);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const counts = await wipeDemo(client);
    // A dry run does the real work and then undoes it, so its numbers are exactly what a wipe would do.
    await client.query(dryRun ? 'ROLLBACK' : 'COMMIT');

    console.log(`${dryRun ? 'Dry run, nothing was deleted' : 'Demo wipe done'} on ${host}${pathname}.`);
    console.log(`${dryRun ? 'Would remove' : 'Removed'} ${counts.profilesRemoved} demo profiles, ${counts.swipesRemoved} swipes, ${counts.viewLogsRemoved} view log rows and ${counts.reportsRemoved} reports.`);
    console.log(`${dryRun ? 'Students that would be left' : 'Students left'} in the database: ${counts.studentsLeft}.`);
    if (counts.keptEmails.length) {
      console.warn(`Kept, because the WhatsApp number is not the seeded one, so this may be a real student: ${counts.keptEmails.join(', ')}`);
    }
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

// Only when run as a command, so the tests can import resetDemo without seeding anything.
const runAsScript = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (runAsScript) {
  const options = process.argv.slice(2).sort().join(' ');
  const resetOnly = options === '--reset-demo';
  const wipeOnly = options === '--wipe-demo' || options === '--dry-run --wipe-demo';
  try {
    // Plain seeding is what runs with no option, so a mistyped --wipe-demo would add the profiles back.
    if (options && !resetOnly && !wipeOnly) {
      throw new Error(`Unknown option "${options}". Use no option to seed, --reset-demo, --wipe-demo, or --wipe-demo --dry-run.`);
    }
    if (wipeOnly) {
      if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in .env before wiping the demo profiles');
      await runWipe(options.includes('--dry-run'));
    } else if (resetOnly) {
      const { DATABASE_URL: databaseUrl, SEED_DEMO_PASSWORD: demoPassword } = process.env;
      if (!databaseUrl || !demoPassword) {
        throw new Error('Set DATABASE_URL and SEED_DEMO_PASSWORD in .env before resetting the demo account');
      }
      await runReset(demoPassword);
    } else {
      await runSeed();
    }
  } catch (error) {
    const task = wipeOnly ? 'Demo wipe' : resetOnly ? 'Demo reset' : 'Seed';
    console.error(`${task} failed:`, error.message || error.code);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
