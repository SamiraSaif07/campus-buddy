import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { closeSandbox, openSandbox, pool, skipReason } from './helpers/db-fixtures.js';
import { jpegDataUrl, kb, pngDataUrl, webpDataUrl } from './helpers/photo-fixtures.js';
import { checkProfile, createProfile, isAcceptedPhoto, messages } from '../server/routes/profile.js';

after(() => pool.end());

describe('ticket 12: photo upload check (R3, N6)', () => {
  test('a valid 60 KB WebP is accepted', () => {
    assert.equal(isAcceptedPhoto(webpDataUrl(60 * kb)), true);
  });

  test('a 101 KB photo is rejected; exactly 100 KB is accepted', () => {
    assert.equal(isAcceptedPhoto(jpegDataUrl(101 * kb)), false);
    assert.equal(isAcceptedPhoto(webpDataUrl(101 * kb)), false);
    assert.equal(isAcceptedPhoto(jpegDataUrl(100 * kb)), true);
  });

  test('a non-image data URL is rejected', () => {
    const text = `data:text/plain;base64,${Buffer.from('not a photo').toString('base64')}`;
    assert.equal(isAcceptedPhoto(text), false);
  });

  test('a PNG, a renamed PNG and a link are rejected', () => {
    assert.equal(isAcceptedPhoto(pngDataUrl(20 * kb)), false);
    assert.equal(isAcceptedPhoto(pngDataUrl(20 * kb).replace('image/png', 'image/jpeg')), false, 'the bytes must match the label');
    assert.equal(isAcceptedPhoto('https://example.com/me.jpg'), false, 'there is no photo link field');
    assert.equal(isAcceptedPhoto(null), false);
  });

  test('the profile check marks the frame and the banner message is the R3 sentence', () => {
    const { errors } = checkProfile({ photos: [jpegDataUrl(101 * kb), 'data:text/plain;base64,aGk=', null, null] });
    assert.equal(errors.photo_0, messages.photo);
    assert.equal(errors.photo_1, messages.photo);
    assert.equal(messages.photo, "That file isn't a photo. Pick a JPG, PNG or WebP image.");
  });

  test('main photo and Photo 2 are required; the circle and rectangle are optional', () => {
    const { errors } = checkProfile({ photos: [null, null, webpDataUrl(kb), webpDataUrl(kb)] });
    assert.equal(errors.photo_0, messages.mainPhoto);
    assert.equal(errors.photo_1, messages.secondPhoto);
    assert.equal(errors.photo_2, undefined);
  });

  test('a { keep } pointer is refused on a first save, when nothing is stored yet', () => {
    const { errors } = checkProfile({ photos: [{ keep: 'main' }, { keep: 1 }, null, null] }, null);
    assert.equal(errors.photo_0, messages.photo);
    assert.equal(errors.photo_1, messages.photo);
  });
});

describe('ticket 12: oversized photos never reach the table', { skip: skipReason }, () => {
  test('a save carrying a 101 KB photo stores nothing', async () => {
    const db = await openSandbox();
    try {
      const result = await createProfile(db, {
        email: '202410587@students.asu.edu.jo',
        password: 'campusbuddy10',
        profile: {
          first_name: 'Lina', last_name: 'Haddad', major: 'CS', academic_year: 'First Year', gender: 'Female',
          gender_preference: 'Only Girls', buddy_preference: 'Study', whatsapp_number: '962791234567',
          prompts: [{ question: 'Ask me about…', answer: 'Loops.' }], interest_tags: [],
          schedule_blocks: Array(25).fill(false),
          photos: [jpegDataUrl(101 * kb), webpDataUrl(60 * kb), null, null],
        },
      });
      assert.equal(result.status, 'invalid');
      assert.equal(result.errors.photo_0, messages.photo);
      const count = await db.query('SELECT count(*)::int AS total FROM students');
      assert.equal(count.rows[0].total, 0);
    } finally {
      await closeSandbox(db);
    }
  });
});
