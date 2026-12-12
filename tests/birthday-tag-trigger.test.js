import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { addStudent, addSwipe, closeSandbox, openSandbox, pool, skipReason } from './helpers/db-fixtures.js';
import { getDeck } from '../server/routes/deck.js';
import { getStudentCard } from '../server/routes/match-revealed.js';

after(() => pool.end());

async function inSandbox(run) {
  const db = await openSandbox();
  try {
    await run(db);
  } finally {
    await closeSandbox(db);
  }
}

function tagFor(deck, id) {
  return deck.cards.find((card) => card.id === id).birthday_today;
}

describe('ticket 13: birthday tag (R10, N5)', { skip: skipReason }, () => {
  test('a matching MM-DD shows the tag; another date or none does not', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const today = await addStudent(db, { firstName: 'Rania', birthday: '03-14' });
    const other = await addStudent(db, { birthday: '03-15' });
    const none = await addStudent(db);

    // 10:00 in Amman on 14 March.
    const deck = await getDeck(db, viewer, new Date('2027-03-14T07:00:00Z'));
    assert.equal(tagFor(deck, today), true);
    assert.equal(tagFor(deck, other), false);
    assert.equal(tagFor(deck, none), false);
  }));

  test('the day follows Asia/Amman, so the tag moves at 00:00 Amman with no reset job', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    const birthday = await addStudent(db, { birthday: '03-14' });

    // 23:30 UTC on 13 March is already 02:30 on 14 March in Amman (UTC+3).
    assert.equal(tagFor(await getDeck(db, viewer, new Date('2027-03-13T23:30:00Z')), birthday), true);
    // 20:59 UTC on 13 March is still 23:59 on 13 March in Amman.
    assert.equal(tagFor(await getDeck(db, viewer, new Date('2027-03-13T20:59:00Z')), birthday), false);
    // 21:00 UTC on 14 March is 00:00 on 15 March in Amman: the tag has moved on.
    assert.equal(tagFor(await getDeck(db, viewer, new Date('2027-03-14T21:00:00Z')), birthday), false);
  }));

  test('the date itself never reaches the browser', () => inSandbox(async (db) => {
    const viewer = await addStudent(db);
    await addStudent(db, { birthday: '03-14' });
    const deck = await getDeck(db, viewer, new Date('2027-03-14T07:00:00Z'));
    for (const card of deck.cards) assert.equal('birthday' in card, false);
  }));

  test('the "See their card" route carries the same tag, and so does the student\'s own card', () => inSandbox(async (db) => {
    const viewer = await addStudent(db, { birthday: '03-14' });
    const buddy = await addStudent(db, { birthday: '03-14' });
    await addSwipe(db, viewer, buddy, 'like');
    await addSwipe(db, buddy, viewer, 'like');
    const now = new Date('2027-03-14T07:00:00Z');

    const card = await getStudentCard(db, viewer, buddy, now);
    assert.equal(card.birthday_today, true);
    assert.equal('birthday' in card, false);
    assert.equal((await getStudentCard(db, viewer, viewer, now)).birthday_today, true);
    assert.equal((await getStudentCard(db, viewer, buddy, new Date('2027-06-01T07:00:00Z'))).birthday_today, false);
  }));
});
