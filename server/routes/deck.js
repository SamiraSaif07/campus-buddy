import { randomBytes } from 'node:crypto';
import { Router } from 'express';

import pool from '../db/pool.js';
import { requireStudent } from '../helpers/session.js';

const router = Router();

export const dailyCap = 15;
const scheduleCells = 25;
const serverErrorMessage = "Can't reach Campus Buddy right now. Check your connection and try again.";

export function createId(prefix) {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}

// R15 is mutual: both sides must fit the other's preference. Used by the deck and the swipe check
// so the two can never disagree about who is allowed to meet whom.
const mutualGenderFilter = `
  (viewer.gender_preference = 'Both'
    OR (viewer.gender_preference = 'Only Girls' AND candidate.gender = 'Female')
    OR (viewer.gender_preference = 'Only Boys' AND candidate.gender = 'Male'))
  AND (candidate.gender_preference = 'Both'
    OR (candidate.gender_preference = 'Only Girls' AND viewer.gender = 'Female')
    OR (candidate.gender_preference = 'Only Boys' AND viewer.gender = 'Male'))`;

// A reported student who deletes their account and signs up again has a new id and no swipe rows,
// so only the email kept on the report still recognises them. Mutual, like the match that ended:
// neither may meet the other again. Shared by the deck and the swipe check for the same reason as above.
const notReportedBefore = `
  NOT EXISTS (
    SELECT 1 FROM reports
     WHERE (reports.reporter_id = viewer.id AND reports.reported_email = candidate.email)
        OR (reports.reporter_id = candidate.id AND reports.reported_email = viewer.email))`;

// N3 counts by the Asia/Amman calendar date while every timestamp stays stored in UTC.
// `now` is a parameter so tests can ask about yesterday and tomorrow.
export async function countSwipesToday(db, studentId, now = new Date()) {
  const result = await db.query(
    `SELECT count(*)::int AS total
       FROM daily_view_logs
      WHERE user_id = $1
        AND (viewed_at AT TIME ZONE 'Asia/Amman')::date = ($2::timestamptz AT TIME ZONE 'Asia/Amman')::date`,
    [studentId, now],
  );
  return result.rows[0].total;
}

// A match is never stored: it is two opposite like swipes.
export async function countBuddies(db, studentId) {
  const result = await db.query(
    `SELECT count(*)::int AS total
       FROM swipes mine
       JOIN swipes theirs ON theirs.swiper_id = mine.target_id AND theirs.target_id = mine.swiper_id
      WHERE mine.swiper_id = $1 AND mine.direction = 'like' AND theirs.direction = 'like'`,
    [studentId],
  );
  return result.rows[0].total;
}

// R10: the tag follows the Asia/Amman calendar day, so at 00:00 Amman it moves on with no reset job.
// Only the yes/no leaves the server; the MM-DD itself is never sent (N5). Shared with the card route.
export const birthdayToday = (alias, nowParam) => `
  COALESCE(${alias}.birthday = to_char(${nowParam}::timestamptz AT TIME ZONE 'Asia/Amman', 'MM-DD'), false)`;

// The column list is the N4 boundary: contact details, gender and birthday are never selected,
// so they cannot leak into a deck response even by accident.
async function findCandidates(db, studentId, limit, now) {
  const result = await db.query(
    `SELECT candidate.id, candidate.first_name, candidate.last_name, candidate.major,
            candidate.academic_year, candidate.buddy_preference, candidate.prompts,
            candidate.interest_tags, candidate.mbti, candidate.favourite_spot,
            candidate.schedule_blocks,
            1 + cardinality(candidate.extra_photos) AS photo_count,
            ${birthdayToday('candidate', '$3')} AS birthday_today,
            ARRAY(SELECT candidate.schedule_blocks[cell] AND viewer.schedule_blocks[cell]
                    FROM generate_series(1, ${scheduleCells}) AS cell ORDER BY cell) AS shared_blocks,
            (SELECT count(*) FROM generate_series(1, ${scheduleCells}) AS cell
              WHERE candidate.schedule_blocks[cell] AND viewer.schedule_blocks[cell])::int AS overlap_score
       FROM students viewer
       JOIN students candidate ON candidate.id <> viewer.id
      WHERE viewer.id = $1
        AND NOT EXISTS (
          SELECT 1 FROM swipes
           WHERE swipes.swiper_id = viewer.id AND swipes.target_id = candidate.id)
        AND ${mutualGenderFilter}
        AND ${notReportedBefore}
      ORDER BY overlap_score DESC, random()
      LIMIT $2`,
    [studentId, limit, now],
  );

  return result.rows.map((row) => ({
    ...row,
    // R8: every zero-overlap card keeps its place (last) and shows the notice instead of the pill.
    zero_overlap: row.overlap_score === 0,
  }));
}

// R7 and N3: the cap is checked first, so it wins even when nobody is left to show.
// Under the cap, at most the swipes left for today are served, so no day ever shows more than 15.
export async function getDeck(db, studentId, now = new Date()) {
  const [swipesToday, buddyCount] = await Promise.all([
    countSwipesToday(db, studentId, now),
    countBuddies(db, studentId),
  ]);

  if (swipesToday >= dailyCap) {
    return { status: 'cap_reached', cards: [], buddy_count: buddyCount };
  }

  const cards = await findCandidates(db, studentId, dailyCap - swipesToday, now);
  if (cards.length === 0) {
    return { status: 'deck_exhausted', cards: [], buddy_count: buddyCount };
  }
  return { status: 'cards', cards, buddy_count: buddyCount };
}

// Must run inside a transaction the caller opens: the row lock below is what stops two swipes
// sent at the same moment from both slipping under the cap.
export async function recordSwipe(db, swiperId, targetId, direction, now = new Date()) {
  await db.query('SELECT id FROM students WHERE id = $1 FOR UPDATE', [swiperId]);

  // Only someone the deck could have shown may be swiped, so a hand-made request cannot
  // reach past the gender filter, undo a report or swipe the student's own card.
  const allowed = await db.query(
    `SELECT 1 FROM students viewer
       JOIN students candidate ON candidate.id <> viewer.id
      WHERE viewer.id = $1 AND candidate.id = $2 AND ${mutualGenderFilter} AND ${notReportedBefore}`,
    [swiperId, targetId],
  );
  if (allowed.rowCount === 0) {
    return { status: 'not_found', buddy_count: await countBuddies(db, swiperId) };
  }

  if (await countSwipesToday(db, swiperId, now) >= dailyCap) {
    return { status: 'cap_reached', buddy_count: await countBuddies(db, swiperId) };
  }

  // The unique (swiper_id, target_id) pair decides duplicates, so a race cannot create two rows (N7).
  const swipe = await db.query(
    `INSERT INTO swipes (id, swiper_id, target_id, direction, created_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (swiper_id, target_id) DO NOTHING
     RETURNING id`,
    [createId('SWP'), swiperId, targetId, direction, now],
  );
  if (swipe.rowCount === 0) {
    return { status: 'duplicate', buddy_count: await countBuddies(db, swiperId) };
  }

  await db.query(
    `INSERT INTO daily_view_logs (id, user_id, viewed_profile_id, viewed_at)
     VALUES ($1, $2, $3, $4)`,
    [createId('LOG'), swiperId, targetId, now],
  );

  let matched = false;
  if (direction === 'like') {
    const reverse = await db.query(
      `SELECT 1 FROM swipes WHERE swiper_id = $1 AND target_id = $2 AND direction = 'like'`,
      [targetId, swiperId],
    );
    matched = reverse.rowCount > 0;
  }

  return { status: 'recorded', matched, buddy_count: await countBuddies(db, swiperId) };
}

router.get('/api/deck', requireStudent, async (req, res) => {
  try {
    res.json(await getDeck(pool, req.studentId));
  } catch (error) {
    console.error('Deck load failed:', error.message || error.code);
    res.status(500).json({ error: 'server_error', message: "Couldn't load your deck." });
  }
});

const swipeRefusals = {
  duplicate: { code: 409, error: 'duplicate_swipe', message: 'You already swiped this student.' },
  cap_reached: { code: 409, error: 'cap_reached', message: "That's your 15 for today. Come back tomorrow for a fresh deck." },
  not_found: { code: 404, error: 'not_found', message: 'That student is not in your deck.' },
};

router.post('/api/swipes', requireStudent, async (req, res) => {
  const { targetId, direction } = req.body ?? {};
  if (typeof targetId !== 'string' || !['like', 'pass'].includes(direction)) {
    return res.status(400).json({ error: 'invalid_swipe', message: "Your swipe didn't go through. Try again." });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const result = await recordSwipe(client, req.studentId, targetId, direction);
    await client.query('COMMIT');

    const refusal = swipeRefusals[result.status];
    if (refusal) {
      return res.status(refusal.code).json({
        error: refusal.error, message: refusal.message, buddy_count: result.buddy_count,
      });
    }
    return res.status(201).json({ matched: result.matched, buddy_count: result.buddy_count });
  } catch (error) {
    console.error('Swipe save failed:', error.message || error.code);
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Swipe rollback failed:', rollbackError.message || rollbackError.code);
      }
    }
    return res.status(500).json({ error: 'server_error', message: "Your swipe didn't go through. Try again." });
  } finally {
    client?.release();
  }
});

const photoPattern = /^data:(image\/(?:webp|jpeg));base64,(.+)$/;

// Photos stay out of the deck payload and load one by one from here (N6, ticket 05).
// No session header: an <img> tag cannot send one. Ids are random, and a photo is no contact detail.
router.get('/api/students/:id/photos/:slot', async (req, res) => {
  const { id, slot } = req.params;
  const extraIndex = Number(slot);
  if (slot !== 'main' && !(Number.isInteger(extraIndex) && extraIndex >= 1 && extraIndex <= 3)) {
    return res.status(404).json({ error: 'not_found', message: 'No such photo.' });
  }

  try {
    const result = await pool.query(
      slot === 'main'
        ? 'SELECT main_photo AS photo FROM students WHERE id = $1'
        : 'SELECT extra_photos[$2] AS photo FROM students WHERE id = $1',
      slot === 'main' ? [id] : [id, extraIndex],
    );
    const match = photoPattern.exec(result.rows[0]?.photo ?? '');
    if (!match) {
      return res.status(404).json({ error: 'not_found', message: 'No such photo.' });
    }

    // An hour keeps the deck quick; Express adds an ETag so a changed photo is fetched again after that.
    res.set('Cache-Control', 'private, max-age=3600');
    res.type(match[1]);
    return res.send(Buffer.from(match[2], 'base64'));
  } catch (error) {
    console.error('Photo load failed:', error.message || error.code);
    return res.status(500).json({ error: 'server_error', message: serverErrorMessage });
  }
});

export default router;
