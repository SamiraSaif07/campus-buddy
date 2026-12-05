import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const saltBytes = 16;
const keyBytes = 64;

export async function hashPassword(password) {
  const salt = randomBytes(saltBytes);
  const hash = await scryptAsync(password, salt, keyBytes);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

  export async function verifyPassword(password, storedValue) {
  if (typeof password !== 'string' || typeof storedValue !== 'string') return false;
  const [saltHex, hashHex] = storedValue.split(':');
  const expected = Buffer.from(hashHex ?? '', 'hex');
  // A malformed stored value must never match, and timingSafeEqual throws on unequal lengths.
  if (!saltHex || expected.length !== keyBytes) return false;

  const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'), keyBytes);
  // Constant-time comparison so response timing does not reveal how much of the hash matched.
  return timingSafeEqual(actual, expected);
}
