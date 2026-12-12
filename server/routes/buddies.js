import { Router } from 'express';

import pool from '../db/pool.js';
import { requireStudent } from '../helpers/session.js';

const router = Router();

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

export default router;
