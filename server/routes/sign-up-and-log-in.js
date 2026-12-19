import { randomBytes } from 'node:crypto';
import { Router } from 'express';

import pool from '../db/pool.js';
import { checkCode, sendCode } from '../helpers/email-code.js';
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

// One spelling per student, so capitals or the spaces phone keyboards add never make a second account.
export function cleanEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : email;
}

// Hashing an unknown email's attempt against a throwaway hash keeps both failures equally slow,
// so response time does not reveal which emails have an account (R12).
const throwawayHash = hashPassword(randomBytes(16).toString('hex'));

function sendServerError(res, label, error) {
  console.error(`${label}:`, error.message || error.code);
  return res.status(500).json({ error: 'server_error', message: serverErrorMessage });
}

// Step 1 of sign-up, and also "Resend code". The student row itself is created on the first Screen 2 save.
// Every check comes before the sending, so only a real, unregistered ASU address ever gets an email.
export async function startSignUp(db, { email, password }, options) {
  if (!isStudentEmail(email)) return { status: 'invalid_email' };
  if (typeof password !== 'string' || password.length < minPasswordLength) return { status: 'short_password' };
  const existing = await db.query('SELECT 1 FROM students WHERE email = $1', [email]);
  if (existing.rowCount > 0) return { status: 'email_taken' };
  return sendCode(db, email, options);
}

router.post('/api/sign-up/send-code', async (req, res) => {
  const email = cleanEmail(req.body?.email);
  try {
    const result = await startSignUp(pool, { email, password: req.body?.password });
    switch (result.status) {
      case 'invalid_email':
        return res.status(400).json({ error: 'invalid_email', field: 'email', message: emailMessage });
      case 'short_password':
        return res.status(400).json({ error: 'short_password', field: 'password', message: 'At least 8 characters' });
      case 'email_taken':
        return res.status(409).json({ error: 'email_taken', field: 'email', message: 'This email already has an account.' });
      case 'cooldown':
        return res.status(429).json({
          error: 'cooldown', email, resend_in: result.resend_in, message: `You can ask for a new code in ${result.resend_in} seconds.`,
        });
      case 'send_failed':
        return res.status(502).json({ error: 'email_failed', message: "We couldn't send your code. Try again in a moment." });
      default:
        return res.json({ ok: true, email, resend_in: result.resend_in });
    }
  } catch (error) {
    return sendServerError(res, 'Sending the sign-up code failed', error);
  }
});

router.post('/api/sign-up/verify-code', async (req, res) => {
  const email = cleanEmail(req.body?.email);
  const code = req.body?.code;
  // Anything that is not a code at all is refused here, so it does not use up one of the tries.
  if (!isStudentEmail(email) || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'wrong_code', message: 'Enter the 6 digits from the email.' });
  }

  try {
    const result = await checkCode(pool, email, code);
    if (result.status === 'verified') return res.json({ ok: true, verificationToken: result.token });
    if (result.status === 'locked') {
      return res.status(429).json({ error: 'code_locked', message: 'Too many wrong tries. Send a new code to carry on.' });
    }
    if (result.status === 'expired') {
      return res.status(400).json({ error: 'code_expired', message: 'That code has run out. Send a new one.' });
    }
    const left = result.attempts_left === 1 ? '1 try left' : `${result.attempts_left} tries left`;
    return res.status(400).json({ error: 'wrong_code', message: `That code is not correct. ${left}.` });
  } catch (error) {
    return sendServerError(res, 'Code check failed', error);
  }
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
