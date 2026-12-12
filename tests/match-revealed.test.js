import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

// The fixtures load .env, so they must come before any file that creates the pool.
import {
  addStudent, addSwipe, closeSandbox, openSandbox, pool, skipReason,
} from './helpers/db-fixtures.js';
import { getMatchDetails, getStudentCard } from '../server/routes/match-revealed.js';

after(() => pool.end());

async function inSandbox(run) {
  const db = await openSandbox();
  try {
    await run(db);
  } finally {
    await closeSandbox(db);
  }
}

const contactAndPrivateFields = [
  'whatsapp_number', 'instagram_handle', 'discord_handle', 'x_handle',
  'gender', 'gender_preference', 'birthday', 'email', 'password_hash', 'main_photo', 'extra_photos',
];

describe('ticket 08: student card route', { skip: skipReason }, () => {
  test('answers for the viewer\'s own id, with shared_blocks all false', () => inSandbox(async (db) => {
    const viewer = await addStudent(db, { firstName: 'Sara', freeBlocks: [0, 1, 2] });

    const card = await getStudentCard(db, viewer, viewer);
    assert.ok(card);
    assert.equal(card.id, viewer);
    assert.equal(card.first_name, 'Sara');
    assert.equal(card.own_card, true);
    assert.equal(card.shared_blocks.length, 25);
    assert.ok(card.shared_blocks.every((cell) => cell === false));
    assert.equal(card.zero_overlap, false);
  }));

  test('answers for a mutual match, with shared_blocks computed for the viewer', () => inSandbox(async (db) => {
    const viewer = await addStudent(db, { freeBlocks: [0, 1, 2, 7] });
    const buddy = await addStudent(db, { firstName: 'Rania', freeBlocks: [1, 2, 3, 20] });
    await addSwipe(db, viewer, buddy, 'like');
    await addSwipe(db, buddy, viewer, 'like');

    const card = await getStudentCard(db, viewer, buddy);
    assert.ok(card);
    assert.equal(card.first_name, 'Rania');
    assert.equal(card.own_card, false);
    assert.equal(card.overlap_score, 2);
    assert.deepEqual(
      card.shared_blocks.flatMap((shared, cell) => (shared ? [cell] : [])),
      [1, 2],
    );
    assert.equal(card.photo_count, 2);
    for (const field of contactAndPrivateFields) {
      assert.equal(field in card, false, `${field} must never be on a card`);
    }
  }));

  test('answers 404 (null) for a student with only a one-sided like', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const other = await addStudent(db);
    await addSwipe(db, viewer, other, 'like');
    assert.equal(await getStudentCard(db, viewer, other), null);

    const liker = await addStudent(db);
    await addSwipe(db, liker, viewer, 'like');
    assert.equal(await getStudentCard(db, viewer, liker), null);
  }));

  test('answers 404 (null) when one side passed instead of liking', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const other = await addStudent(db);
    await addSwipe(db, viewer, other, 'like');
    await addSwipe(db, other, viewer, 'pass');
    assert.equal(await getStudentCard(db, viewer, other), null);
  }));

  test('answers 404 (null) for a student with no swipes and for an unknown id', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const stranger = await addStudent(db);
    assert.equal(await getStudentCard(db, viewer, stranger), null);
    assert.equal(await getStudentCard(db, viewer, 'STU_0000000000000000'), null);
    assert.equal(await getStudentCard(db, viewer, 'not-an-id'), null);
  }));
});

describe('ticket 08: match-details route', { skip: skipReason }, () => {
  test('returns contact details for a mutual match', () => inSandbox(async (db) => {
    const viewer = await addStudent(db, { firstName: 'Sara' });
    const buddy = await addStudent(db, { firstName: 'Rania', major: 'Pharmacy' });
    await addSwipe(db, viewer, buddy, 'like');
    await addSwipe(db, buddy, viewer, 'like');

    const details = await getMatchDetails(db, viewer, buddy);
    assert.equal(details.viewer_first_name, 'Sara');
    assert.equal(details.buddy.id, buddy);
    assert.equal(details.buddy.first_name, 'Rania');
    assert.equal(details.buddy.major, 'Pharmacy');
    assert.equal(details.buddy.whatsapp_number, '962790000000');
    assert.equal(details.buddy.instagram_handle, 'insta_handle');
    assert.equal(details.buddy.discord_handle, 'discord_handle');
    assert.equal(details.buddy.x_handle, 'x_handle');
    assert.equal('password_hash' in details.buddy, false);
    assert.equal('gender' in details.buddy, false);
  }));

  test('answers 404 (null) for a one-sided like, the viewer\'s own id and an unknown id', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const other = await addStudent(db);
    await addSwipe(db, viewer, other, 'like');

    assert.equal(await getMatchDetails(db, viewer, other), null);
    assert.equal(await getMatchDetails(db, viewer, viewer), null);
    assert.equal(await getMatchDetails(db, viewer, 'STU_0000000000000000'), null);
  }));
});
