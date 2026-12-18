import { Router } from 'express';

import pool from '../db/pool.js';
import { verifyPassword } from '../helpers/password.js';
import { requireStudent } from '../helpers/session.js';

// The Me tab's account menu: the feedback link and Delete account. Log out needs no route:
// the browser forgets its token, and the token stays valid for the student's other devices.

const router = Router();

const serverErrorMessage = "Can't reach Campus Buddy right now. Check your connection and try again.";

// FEEDBACK_URL comes from .env, so the Google Form can change without touching code.
// Anything that is not a plain http(s) link is treated as unset, and the menu hides the row.
export function feedbackUrl(value = process.env.FEEDBACK_URL) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

router.get('/api/config', (req, res) => {
  res.json({ feedback_url: feedbackUrl() });
});

// Must run inside a transaction the caller opens. The password is checked again here, so a phone
// left unlocked or a copied token cannot delete an account on its own.
// None of the foreign keys cascade, so the rows that point at the student go first.
// A match is two opposite likes, so removing the swipes removes every match too.
export async function deleteAccount(db, studentId, password) {
  const stored = await db.query('SELECT email, password_hash FROM students WHERE id = $1 FOR UPDATE', [studentId]);
  if (stored.rowCount === 0) return { status: 'not_found' };
  if (!(await verifyPassword(password, stored.rows[0].password_hash))) return { status: 'wrong_password' };

  await db.query('DELETE FROM daily_view_logs WHERE user_id = $1 OR viewed_profile_id = $1', [studentId]);
  await db.query('DELETE FROM swipes WHERE swiper_id = $1 OR target_id = $1', [studentId]);
  // Every report stays, or leaving would be a way to erase one. Reports they sent lose their name;
  // reports about them keep the email, so the same person is recognised if they sign up again.
  await db.query('UPDATE reports SET reporter_id = NULL WHERE reporter_id = $1', [studentId]);
  await db.query(
    'UPDATE reports SET reported_id = NULL, reported_email = $2 WHERE reported_id = $1',
    [studentId, stored.rows[0].email],
  );
  await db.query('DELETE FROM students WHERE id = $1', [studentId]);
  return { status: 'deleted' };
}

router.post('/api/account/delete', requireStudent, async (req, res) => {
  const password = req.body?.password;
  if (typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'password_missing', message: 'Enter your Campus Buddy password.' });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const result = await deleteAccount(client, req.studentId, password);
    await client.query(result.status === 'deleted' ? 'COMMIT' : 'ROLLBACK');

    // 403, not 401: a 401 would make the browser treat a typo as a lost session and log out.
    if (result.status === 'wrong_password') {
      return res.status(403).json({ error: 'wrong_password', message: "That password isn't right. Try again." });
    }
    if (result.status === 'not_found') {
      return res.status(404).json({ error: 'not_found', message: 'This account no longer exists.' });
    }
    return res.json({ ok: true });
  } catch (error) {
    console.error('Account delete failed:', error.message || error.code);
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Account delete rollback failed:', rollbackError.message || rollbackError.code);
      }
    }
    return res.status(500).json({ error: 'server_error', message: serverErrorMessage });
  } finally {
    client?.release();
  }
});

export default router;
