import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';

import pool from '../db/pool.js';
import { hashPassword, verifyPassword } from '../helpers/password.js';
import { createSessionToken } from '../helpers/session.js';

const router = Router();

const minPasswordLength = 8;
const emailMessage = 'Use your ASU student email, e.g. 202400000@students.asu.edu.jo.';
const loginFailedMessage = 'Incorrect email or password.';
const serverErrorMessage = "Can't reach Campus Buddy right now. Check your connection and try again.";

// R1: digits only before the domain, with no fixed length because future intakes may change it.
export function isStudentEmail(email) {
  return typeof email === 'string' && /^\d+@students\.asu\.edu\.jo$/.test(email);
}

// Emails are compared as typed apart from surrounding spaces, which phone keyboards often add.
function cleanEmail(email) {
  return typeof email === 'string' ? email.trim() : email;
}

// Hashing an unknown email's attempt against a throwaway hash keeps both failures equally slow,
// so response time does not reveal which emails have an account (R12).
const throwawayHash = hashPassword(randomBytes(16).toString('hex'));

function sendServerError(res, label, error) {
  console.error(`${label}:`, error.message || error.code);
  return res.status(500).json({ error: 'server_error', message: serverErrorMessage });
}

// Step 1 of sign-up. Nothing is stored here: the row is created on the first Screen 2 save.
router.post('/api/sign-up/check', async (req, res) => {
  const email = cleanEmail(req.body?.email);
  const password = req.body?.password;

  if (!isStudentEmail(email)) {
    return res.status(400).json({ error: 'invalid_email', field: 'email', message: emailMessage });
  }
  if (typeof password !== 'string' || password.length < minPasswordLength) {
    return res.status(400).json({ error: 'short_password', field: 'password', message: 'At least 8 characters' });
  }

  try {
    const existing = await pool.query('SELECT 1 FROM students WHERE email = $1', [email]);
    if (existing.rowCount > 0) {
      return res.status(409).json({ error: 'email_taken', field: 'email', message: 'This email already has an account.' });
    }
    return res.json({ ok: true, email });
  } catch (error) {
    return sendServerError(res, 'Sign-up check failed', error);
  }
});

// R2: one shared demo code from .env; verification itself is never stored.
router.post('/api/sign-up/verify-code', (req, res) => {
  const expected = process.env.MOCK_VERIFICATION_CODE;
  const code = req.body?.code;

  if (!expected) {
    return sendServerError(res, 'Code check failed', new Error('MOCK_VERIFICATION_CODE is not set'));
  }

  const given = Buffer.from(typeof code === 'string' ? code : '');
  const wanted = Buffer.from(expected);
  // timingSafeEqual throws on different lengths, so the length check has to come first.
  const matches = given.length === wanted.length && timingSafeEqual(given, wanted);

  if (!matches) {
    return res.status(400).json({ error: 'wrong_code', message: 'That code is not correct. Try again.' });
  }
  return res.json({ ok: true });
});

router.post('/api/log-in', async (req, res) => {
  const email = cleanEmail(req.body?.email);
  const password = req.body?.password;

  if (!isStudentEmail(email)) {
    return res.status(400).json({ error: 'invalid_email', field: 'email', message: emailMessage });
  }

  try {
    const result = await pool.query('SELECT id, password_hash FROM students WHERE email = $1', [email]);
    const student = result.rows[0];
    const storedHash = student ? student.password_hash : await throwawayHash;
    const passwordMatches = await verifyPassword(password, storedHash);

    if (!student || !passwordMatches) {
      return res.status(401).json({ error: 'login_failed', message: loginFailedMessage });
    }
    // A student who already has a token keeps it, so logging in on a laptop does not log the phone out.
    const session = await pool.query(
      `UPDATE students SET session_token = COALESCE(session_token, $2) WHERE id = $1 RETURNING session_token`,
      [student.id, createSessionToken()],
    );
    // Only the student's own id and token go back: never password_hash (N9).
    return res.json({ studentId: student.id, sessionToken: session.rows[0].session_token });
  } catch (error) {
    return sendServerError(res, 'Log-in failed', error);
  }
});

export default router;
