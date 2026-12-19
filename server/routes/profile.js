import { randomBytes } from 'node:crypto';
import { Router } from 'express';

import pool from '../db/pool.js';
import { isEmailVerified } from '../helpers/email-code.js';
import { hashPassword, verifyPassword } from '../helpers/password.js';
import {
  academicYears, asuSpots, buddyPreferences, genders, interestGroups, interestTags, majorSuggestions,
  mbtiTypes, ownGenderPreference, promptGroups, promptQuestions,
} from '../helpers/profile-lists.js';
import { createSessionToken, requireStudent } from '../helpers/session.js';
import { cleanEmail, isStudentEmail } from './sign-up-and-log-in.js';

// Screen 2: the profile form (ticket 11) and its photo check (ticket 12).

const router = Router();

export const maxPhotoBytes = 100 * 1024;
const scheduleCells = 25;
const maxAnswerLength = 150;
const maxInterests = 8;
const maxPrompts = 3;
const minPasswordLength = 8;
// Not set by the docs; only there so a hand-made request cannot fill a card with a novel.
const maxNameLength = 40;
const maxMajorLength = 60;
const photoSlots = 4;

export const messages = {
  photo: "That file isn't a photo. Pick a JPG, PNG or WebP image.",
  mainPhoto: 'Add your main photo.',
  secondPhoto: 'Add a second photo. Two photos are required.',
  firstName: 'Add your first name.',
  lastName: 'Add your last name.',
  nameLength: `Keep it under ${maxNameLength} characters.`,
  major: 'Add your major.',
  majorLength: `Keep it under ${maxMajorLength} characters.`,
  academicYear: 'Pick your academic year.',
  gender: 'Pick your gender.',
  genderLocked: "Gender can't be changed once your profile is saved.",
  genderPreference: "Pick who you'd like to meet.",
  buddyPreference: "Pick what you're looking for.",
  whatsapp: 'Enter the 9 digits after +962, e.g. 791234567',
  promptMissing: 'Answer at least one prompt',
  promptLength: `Keep each answer to ${maxAnswerLength} characters.`,
  promptChoice: 'Pick a different prompt from the list for each answer.',
  interests: `Pick up to ${maxInterests} interests from the list.`,
  birthday: 'Pick a real month and day.',
  mbti: 'Pick one of the 16 types.',
  spot: 'Pick a spot from the list.',
  handle: 'Use 2 to 32 letters, numbers, dots or underscores.',
  schedule: "Your free blocks didn't come through. Try again.",
  email: 'Use your ASU student email, e.g. 202400000@students.asu.edu.jo.',
  emailTaken: 'This email already has an account.',
  emailNotVerified: 'We need to check your email again before saving. Your profile is still here.',
  password: 'At least 8 characters',
  saveFailed: "Couldn't save your profile. Your changes are still here.",
  loadFailed: "Couldn't load your profile.",
};

function createId(prefix) {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}

// ---------- Photo check (R3, N6) ----------

const photoPattern = /^data:image\/(webp|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/;
// Base64 grows bytes by 4/3, so anything longer than this cannot decode to 100 KB or less.
const maxBase64Length = Math.ceil(maxPhotoBytes / 3) * 4;

// The label alone proves nothing, so the first bytes must agree with it: a renamed PNG or a text file is refused.
function bytesMatchType(bytes, type) {
  if (type === 'jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return bytes.length > 12
    && bytes.toString('latin1', 0, 4) === 'RIFF'
    && bytes.toString('latin1', 8, 12) === 'WEBP';
}

// Only a WebP or JPEG data URL of at most 100 KB is accepted, so a browser that skips
// the shrinking step still cannot fill the free database (decisions.md, 2026-11-19).
export function isAcceptedPhoto(value) {
  if (typeof value !== 'string') return false;
  const match = photoPattern.exec(value);
  if (!match || match[2].length > maxBase64Length) return false;
  const bytes = Buffer.from(match[2], 'base64');
  return bytes.length > 0 && bytes.length <= maxPhotoBytes && bytesMatchType(bytes, match[1]);
}

// A slot is a new data URL, a { keep } pointer to a photo already stored (so an edit need not
// re-send photos the browser only has as links), or null for an empty frame.
function resolvePhoto(slotValue, existing, errors, field) {
  if (slotValue === null || slotValue === undefined || slotValue === '') return null;
  if (typeof slotValue === 'object' && 'keep' in slotValue) {
    const { keep } = slotValue;
    const stored = keep === 'main' ? existing?.main_photo : existing?.extra_photos?.[Number(keep) - 1];
    if (typeof stored === 'string' && (keep === 'main' || [1, 2, 3].includes(Number(keep)))) return stored;
    errors[field] = messages.photo;
    return null;
  }
  if (!isAcceptedPhoto(slotValue)) {
    errors[field] = messages.photo;
    return null;
  }
  return slotValue;
}

// ---------- Profile check (R5, R6, R15, N5, N8) ----------

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function optional(value) {
  const text = cleanText(value);
  return text === '' ? null : text;
}

// Stored without "@", so Screens 4 and 5 can build https://instagram.com/<handle> and https://x.com/<handle>.
function cleanHandle(value, errors, field) {
  const text = cleanText(value).replace(/^@+/, '');
  if (!text) return null;
  if (!/^[A-Za-z0-9._]{2,32}$/.test(text)) errors[field] = messages.handle;
  return text;
}

// N5: month and day only, never a year. Feb 29 is allowed: the tag then shows only in leap years.
export function isBirthday(value) {
  const match = /^(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const month = Number(match[1]);
  const day = Number(match[2]);
  const daysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth[month - 1];
}

// Pure, so the same rules are tested without a database. `existing` is the stored row on an edit
// (for kept photos and the gender lock) and null on the first save.
export function checkProfile(input, existing = null) {
  const errors = {};
  const profile = input && typeof input === 'object' ? input : {};

  const firstName = cleanText(profile.first_name);
  const lastName = cleanText(profile.last_name);
  const major = cleanText(profile.major);
  if (!firstName) errors.first_name = messages.firstName;
  else if (firstName.length > maxNameLength) errors.first_name = messages.nameLength;
  if (!lastName) errors.last_name = messages.lastName;
  else if (lastName.length > maxNameLength) errors.last_name = messages.nameLength;
  if (!major) errors.major = messages.major;
  else if (major.length > maxMajorLength) errors.major = messages.majorLength;

  if (!academicYears.includes(profile.academic_year)) errors.academic_year = messages.academicYear;
  if (!buddyPreferences.includes(profile.buddy_preference)) errors.buddy_preference = messages.buddyPreference;

  // Gender is locked after the first save (decided 2026-12-12), so the stored value wins any argument.
  const gender = profile.gender;
  if (!genders.includes(gender)) errors.gender = messages.gender;
  else if (existing && existing.gender !== gender) errors.gender = messages.genderLocked;

  // R15: only the student's own gender's option or Both; an opposite-only choice is never offered.
  const genderPreference = profile.gender_preference;
  if (!genders.includes(gender) || ![ownGenderPreference[gender], 'Both'].includes(genderPreference)) {
    errors.gender_preference = messages.genderPreference;
  }

  const whatsappNumber = cleanText(profile.whatsapp_number);
  if (!/^962\d{9}$/.test(whatsappNumber)) errors.whatsapp_number = messages.whatsapp;

  const birthday = optional(profile.birthday);
  if (birthday !== null && !isBirthday(birthday)) errors.birthday = messages.birthday;
  const mbti = optional(profile.mbti);
  if (mbti !== null && !mbtiTypes.includes(mbti)) errors.mbti = messages.mbti;
  const favouriteSpot = optional(profile.favourite_spot);
  if (favouriteSpot !== null && !asuSpots.includes(favouriteSpot)) errors.favourite_spot = messages.spot;

  const instagramHandle = cleanHandle(profile.instagram_handle, errors, 'instagram_handle');
  const discordHandle = cleanHandle(profile.discord_handle, errors, 'discord_handle');
  const xHandle = cleanHandle(profile.x_handle, errors, 'x_handle');

  // Prompts: 1 to 3, each from prompts.md, each used once, answers at most 150 characters (R5, N8).
  const rawPrompts = Array.isArray(profile.prompts) ? profile.prompts : [];
  const prompts = rawPrompts
    .filter((prompt) => prompt && typeof prompt === 'object')
    .map((prompt) => ({ question: cleanText(prompt.question), answer: cleanText(prompt.answer) }))
    .filter((prompt) => prompt.question || prompt.answer);
  const questions = prompts.map((prompt) => prompt.question);
  if (!Array.isArray(profile.prompts) || prompts.length === 0) {
    errors.prompts = messages.promptMissing;
  } else if (prompts.length > maxPrompts
    || new Set(questions).size !== questions.length
    || !questions.every((question) => promptQuestions.has(question))) {
    errors.prompts = messages.promptChoice;
  } else if (prompts.some((prompt) => !prompt.answer)) {
    errors.prompts = messages.promptMissing;
  } else if (prompts.some((prompt) => prompt.answer.length > maxAnswerLength)) {
    errors.prompts = messages.promptLength;
  }

  const tags = profile.interest_tags ?? [];
  if (!Array.isArray(tags)
    || tags.length > maxInterests
    || new Set(tags).size !== tags.length
    || !tags.every((tag) => interestTags.has(tag))) {
    errors.interest_tags = messages.interests;
  }

  const blocks = profile.schedule_blocks;
  if (!Array.isArray(blocks) || blocks.length !== scheduleCells || !blocks.every((cell) => typeof cell === 'boolean')) {
    errors.schedule_blocks = messages.schedule;
  }

  // Photos: frame 0 is the main photo, frame 1 is Photo 2 (both required), frames 2 and 3 are optional.
  const slots = Array.isArray(profile.photos) ? profile.photos.slice(0, photoSlots) : [];
  const resolved = Array.from({ length: photoSlots }, (_, index) => (
    resolvePhoto(slots[index], existing, errors, `photo_${index}`)
  ));
  if (!resolved[0] && !errors.photo_0) errors.photo_0 = messages.mainPhoto;
  if (!resolved[1] && !errors.photo_1) errors.photo_1 = messages.secondPhoto;

  const values = {
    first_name: firstName,
    last_name: lastName,
    major,
    academic_year: profile.academic_year,
    buddy_preference: profile.buddy_preference,
    gender,
    gender_preference: genderPreference,
    whatsapp_number: whatsappNumber,
    birthday,
    mbti,
    favourite_spot: favouriteSpot,
    instagram_handle: instagramHandle,
    discord_handle: discordHandle,
    x_handle: xHandle,
    prompts,
    interest_tags: Array.isArray(tags) ? tags : [],
    schedule_blocks: blocks,
    main_photo: resolved[0],
    // Stored packed, so the card's photo_count still says which extra photos exist.
    extra_photos: resolved.slice(1).filter(Boolean),
  };
  return { errors, values };
}

// ---------- Database ----------

const editableColumns = [
  'first_name', 'last_name', 'major', 'academic_year', 'buddy_preference', 'gender', 'gender_preference',
  'whatsapp_number', 'birthday', 'mbti', 'favourite_spot', 'instagram_handle', 'discord_handle', 'x_handle',
  'prompts', 'interest_tags', 'schedule_blocks', 'main_photo', 'extra_photos',
];

function columnValues(values) {
  // pg would send a JS array as a Postgres array, which the JSONB column rejects.
  return editableColumns.map((column) => (column === 'prompts' ? JSON.stringify(values.prompts) : values[column]));
}

// The student's own data only. Photos are left out and load from the photo route;
// password_hash never leaves the server (N9).
export async function getOwnProfile(db, studentId) {
  const result = await db.query(
    `SELECT id, email, first_name, last_name, major, academic_year, buddy_preference, gender,
            gender_preference, whatsapp_number, birthday, mbti, favourite_spot, instagram_handle,
            discord_handle, x_handle, prompts, interest_tags, schedule_blocks,
            1 + cardinality(extra_photos) AS photo_count
       FROM students WHERE id = $1`,
    [studentId],
  );
  return result.rows[0] ?? null;
}

// A phone can lose the answer to a save that worked. When it tries again the account already exists and
// its email check is used up, so without this it would be stuck. The same email and password are what
// log-in asks for, so they prove it is the same student, and the retry is finished as an edit.
async function finishEarlierSave(db, { email, password, profile }) {
  const found = await db.query('SELECT id, password_hash, session_token FROM students WHERE email = $1', [email]);
  if (found.rowCount === 0) return null;
  const { id, password_hash: passwordHash, session_token: sessionToken } = found.rows[0];
  if (!sessionToken || !(await verifyPassword(password, passwordHash))) {
    return { status: 'email_taken', errors: { email: messages.emailTaken } };
  }
  const saved = await updateProfile(db, id, profile);
  return saved.status === 'saved' ? { status: 'created', studentId: id, sessionToken } : saved;
}

// Must run inside a transaction the caller opens, because a repeated save ends as an edit.
// The first successful save creates the row (data-model.md, Rules): before this, only the email and its
// hashed code are stored. The verified email is checked here and not in the route, so no caller can skip it.
export async function createProfile(db, { email, password, profile, verificationToken }, now = new Date()) {
  const errors = {};
  if (!isStudentEmail(email)) errors.email = messages.email;
  if (typeof password !== 'string' || password.length < minPasswordLength) errors.password = messages.password;
  const checked = checkProfile(profile, null);
  Object.assign(errors, checked.errors);
  if (Object.keys(errors).length) return { status: 'invalid', errors };
  const earlier = await finishEarlierSave(db, { email, password, profile });
  if (earlier) return earlier;
  if (!(await isEmailVerified(db, email, verificationToken, now))) return { status: 'email_not_verified' };

  const id = createId('STU');
  const passwordHash = await hashPassword(password);
  const sessionToken = createSessionToken();
  const placeholders = editableColumns.map((_, index) => `$${index + 5}`).join(', ');
  // ON CONFLICT makes a second request racing the same sign-up wait for the first and then add nothing.
  // The verification goes in the same statement, so it can never be used for a second account.
  const result = await db.query(
    `WITH used AS (DELETE FROM email_verifications WHERE email = $2)
     INSERT INTO students (id, email, password_hash, session_token, ${editableColumns.join(', ')})
     VALUES ($1, $2, $3, $4, ${placeholders})
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [id, email, passwordHash, sessionToken, ...columnValues(checked.values)],
  );
  // No row means another request for this email finished a moment ago; it may be this student's own first try.
  if (result.rowCount === 0) return finishEarlierSave(db, { email, password, profile });
  return { status: 'created', studentId: id, sessionToken };
}

// Must run inside a transaction the caller opens: the row lock keeps two saves from interleaving.
// Edits overwrite in place; nothing is ever deleted (data-model.md, Rules).
export async function updateProfile(db, studentId, profile) {
  const stored = await db.query(
    'SELECT gender, main_photo, extra_photos FROM students WHERE id = $1 FOR UPDATE',
    [studentId],
  );
  if (stored.rowCount === 0) return { status: 'not_found' };

  const checked = checkProfile(profile, stored.rows[0]);
  if (Object.keys(checked.errors).length) return { status: 'invalid', errors: checked.errors };

  const assignments = editableColumns.map((column, index) => `${column} = $${index + 2}`).join(', ');
  await db.query(`UPDATE students SET ${assignments} WHERE id = $1`, [studentId, ...columnValues(checked.values)]);
  return { status: 'saved' };
}

// ---------- Routes ----------

async function inTransaction(run) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('Profile rollback failed:', rollbackError.message || rollbackError.code);
    }
    throw error;
  } finally {
    client.release();
  }
}

function invalid(res, errors) {
  // The photo message doubles as a banner (design.md, Screen 2), so the browser gets it on its own too.
  const photoError = Object.keys(errors).some((field) => field.startsWith('photo_') && errors[field] === messages.photo);
  return res.status(400).json({
    error: 'invalid_profile',
    message: photoError ? messages.photo : 'Some details need another look.',
    errors,
  });
}

// The lists Screen 2 offers, from the same place the server checks against.
router.get('/api/profile/options', (req, res) => {
  res.set('Cache-Control', 'private, max-age=3600');
  res.json({
    academic_years: academicYears,
    genders,
    buddy_preferences: buddyPreferences,
    gender_preferences_for: { Female: [ownGenderPreference.Female, 'Both'], Male: [ownGenderPreference.Male, 'Both'] },
    asu_spots: asuSpots,
    mbti_types: mbtiTypes,
    major_suggestions: majorSuggestions,
    prompt_groups: promptGroups,
    interest_groups: interestGroups,
    max_answer_length: maxAnswerLength,
    max_interests: maxInterests,
  });
});

router.get('/api/profile', requireStudent, async (req, res) => {
  try {
    const profile = await getOwnProfile(pool, req.studentId);
    if (!profile) return res.status(404).json({ error: 'not_found', message: messages.loadFailed });
    return res.json({ profile });
  } catch (error) {
    console.error('Profile load failed:', error.message || error.code);
    return res.status(500).json({ error: 'server_error', message: messages.loadFailed });
  }
});

// First save from sign-up: no session exists yet, so the email and password come with the form.
router.post('/api/profile', async (req, res) => {
  const { password, profile, verificationToken } = req.body ?? {};
  try {
    const result = await inTransaction((client) => (
      createProfile(client, { email: cleanEmail(req.body?.email), password, profile, verificationToken })
    ));
    if (result.status === 'email_not_verified') {
      return res.status(403).json({ error: 'email_not_verified', message: messages.emailNotVerified });
    }
    if (result.status === 'email_taken') {
      return res.status(409).json({ error: 'email_taken', message: messages.emailTaken, errors: result.errors });
    }
    if (result.status === 'invalid') return invalid(res, result.errors);
    return res.status(201).json({ studentId: result.studentId, sessionToken: result.sessionToken });
  } catch (error) {
    console.error('Profile create failed:', error.message || error.code);
    return res.status(500).json({ error: 'server_error', message: messages.saveFailed });
  }
});

router.put('/api/profile', requireStudent, async (req, res) => {
  try {
    const result = await inTransaction((client) => updateProfile(client, req.studentId, req.body?.profile));
    if (result.status === 'invalid') return invalid(res, result.errors);
    if (result.status === 'not_found') return res.status(404).json({ error: 'not_found', message: messages.saveFailed });
    return res.json({ ok: true });
  } catch (error) {
    console.error('Profile save failed:', error.message || error.code);
    return res.status(500).json({ error: 'server_error', message: messages.saveFailed });
  }
});

export default router;
