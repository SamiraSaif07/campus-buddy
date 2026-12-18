import pool from './pool.js';

// Order matters: every other table references students.
const statements = [
  `CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    major TEXT NOT NULL,
    academic_year TEXT NOT NULL,
    buddy_preference TEXT NOT NULL,
    gender TEXT NOT NULL,
    gender_preference TEXT NOT NULL,
    whatsapp_number TEXT NOT NULL,
    main_photo TEXT NOT NULL,
    extra_photos TEXT[] NOT NULL,
    prompts JSONB NOT NULL,
    mbti TEXT,
    birthday TEXT,
    favourite_spot TEXT,
    instagram_handle TEXT,
    discord_handle TEXT,
    x_handle TEXT,
    interest_tags TEXT[] NOT NULL DEFAULT '{}',
    -- Postgres does not enforce a size written in the array type, so the CHECK holds the length.
    schedule_blocks BOOLEAN[] NOT NULL CHECK (cardinality(schedule_blocks) = 25),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  // The secret the browser keeps in LocalStorage. Separate from id, because ids are shown to other
  // students (deck, Buddies, photo links) and must never be enough to act as someone.
  // Added with ALTER so a database created before this column gets it too; existing rows stay NULL
  // until their next log-in.
  `ALTER TABLE students ADD COLUMN IF NOT EXISTS session_token TEXT UNIQUE`,
  `CREATE TABLE IF NOT EXISTS daily_view_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES students(id),
    viewed_profile_id TEXT NOT NULL REFERENCES students(id),
    viewed_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS swipes (
    id TEXT PRIMARY KEY,
    swiper_id TEXT NOT NULL REFERENCES students(id),
    target_id TEXT NOT NULL REFERENCES students(id),
    direction TEXT NOT NULL CHECK (direction IN ('like', 'pass')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (swiper_id, target_id)
  )`,
  // reporter_id may be NULL: a student who reports someone and then deletes their account leaves
  // the report behind without their name, so the warning about the other student is not lost.
  `CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    reporter_id TEXT REFERENCES students(id),
    reported_id TEXT NOT NULL REFERENCES students(id),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
];

async function createTables() {
  let client;
  try {
    // Without this, pg silently falls back to a local default database.
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is not set');
    }
    client = await pool.connect();
    // One transaction, so a failure never leaves only some of the tables behind.
    await client.query('BEGIN');
    for (const statement of statements) {
      await client.query(statement);
    }
    await client.query('COMMIT');
    console.log('Tables are ready: students, daily_view_logs, swipes, reports');
  } catch (error) {
    console.error('Table creation failed:', error.message || error.code);
    // A non-zero exit code is how a command-line script reports failure.
    process.exitCode = 1;
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError.message || rollbackError.code);
      }
    }
  } finally {
    client?.release();
    await pool.end();
  }
}

await createTables();
