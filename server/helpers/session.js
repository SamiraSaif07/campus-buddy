import { randomBytes } from 'node:crypto';

import pool from '../db/pool.js';

// The browser sends the LocalStorage session token in this header on every API call.
// The token is a secret of its own: a student id is shown to other students, so it can never be a session.
export const sessionHeader = 'X-Session-Token';

const sessionTokenPattern = /^[0-9a-f]{64}$/;

// 32 random bytes: far too many to guess, and never part of any response except to its own owner.
export function createSessionToken() {
  return randomBytes(32).toString('hex');
}

export function sessionRejected(res) {
  return res.status(401).json({
    error: 'session_rejected',
    message: 'Your session has ended. Please log in again.',
  });
}

// Checking the shape first means a junk header never reaches the database.
export async function requireStudent(req, res, next) {
  const token = req.get(sessionHeader);
  if (typeof token !== 'string' || !sessionTokenPattern.test(token)) {
    return sessionRejected(res);
  }

  try {
    const result = await pool.query('SELECT id FROM students WHERE session_token = $1', [token]);
    if (result.rowCount === 0) {
      return sessionRejected(res);
    }
    req.studentId = result.rows[0].id;
    return next();
  } catch (error) {
    console.error('Session check failed:', error.message || error.code);
    return res.status(500).json({
      error: 'server_error',
      message: "Can't reach Campus Buddy right now. Check your connection and try again.",
    });
  }
}
