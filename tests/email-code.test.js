import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

// The fixtures load .env, so they must come before any file that creates the pool.
import {
  addStudent, closeSandbox, fakeInbox, openSandbox, pool, skipReason, verifyEmail,
} from './helpers/db-fixtures.js';
import { jpegDataUrl, kb } from './helpers/photo-fixtures.js';
import {
  checkCode, codeMinutes, maxAttempts, resendSeconds, sendCode, verifiedMinutes,
} from '../server/helpers/email-code.js';
import { sendEmail } from '../server/helpers/send-email.js';
import { createProfile } from '../server/routes/profile.js';
import { cleanEmail, startSignUp } from '../server/routes/sign-up-and-log-in.js';

after(() => pool.end());

const email = '202599951@students.asu.edu.jo';
const otherEmail = '202599952@students.asu.edu.jo';
const password = 'campusbuddy10';
const start = new Date('2026-12-19T08:00:00Z');
const at = (seconds) => new Date(start.getTime() + seconds * 1000);

const profile = {
  first_name: 'Lina', last_name: 'Haddad', major: 'CS', academic_year: 'First Year', gender: 'Female',
  gender_preference: 'Only Girls', buddy_preference: 'Study', whatsapp_number: '962791234567',
  prompts: [{ question: 'Ask me about…', answer: 'Loops.' }], interest_tags: [],
  schedule_blocks: Array(25).fill(false),
  photos: [jpegDataUrl(20 * kb), jpegDataUrl(20 * kb), null, null],
};

async function inSandbox(run) {
  const db = await openSandbox();
  try {
    await run(db);
  } finally {
    await closeSandbox(db);
  }
}

async function storedRow(db, address = email) {
  return (await db.query('SELECT * FROM email_verifications WHERE email = $1', [address])).rows[0];
}

async function countStudents(db) {
  return (await db.query('SELECT count(*)::int AS total FROM students')).rows[0].total;
}

// Always a different code from the real one, so a "wrong code" test can never pass by luck.
function wrongCode(code) {
  return String((Number(code) + 1) % 1_000_000).padStart(6, '0');
}

describe('Batch 6: the email itself', () => {
  const settings = { BREVO_API_KEY: 'test-key', EMAIL_FROM: 'hello@example.com' };

  // Replaces both the settings and fetch, so this can never use a real key or reach Brevo.
  async function withBrevo(t, env, answer, run) {
    const before = { BREVO_API_KEY: process.env.BREVO_API_KEY, EMAIL_FROM: process.env.EMAIL_FROM };
    const { mock } = t.mock.method(globalThis, 'fetch', async () => answer);
    Object.assign(process.env, { BREVO_API_KEY: '', EMAIL_FROM: '', ...env });
    try {
      await run(mock);
    } finally {
      for (const [name, value] of Object.entries(before)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  }
  const message = { to: email, subject: 'Hi', text: 'Plain', html: '<p>Rich</p>' };

  test('the request matches Brevo\'s API', (t) => withBrevo(t, settings, new Response('{}', { status: 201 }), async (mock) => {
    await sendEmail(message);
    assert.equal(mock.callCount(), 1);
    const [url, request] = mock.calls[0].arguments;
    assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(request.method, 'POST');
    assert.equal(request.headers['api-key'], 'test-key');
    assert.deepEqual(JSON.parse(request.body), {
      sender: { name: 'Campus Buddy', email: 'hello@example.com' },
      to: [{ email }],
      subject: 'Hi',
      textContent: 'Plain',
      htmlContent: '<p>Rich</p>',
    });
  }));

  test('a refusal from Brevo is an error', (t) => withBrevo(t, settings, new Response('{"code":"unauthorized"}', { status: 401 }), async () => {
    await assert.rejects(sendEmail(message), /Brevo answered 401.*unauthorized/);
  }));

  test('missing settings are an error, and nothing is sent', (t) => withBrevo(t, {}, new Response('{}'), async (mock) => {
    await assert.rejects(sendEmail(message), /BREVO_API_KEY and EMAIL_FROM/);
    assert.equal(mock.callCount(), 0);
  }));

  test('emails are trimmed and lowercased', () => {
    assert.equal(cleanEmail('  202599951@Students.ASU.edu.jo '), email);
    assert.equal(cleanEmail(undefined), undefined);
  });
});

describe('Batch 6: sending a code', { skip: skipReason }, () => {
  test('a new ASU email gets a 6-digit code, stored only as a hash, that runs out after 10 minutes', () => inSandbox(async (db) => {
    const inbox = fakeInbox();
    const result = await startSignUp(db, { email, password }, { send: inbox.send, now: start });
    assert.deepEqual(result, { status: 'sent', resend_in: resendSeconds });

    assert.equal(inbox.emails.length, 1);
    assert.equal(inbox.emails[0].to, email);
    const code = inbox.lastCode();
    assert.match(code, /^\d{6}$/);
    assert.ok(inbox.emails[0].subject.includes(code) && inbox.emails[0].html.includes(code));

    const row = await storedRow(db);
    assert.match(row.code_hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
    assert.equal(row.expires_at.toISOString(), at(codeMinutes * 60).toISOString());
    assert.equal(row.last_sent_at.toISOString(), start.toISOString());
    assert.equal(row.attempts, 0);
    assert.equal(row.verified_token_hash, null);
    assert.equal(await countStudents(db), 0);
  }));

  test('a bad address, a short password or a registered email never gets an email', () => inSandbox(async (db) => {
    await addStudent(db, { email });
    const inbox = fakeInbox();
    const attempt = async (input) => (await startSignUp(db, { password, ...input }, { send: inbox.send })).status;

    for (const bad of ['lina@students.asu.edu.jo', '202599951@gmail.com', '202599951@students.asu.edu.jo.evil.com', '', undefined]) {
      assert.equal(await attempt({ email: bad }), 'invalid_email', String(bad));
    }
    assert.equal(await attempt({ email: otherEmail, password: 'short' }), 'short_password');
    assert.equal(await attempt({ email }), 'email_taken');
    assert.equal(inbox.emails.length, 0);
    assert.equal((await db.query('SELECT 1 FROM email_verifications')).rowCount, 0);
  }));

  test('a second code has to wait 60 seconds, and then replaces the first', () => inSandbox(async (db) => {
    const inbox = fakeInbox();
    await sendCode(db, email, { send: inbox.send, now: start });
    const firstHash = (await storedRow(db)).code_hash;

    assert.deepEqual(await sendCode(db, email, { send: inbox.send, now: at(15) }), { status: 'cooldown', resend_in: 45 });
    assert.deepEqual(await sendCode(db, email, { send: inbox.send, now: at(59.5) }), { status: 'cooldown', resend_in: 1 });
    assert.equal(inbox.emails.length, 1);
    assert.equal((await storedRow(db)).code_hash, firstHash, 'the code already in the inbox still counts');
    assert.equal((await sendCode(db, otherEmail, { send: inbox.send, now: at(15) })).status, 'sent', 'the wait is per email');

    assert.equal((await sendCode(db, email, { send: inbox.send, now: at(60) })).status, 'sent');
    const row = await storedRow(db);
    assert.notEqual(row.code_hash, firstHash);
    assert.equal(row.expires_at.toISOString(), at(60 + codeMinutes * 60).toISOString());
  }));

  test('when the email cannot be sent, the code is dead and the student may retry at once', () => inSandbox(async (db) => {
    let unsent;
    const failing = async (message) => {
      unsent = /\b\d{6}\b/.exec(message.text)[0];
      throw new Error('Brevo answered 500');
    };
    assert.deepEqual(await sendCode(db, email, { send: failing, now: start }), { status: 'send_failed' });
    assert.equal((await checkCode(db, email, unsent, { now: at(1) })).status, 'expired');

    const inbox = fakeInbox();
    assert.equal((await sendCode(db, email, { send: inbox.send, now: at(1) })).status, 'sent');
  }));

  test('emails of people who never finished are deleted after a day', () => inSandbox(async (db) => {
    const inbox = fakeInbox();
    await sendCode(db, email, { send: inbox.send, now: start });
    await sendCode(db, otherEmail, { send: inbox.send, now: at(25 * 3600) });
    assert.equal(await storedRow(db), undefined);
    assert.ok(await storedRow(db, otherEmail));
  }));
});

describe('Batch 6: checking a code', { skip: skipReason }, () => {
  async function sent(db, now = start) {
    const inbox = fakeInbox();
    await sendCode(db, email, { send: inbox.send, now });
    return inbox.lastCode();
  }

  test('the right code works until the last second, and only once', () => inSandbox(async (db) => {
    const code = await sent(db);
    const result = await checkCode(db, email, code, { now: at(codeMinutes * 60 - 1) });
    assert.equal(result.status, 'verified');
    assert.match(result.token, /^[0-9a-f]{64}$/);
    assert.notEqual((await storedRow(db)).verified_token_hash, result.token, 'the token is stored as a hash');
    assert.equal((await checkCode(db, email, code, { now: at(codeMinutes * 60 - 1) })).status, 'expired');
  }));

  test('an expired code is refused', () => inSandbox(async (db) => {
    const code = await sent(db);
    assert.deepEqual(await checkCode(db, email, code, { now: at(codeMinutes * 60) }), { status: 'expired' });
    assert.equal((await storedRow(db)).verified_token_hash, null);
  }));

  test('an email that never asked for a code, or somebody else\'s code, is refused', () => inSandbox(async (db) => {
    const code = await sent(db);
    assert.deepEqual(await checkCode(db, otherEmail, code, { now: at(1) }), { status: 'expired' });
  }));

  test('five wrong tries lock the code, even for the right one, until a new code is sent', () => inSandbox(async (db) => {
    const code = await sent(db);
    for (let left = maxAttempts - 1; left > 0; left -= 1) {
      assert.deepEqual(await checkCode(db, email, wrongCode(code), { now: at(5) }), { status: 'wrong', attempts_left: left });
    }
    assert.deepEqual(await checkCode(db, email, wrongCode(code), { now: at(5) }), { status: 'locked' });
    assert.deepEqual(await checkCode(db, email, code, { now: at(6) }), { status: 'locked' });
    assert.equal((await storedRow(db)).attempts, maxAttempts);

    const next = await sent(db, at(60));
    assert.equal((await checkCode(db, email, next, { now: at(61) })).status, 'verified');
  }));

  test('the right code on the fifth try still works', () => inSandbox(async (db) => {
    const code = await sent(db);
    for (let tries = 1; tries < maxAttempts; tries += 1) await checkCode(db, email, wrongCode(code), { now: at(5) });
    assert.equal((await checkCode(db, email, code, { now: at(5) })).status, 'verified');
  }));
});

describe('Batch 6: no account without a checked email', { skip: skipReason }, () => {
  test('a checked email creates the account and leaves no verification behind', () => inSandbox(async (db) => {
    const verificationToken = await verifyEmail(db, email, start);
    const result = await createProfile(db, { email, password, profile, verificationToken }, at(verifiedMinutes * 60 - 1));
    assert.equal(result.status, 'created');
    assert.equal(await storedRow(db), undefined);
    const secondAccount = { email, password: 'another-password', profile, verificationToken };
    assert.equal((await createProfile(db, secondAccount, at(1))).status, 'email_taken');
    assert.equal(await countStudents(db), 1);
  }));

  test('a hand-made request without the right token is refused', () => inSandbox(async (db) => {
    const verificationToken = await verifyEmail(db, email, start);
    const otherToken = await verifyEmail(db, otherEmail, start);
    const { verified_token_hash: storedHash } = await storedRow(db);

    // The email is verified here, so this also covers someone else racing its real owner.
    for (const token of [undefined, null, '', true, 'a'.repeat(64), otherToken, storedHash, [verificationToken]]) {
      const result = await createProfile(db, { email, password, profile, verificationToken: token }, at(1));
      assert.deepEqual(result, { status: 'email_not_verified' }, String(token));
    }
    assert.equal(await countStudents(db), 0);
    assert.equal((await createProfile(db, { email, password, profile, verificationToken }, at(1))).status, 'created');
  }));

  test('asking for a code is not enough, and neither is a wrong one', () => inSandbox(async (db) => {
    const inbox = fakeInbox();
    await sendCode(db, email, { send: inbox.send, now: start });
    const wrong = await checkCode(db, email, wrongCode(inbox.lastCode()), { now: at(1) });
    const result = await createProfile(db, { email, password, profile, verificationToken: wrong.token }, at(2));
    assert.equal(result.status, 'email_not_verified');
    assert.equal(await countStudents(db), 0);
  }));

  test('the check runs out after an hour', () => inSandbox(async (db) => {
    const verificationToken = await verifyEmail(db, email, start);
    const result = await createProfile(db, { email, password, profile, verificationToken }, at(verifiedMinutes * 60));
    assert.equal(result.status, 'email_not_verified');
  }));

  test('a stranger asking for a code with my email does not cancel my sign-up', () => inSandbox(async (db) => {
    const verificationToken = await verifyEmail(db, email, start);
    const inbox = fakeInbox();
    assert.equal((await sendCode(db, email, { send: inbox.send, now: at(120) })).status, 'sent');
    assert.equal((await createProfile(db, { email, password, profile, verificationToken }, at(180))).status, 'created');
  }));
});
