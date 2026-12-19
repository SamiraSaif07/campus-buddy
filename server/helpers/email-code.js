import { createHash, randomBytes, randomInt } from 'node:crypto';

import { hashPassword, verifyPassword } from './password.js';
import { sendEmail } from './send-email.js';

export const codeMinutes = 10;
export const maxAttempts = 5;
export const resendSeconds = 60;
// Long enough to pick photos and write prompts; the browser can ask for a new code if it runs out.
export const verifiedMinutes = 60;
const keepHours = 24;

function addSeconds(date, seconds) {
  return new Date(date.getTime() + seconds * 1000);
}

// A fast hash is enough here: the token is 32 random bytes, so unlike a 6-digit code it cannot be guessed.
function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function codeEmail(to, code) {
  const rest = `It works for ${codeMinutes} minutes.`;
  const ignore = "Didn't ask for this? You can ignore it. Nobody can sign up with your email without this code.";
  return {
    to,
    subject: `${code} is your Campus Buddy code`,
    text: `Your Campus Buddy code is ${code}\n\n${rest}\n\n${ignore}`,
    html: `<p>Your Campus Buddy code is</p><p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:0">${code}</p><p>${rest}</p><p style="color:#5C5650">${ignore}</p>`,
  };
}

// `send` is the test seam: the tests pass their own function, so they never reach Brevo.
export async function sendCode(db, email, { send = sendEmail, now = new Date() } = {}) {
  // Emails of people who never finished signing up are not kept.
  await db.query('DELETE FROM email_verifications WHERE last_sent_at < $1', [addSeconds(now, -keepHours * 3600)]);

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  // The slow password hash, because a fast one over only a million codes could be reversed in a moment.
  const codeHash = await hashPassword(code);
  // The cooldown lives in this one statement, so two taps at the same time still send one email.
  // It leaves the verified_ columns alone: asking for a code with someone else's email must not
  // cancel a sign-up they are in the middle of.
  const stored = await db.query(
    `INSERT INTO email_verifications AS saved (email, code_hash, expires_at, attempts, last_sent_at)
     VALUES ($1, $2, $3, 0, $4)
     ON CONFLICT (email) DO UPDATE
        SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at,
            attempts = 0, last_sent_at = EXCLUDED.last_sent_at
      WHERE saved.last_sent_at <= $5
     RETURNING email`,
    [email, codeHash, addSeconds(now, codeMinutes * 60), now, addSeconds(now, -resendSeconds)],
  );
  if (stored.rowCount === 0) {
    const last = await db.query('SELECT last_sent_at FROM email_verifications WHERE email = $1', [email]);
    const waited = last.rowCount ? (now - last.rows[0].last_sent_at) / 1000 : 0;
    return { status: 'cooldown', resend_in: Math.max(1, Math.ceil(resendSeconds - waited)) };
  }

  try {
    await send(codeEmail(email, code));
  } catch (error) {
    console.error('Code email failed:', error.message || error.code);
    // Nothing arrived, so the student may try again at once instead of waiting out the cooldown.
    await db.query(
      'UPDATE email_verifications SET expires_at = $3, last_sent_at = $4 WHERE email = $1 AND code_hash = $2',
      [email, codeHash, now, addSeconds(now, -resendSeconds)],
    );
    return { status: 'send_failed' };
  }
  return { status: 'sent', resend_in: resendSeconds };
}

// A right code returns a random token. Creating the account needs that token, not just a verified
// email, or anyone who knew the email could take the account while its owner fills in the profile.
export async function checkCode(db, email, code, { now = new Date() } = {}) {
  // The try is counted before the code is compared, so many guesses at once cannot pass the limit.
  const tried = await db.query(
    `UPDATE email_verifications SET attempts = attempts + 1
      WHERE email = $1 AND expires_at > $2 AND attempts < $3
      RETURNING code_hash, attempts`,
    [email, now, maxAttempts],
  );
  if (tried.rowCount === 0) {
    const open = await db.query('SELECT 1 FROM email_verifications WHERE email = $1 AND expires_at > $2', [email, now]);
    return { status: open.rowCount ? 'locked' : 'expired' };
  }

  const { code_hash: codeHash, attempts } = tried.rows[0];
  if (!(await verifyPassword(code, codeHash))) {
    return attempts >= maxAttempts ? { status: 'locked' } : { status: 'wrong', attempts_left: maxAttempts - attempts };
  }

  const token = randomBytes(32).toString('hex');
  // Ending the code here makes it work once only.
  await db.query(
    `UPDATE email_verifications SET expires_at = $2, verified_token_hash = $3, verified_until = $4
      WHERE email = $1`,
    [email, now, hashToken(token), addSeconds(now, verifiedMinutes * 60)],
  );
  return { status: 'verified', token };
}

export async function isEmailVerified(db, email, token, now = new Date()) {
  if (typeof token !== 'string') return false;
  const result = await db.query(
    'SELECT 1 FROM email_verifications WHERE email = $1 AND verified_token_hash = $2 AND verified_until > $3',
    [email, hashToken(token), now],
  );
  return result.rowCount > 0;
}
