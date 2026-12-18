import { Router } from 'express';

import pool from '../db/pool.js';
import { requireStudent } from '../helpers/session.js';
import { countBuddies, createId } from './deck.js';

const router = Router();

export const maxReasonLength = 500;

// Every mutual match, newest first. A match's date is the later of its two likes (data-model.md),
// and the id breaks ties so the order never shuffles between reloads.
// Contact details are released here because each row is a mutual match (R13, N4).
export async function listBuddies(db, studentId) {
  const result = await db.query(
    `SELECT buddy.id, buddy.first_name, buddy.last_name, buddy.major,
            buddy.whatsapp_number, buddy.instagram_handle, buddy.discord_handle, buddy.x_handle,
            GREATEST(mine.created_at, theirs.created_at) AS matched_at
       FROM swipes mine
       JOIN swipes theirs ON theirs.swiper_id = mine.target_id AND theirs.target_id = mine.swiper_id
       JOIN students buddy ON buddy.id = mine.target_id
      WHERE mine.swiper_id = $1 AND mine.direction = 'like' AND theirs.direction = 'like'
      ORDER BY matched_at DESC, buddy.id`,
    [studentId],
  );
  return result.rows;
}

// The reason is optional: nothing typed is stored as NULL, never as an empty string.
export function checkReason(value) {
  if (value === undefined || value === null) return { ok: true, reason: null };
  if (typeof value !== 'string') return { ok: false };
  const reason = value.trim();
  return reason.length > maxReasonLength ? { ok: false } : { ok: true, reason: reason || null };
}

// Must run inside a transaction the caller opens, so a match never ends without its report.
// The like becomes a pass instead of being deleted: the deck hides everyone with a swipe row,
// so the two students can never be shown to each other again.
// `direction = 'like'` also makes a double tap harmless: the second one finds no like and logs nothing.
export async function reportBuddy(db, studentId, buddyId, reason, now = new Date()) {
  const ended = await db.query(
    `UPDATE swipes SET direction = 'pass'
      WHERE swiper_id = $1 AND target_id = $2 AND direction = 'like'
        AND EXISTS (SELECT 1 FROM swipes theirs
                     WHERE theirs.swiper_id = $2 AND theirs.target_id = $1 AND theirs.direction = 'like')`,
    [studentId, buddyId],
  );
  if (ended.rowCount === 0) {
    return { status: 'not_found', buddy_count: await countBuddies(db, studentId) };
  }

  await db.query(
    `INSERT INTO reports (id, reporter_id, reported_id, reason, created_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [createId('RPT'), studentId, buddyId, reason, now],
  );
  return { status: 'reported', buddy_count: await countBuddies(db, studentId) };
}

router.get('/api/buddies', requireStudent, async (req, res) => {
  try {
    const buddies = await listBuddies(pool, req.studentId);
    // The badge count comes from the same rows, so it can never disagree with the list.
    return res.json({ buddies, buddy_count: buddies.length });
  } catch (error) {
    console.error('Buddies load failed:', error.message || error.code);
    return res.status(500).json({ error: 'server_error', message: "Couldn't load your buddies." });
  }
});

router.post('/api/buddies/:id/report', requireStudent, async (req, res) => {
  const checked = checkReason(req.body?.reason);
  if (!checked.ok) {
    return res.status(400).json({
      error: 'invalid_reason', message: `Keep the reason to ${maxReasonLength} characters or fewer.`,
    });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const result = await reportBuddy(client, req.studentId, req.params.id, checked.reason);
    await client.query('COMMIT');

    if (result.status === 'not_found') {
      return res.status(404).json({
        error: 'not_found', message: "You're not buddies anymore.", buddy_count: result.buddy_count,
      });
    }
    return res.status(201).json({ ok: true, buddy_count: result.buddy_count });
  } catch (error) {
    console.error('Report failed:', error.message || error.code);
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Report rollback failed:', rollbackError.message || rollbackError.code);
      }
    }
    return res.status(500).json({ error: 'server_error', message: "Your report didn't go through. Try again." });
  } finally {
    client?.release();
  }
});

export default router;
