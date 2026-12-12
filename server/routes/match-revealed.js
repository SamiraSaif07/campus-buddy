import { Router } from 'express';

import pool from '../db/pool.js';
import { requireStudent } from '../helpers/session.js';
import { birthdayToday } from './deck.js';

const router = Router();

const scheduleCells = 25;

// One body for "not a buddy" and "no such student", so a 404 never tells anyone which ids exist.
const cardNotFound = { error: 'not_found', message: 'No such student.' };
const matchNotFound = { error: 'not_found', message: 'No such buddy.' };
const detailsFailed = "We couldn't load their details right now. Your match is saved. You'll find them on your Buddies screen.";

// A match is never stored: it is a like from each side (data-model.md, Relationships).
// Written against the aliases `viewer` and `other` so every query here reads it the same way.
export const mutualMatch = `
  EXISTS (SELECT 1 FROM swipes mine
           WHERE mine.swiper_id = viewer.id AND mine.target_id = other.id AND mine.direction = 'like')
  AND EXISTS (SELECT 1 FROM swipes theirs
               WHERE theirs.swiper_id = other.id AND theirs.target_id = viewer.id AND theirs.direction = 'like')`;

// The same columns as a deck card, so one card component can draw both. Contact details, gender,
// gender preference and birthday are never selected here (N4, R9, N5).
// On the viewer's own card nothing counts as shared, because overlap only means something between two people.
export async function getStudentCard(db, viewerId, studentId, now = new Date()) {
  const result = await db.query(
    `SELECT other.id, other.first_name, other.last_name, other.major, other.academic_year,
            other.buddy_preference, other.prompts, other.interest_tags, other.mbti,
            other.favourite_spot, other.schedule_blocks,
            1 + cardinality(other.extra_photos) AS photo_count,
            other.id = viewer.id AS own_card,
            ${birthdayToday('other', '$3')} AS birthday_today,
            ARRAY(SELECT other.id <> viewer.id AND other.schedule_blocks[cell] AND viewer.schedule_blocks[cell]
                    FROM generate_series(1, ${scheduleCells}) AS cell ORDER BY cell) AS shared_blocks,
            (SELECT count(*) FROM generate_series(1, ${scheduleCells}) AS cell
              WHERE other.id <> viewer.id AND other.schedule_blocks[cell] AND viewer.schedule_blocks[cell])::int
              AS overlap_score
       FROM students viewer
       JOIN students other ON other.id = $2
      WHERE viewer.id = $1
        AND (other.id = viewer.id OR (${mutualMatch}))`,
    [viewerId, studentId, now],
  );
  const card = result.rows[0];
  if (!card) return null;
  // The R8 notice is about two schedules, so it never shows on the student's own card.
  return { ...card, zero_overlap: !card.own_card && card.overlap_score === 0 };
}

// Contact details leave the server only here and on the Buddies list, and only for a mutual match (N4).
export async function getMatchDetails(db, viewerId, buddyId) {
  const result = await db.query(
    `SELECT other.id, other.first_name, other.last_name, other.major, other.academic_year,
            other.whatsapp_number, other.instagram_handle, other.discord_handle, other.x_handle,
            viewer.first_name AS viewer_first_name
       FROM students viewer
       JOIN students other ON other.id = $2 AND other.id <> viewer.id
      WHERE viewer.id = $1 AND ${mutualMatch}`,
    [viewerId, buddyId],
  );
  const row = result.rows[0];
  if (!row) return null;
  const { viewer_first_name: viewerFirstName, ...buddy } = row;
  return { buddy, viewer_first_name: viewerFirstName };
}

router.get('/api/matches/:id', requireStudent, async (req, res) => {
  try {
    const details = await getMatchDetails(pool, req.studentId, req.params.id);
    if (!details) {
      return res.status(404).json(matchNotFound);
    }
    return res.json(details);
  } catch (error) {
    console.error('Match details failed:', error.message || error.code);
    return res.status(500).json({ error: 'server_error', message: detailsFailed });
  }
});

router.get('/api/students/:id/card', requireStudent, async (req, res) => {
  try {
    const card = await getStudentCard(pool, req.studentId, req.params.id);
    if (!card) {
      return res.status(404).json(cardNotFound);
    }
    return res.json({ card });
  } catch (error) {
    console.error('Student card failed:', error.message || error.code);
    return res.status(500).json({ error: 'server_error', message: detailsFailed });
  }
});

export default router;
