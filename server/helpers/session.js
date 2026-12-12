import pool from '../db/pool.js';

// The browser sends the LocalStorage id in this header on every API call (architecture.md, Risk 7).
export const sessionHeader = 'X-Student-Id';

const studentIdPattern = /^STU_[0-9a-f]{16,}$/;

export function sessionRejected(res) {
  return res.status(401).json({
    error: 'session_rejected',
    message: 'Your session has ended. Please log in again.',
  });
}

// Checking the shape first means a junk header never reaches the database.
export async function requireStudent(req, res, next) {
  const studentId = req.get(sessionHeader);
  if (typeof studentId !== 'string' || !studentIdPattern.test(studentId)) {
    return sessionRejected(res);
  }

  try {
    const result = await pool.query('SELECT id FROM students WHERE id = $1', [studentId]);
    if (result.rowCount === 0) {
      return sessionRejected(res);
    }
    req.studentId = studentId;
    return next();
  } catch (error) {
    console.error('Session check failed:', error.message || error.code);
    return res.status(500).json({
      error: 'server_error',
      message: "Can't reach Campus Buddy right now. Check your connection and try again.",
    });
  }
}
