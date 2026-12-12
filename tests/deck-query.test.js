import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

// The fixtures load .env, so they must come before any file that creates the pool.
import {
  addStudent, addSwipe, addViewLogs, allCells, closeSandbox, openSandbox, pool, skipReason,
} from './helpers/db-fixtures.js';
import { getDeck } from '../server/routes/deck.js';

after(() => pool.end());

async function inSandbox(run) {
  const db = await openSandbox();
  try {
    await run(db);
  } finally {
    await closeSandbox(db);
  }
}

describe('ticket 05: deck query', { skip: skipReason }, () => {
  test('R7: the highest-overlap profile is at index 0 on every run', () => inSandbox(async (db) => {
    const viewer = await addStudent(db, { freeBlocks: allCells });
    const best = await addStudent(db, { firstName: 'Best', freeBlocks: [0, 1, 2, 3, 4, 5] });
    // Several ties below the best, so the random tie-breaker has something to shuffle.
    for (let index = 0; index < 5; index += 1) {
      await addStudent(db, { freeBlocks: [0, 1, 2] });
    }

    for (let run = 0; run < 25; run += 1) {
      const deck = await getDeck(db, viewer);
      assert.equal(deck.status, 'cards');
      assert.equal(deck.cards[0].id, best);
      assert.equal(deck.cards[0].overlap_score, 6);
      const scores = deck.cards.map((card) => card.overlap_score);
      assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
    }
  }));

  test('R7, R15: own, already-swiped and gender-filtered profiles never appear', () => inSandbox(async (db) => {
    const viewer = await addStudent(db, { gender: 'Female', genderPreference: 'Only Girls', freeBlocks: [1] });
    const visible = await addStudent(db, { gender: 'Female', genderPreference: 'Only Girls' });
    const liked = await addStudent(db, { gender: 'Female', genderPreference: 'Both' });
    const passed = await addStudent(db, { gender: 'Female', genderPreference: 'Only Girls' });
    const boy = await addStudent(db, { gender: 'Male', genderPreference: 'Both' });
    await addSwipe(db, viewer, liked, 'like');
    await addSwipe(db, viewer, passed, 'pass');

    const ids = (await getDeck(db, viewer)).cards.map((card) => card.id);
    assert.deepEqual(ids, [visible]);
    for (const hidden of [viewer, liked, passed, boy]) {
      assert.ok(!ids.includes(hidden));
    }
  }));

  test('R15: a Both student never sees someone whose preference excludes them', () => inSandbox(async (db) => {
    const viewer = await addStudent(db, { gender: 'Female', genderPreference: 'Both' });
    const girlOnlyGirls = await addStudent(db, { gender: 'Female', genderPreference: 'Only Girls' });
    const boyBoth = await addStudent(db, { gender: 'Male', genderPreference: 'Both' });
    const boyOnlyBoys = await addStudent(db, { gender: 'Male', genderPreference: 'Only Boys' });

    const ids = (await getDeck(db, viewer)).cards.map((card) => card.id).sort();
    assert.deepEqual(ids, [girlOnlyGirls, boyBoth].sort());
    assert.ok(!ids.includes(boyOnlyBoys));
  }));

  test('N3: 15 swipes today return the cap signal instead of cards', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const other = await addStudent(db);
    await addStudent(db);
    await addViewLogs(db, viewer, other, 15);

    const deck = await getDeck(db, viewer);
    assert.equal(deck.status, 'cap_reached');
    assert.deepEqual(deck.cards, []);
  }));

  test('N3, R7: the cap wins over deck exhausted when no candidates remain', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const onlyOther = await addStudent(db);
    await addSwipe(db, viewer, onlyOther, 'pass');
    await addViewLogs(db, viewer, onlyOther, 15);

    assert.equal((await getDeck(db, viewer)).status, 'cap_reached');
  }));

  test('R7: under the cap with nobody left, the deck is exhausted', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const onlyOther = await addStudent(db);
    await addSwipe(db, viewer, onlyOther, 'pass');
    await addViewLogs(db, viewer, onlyOther, 1);

    const deck = await getDeck(db, viewer);
    assert.equal(deck.status, 'deck_exhausted');
    assert.deepEqual(deck.cards, []);
  }));

  test('N3: under the cap, never more cards than the swipes left today', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const ids = [];
    for (let index = 0; index < 8; index += 1) {
      ids.push(await addStudent(db));
    }
    await addViewLogs(db, viewer, ids[0], 12);

    assert.equal((await getDeck(db, viewer)).cards.length, 3);
  }));

  test('shared_blocks is true exactly where both students are free', () => inSandbox(async (db) => {
    const viewerBlocks = [0, 3, 7, 12, 24];
    const candidateBlocks = [3, 4, 12, 20, 24];
    const viewer = await addStudent(db, { freeBlocks: viewerBlocks });
    await addStudent(db, { freeBlocks: candidateBlocks });

    const [card] = (await getDeck(db, viewer)).cards;
    const expected = Array.from(
      { length: 25 },
      (_, cell) => viewerBlocks.includes(cell) && candidateBlocks.includes(cell),
    );
    assert.deepEqual(card.shared_blocks, expected);
    assert.equal(card.overlap_score, 3);
  }));

  test('R8: a 0-overlap profile with a different major and buddy preference stays in, last and flagged', () => inSandbox(async (db) => {
    const viewer = await addStudent(db, { major: 'Computer Science', buddyPreference: 'Study', freeBlocks: [0, 1] });
    const overlapping = await addStudent(db, { freeBlocks: [1] });
    const conflicting = await addStudent(db, { major: 'Pharmacy', buddyPreference: 'Hangout', freeBlocks: [10, 11] });

    const { cards } = await getDeck(db, viewer);
    assert.deepEqual(cards.map((card) => card.id), [overlapping, conflicting]);
    assert.equal(cards[1].overlap_score, 0);
    assert.equal(cards[1].zero_overlap, true);
    assert.equal(cards[0].zero_overlap, false);
  }));

  test('N4, R9: deck cards carry no contact details, gender, preference, birthday or photo data', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    await addStudent(db);

    const [card] = (await getDeck(db, viewer)).cards;
    for (const field of [
      'whatsapp_number', 'instagram_handle', 'discord_handle', 'x_handle', 'gender',
      'gender_preference', 'birthday', 'password_hash', 'email', 'main_photo', 'extra_photos',
    ]) {
      assert.ok(!(field in card), `${field} must not be in a deck card`);
    }
    const text = JSON.stringify(card);
    assert.ok(!text.includes('962790000000') && !text.includes('data:image'));
    assert.equal(card.photo_count, 2);
  }));

  test('buddy_count comes with cards, cap reached and deck exhausted responses', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const buddy = await addStudent(db);
    const oneSided = await addStudent(db);
    await addSwipe(db, viewer, buddy, 'like');
    await addSwipe(db, buddy, viewer, 'like');
    await addSwipe(db, oneSided, viewer, 'like');
    await addSwipe(db, viewer, oneSided, 'pass');

    assert.equal((await getDeck(db, viewer)).status, 'deck_exhausted');
    assert.equal((await getDeck(db, viewer)).buddy_count, 1);

    await addStudent(db);
    const withCards = await getDeck(db, viewer);
    assert.equal(withCards.status, 'cards');
    assert.equal(withCards.buddy_count, 1);

    await addViewLogs(db, viewer, buddy, 15);
    const capped = await getDeck(db, viewer);
    assert.equal(capped.status, 'cap_reached');
    assert.equal(capped.buddy_count, 1);
  }));
});
