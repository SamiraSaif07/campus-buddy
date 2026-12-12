import { test } from 'node:test';
import assert from 'node:assert/strict';

// The fixtures load .env, so they must come before any file that creates the pool.
import { pool } from './helpers/db-fixtures.js';
import { isStudentEmail } from '../server/routes/sign-up-and-log-in.js';

// Importing the route file loads the pool; closing it lets the test process exit.
test.after(() => pool.end());

test('R1: only digits before @students.asu.edu.jo are accepted', () => {
  assert.equal(isStudentEmail('202400000@students.asu.edu.jo'), true);
  assert.equal(isStudentEmail('2025@students.asu.edu.jo'), true);

  for (const email of [
    'samira@students.asu.edu.jo',
    '2024.00000@students.asu.edu.jo',
    '202400000@asu.edu.jo',
    '202400000@students.asu.edu.jo.evil.com',
    '202400000@gmail.com',
    '@students.asu.edu.jo',
    '',
    undefined,
  ]) {
    assert.equal(isStudentEmail(email), false, `${email} must be rejected`);
  }
});
