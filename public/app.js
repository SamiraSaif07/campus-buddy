// Campus Buddy front end: Screen 1 (ticket 04), Screen 2 (tickets 11 and 12), Screen 3 (tickets 06, 07,
// 10 and 13), Screen 4 (ticket 08) and Screen 5 (ticket 09).
// The browser only shows what the server returns: no cap counting, overlap or match checks here.

import { clampView, cropRect, maxZoom, moveView, startView, visibleShare, zoomView } from './photo-crop.js';

// The secret token proves who you are; the id is only used to show your own photo on Screen 4.
const sessionKey = 'campus_buddy_session_token';
const ownIdKey = 'campus_buddy_student_id';
// Before Batch 1 the id itself was the session. It is no longer accepted, so it is cleared on start.
const oldSessionKey = 'asu_matcher_student_id';
const studentEmailPattern = /^\d+@students\.asu\.edu\.jo$/;
const minPasswordLength = 8;
const swipeThreshold = 90;
const messages = {
  network: "Can't reach Campus Buddy right now. Check your connection and try again.",
  email: 'Use your ASU student email, e.g. 202400000@students.asu.edu.jo.',
  shortPassword: 'At least 8 characters',
  deckFailed: "Couldn't load your deck.",
  swipeFailed: "Your swipe didn't go through. Try again.",
  capReached: "That's your 15 for today. Come back tomorrow for a fresh deck.",
  exhausted: "You've seen everyone for now. New students join all the time — check back later.",
  matchDetailsFailed: "We couldn't load their details right now. Your match is saved. You'll find them on your Buddies screen.",
  noSocials: 'No extra socials added. WhatsApp is the way to say hi.',
  reportFailed: "Your report didn't go through. Try again.",
};

// Coral, both sages and gold (design.md, Motion).
const confettiColours = ['#E57C5A', '#BCE0D3', '#3E8E76', '#E8B54A'];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// The sign-up email, plain password and proof of the checked email live only here, in memory, until the
// first profile save (ticket 11). They are never written to LocalStorage (architecture.md, N9).
// `resuming` means the proof ran out while the profile was being filled in, so a new code leads back there.
const signUp = { email: '', password: '', verificationToken: '', resuming: false };

const deck = { cards: [], busy: false };

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// ---------- Session ----------

// LocalStorage can throw (private modes, blocked storage), so every access is guarded.
function readSession() {
  try {
    return window.localStorage.getItem(sessionKey);
  } catch (error) {
    console.error('Could not read the saved session:', error);
    return null;
  }
}

function readOwnId() {
  try {
    return window.localStorage.getItem(ownIdKey);
  } catch (error) {
    console.error('Could not read the saved student id:', error);
    return null;
  }
}

function saveSession(sessionToken, studentId) {
  if (!sessionToken) return false;
  try {
    window.localStorage.setItem(sessionKey, sessionToken);
    window.localStorage.setItem(ownIdKey, studentId ?? '');
    return true;
  } catch (error) {
    console.error('Could not save the session:', error);
    return false;
  }
}

function clearSession() {
  try {
    window.localStorage.removeItem(sessionKey);
    window.localStorage.removeItem(ownIdKey);
    window.localStorage.removeItem(oldSessionKey);
  } catch (error) {
    console.error('Could not clear the session:', error);
  }
}

// One place for every API call, so the session header and the "session rejected" rule never drift.
async function api(path, { method = 'GET', body, timeoutMs } = {}) {
  const headers = {};
  const sessionToken = readSession();
  if (sessionToken) headers['X-Session-Token'] = sessionToken;
  if (body) headers['Content-Type'] = 'application/json';

  const controller = new AbortController();
  const timer = timeoutMs ? setTimeout(() => controller.abort(), timeoutMs) : null;
  let response;
  let data;
  try {
    response = await fetch(path, {
      method, headers, body: body ? JSON.stringify(body) : undefined, signal: controller.signal,
    });
    data = await response.json();
  } catch (error) {
    // Our server only ever answers in JSON. Anything else is the hosting service's own page (it is
    // waking up, or could not reach us), so even a "200 OK" here must never count as a success.
    console.error(`No usable answer from ${path} (status ${response?.status ?? 'none'}):`, error);
    return { ok: false, status: response?.status ?? 0, network: true, data: {} };
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 401 && data.error === 'session_rejected') {
    clearSession();
    showView('welcome');
    return { ok: false, status: 401, sessionRejected: true, data };
  }
  return { ok: response.ok, status: response.status, data };
}

// ---------- Views ----------

function showView(name) {
  for (const view of $$('[data-view]')) {
    view.hidden = view.dataset.view !== name;
  }
  window.scrollTo(0, 0);
}

function setBanner(banner, text, action) {
  banner.replaceChildren(document.createTextNode(text));
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'link-button';
    button.textContent = action.label;
    button.addEventListener('click', action.onClick);
    banner.append(button);
  }
  banner.hidden = false;
}

function clearBanner(banner) {
  banner.hidden = true;
  banner.replaceChildren();
}

function setLoading(form, isLoading, loadingLabel) {
  const submit = $('button[type="submit"]', form);
  for (const input of $$('input', form)) input.disabled = isLoading;
  if (isLoading) {
    submit.dataset.label = submit.textContent;
    submit.disabled = true;
    submit.replaceChildren(Object.assign(document.createElement('span'), { className: 'spinner' }), loadingLabel);
  } else if (submit.dataset.label) {
    submit.textContent = submit.dataset.label;
  }
}

function markInvalid(input, invalid) {
  if (invalid) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function wirePasswordEyes() {
  for (const eye of $$('.eye-button')) {
    eye.addEventListener('click', () => {
      const input = $('input', eye.parentElement);
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      eye.setAttribute('aria-pressed', String(!showing));
      eye.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    });
  }
}

function wireNavigation() {
  for (const control of $$('[data-go]')) {
    control.addEventListener('click', () => {
      const target = control.dataset.go;
      if (target === 'code') prepareCodeView();
      showView(target);
    });
  }
}

// ---------- Screen 1: sign-up ----------

function wireSignUp() {
  const form = $('#sign-up-form');
  const email = form.elements.email;
  const password = form.elements.password;
  const submit = $('button[type="submit"]', form);
  const banner = $('.banner', form);
  const passwordError = $('[data-error-for="password"]', form);

  const updateSubmit = () => {
    submit.disabled = !(email.value.trim() && password.value);
  };
  email.addEventListener('input', updateSubmit);
  password.addEventListener('input', updateSubmit);

  const showPasswordError = (text) => {
    passwordError.textContent = text;
    passwordError.hidden = !text;
    markInvalid(password, Boolean(text));
  };

  const send = async () => {
    clearBanner(banner);
    markInvalid(email, false);
    showPasswordError('');

    const typedEmail = email.value.trim().toLowerCase();
    // Repeated here only to show the error sooner; the server makes the real check (R1).
    if (!studentEmailPattern.test(typedEmail)) {
      markInvalid(email, true);
      setBanner(banner, messages.email);
      return;
    }
    if (password.value.length < minPasswordLength) {
      showPasswordError(messages.shortPassword);
      return;
    }

    setLoading(form, true, 'Sending your code…');
    const result = await requestCode(typedEmail, password.value);
    setLoading(form, false);
    updateSubmit();

    if (codeIsOnItsWay(result)) {
      if (typedEmail !== signUp.email) signUp.resuming = false;
      signUp.email = typedEmail;
      signUp.password = password.value;
      openCodeView(result.data.resend_in);
      return;
    }
    if (result.data.error === 'email_failed') {
      setBanner(banner, result.data.message, { label: 'Retry', onClick: send });
      return;
    }
    if (result.network || result.status >= 500) {
      setBanner(banner, messages.network, { label: 'Retry', onClick: send });
      return;
    }
    if (result.data.error === 'email_taken') {
      markInvalid(email, true);
      setBanner(banner, result.data.message, { label: 'Log in', onClick: () => goToLogIn(typedEmail) });
      return;
    }
    if (result.data.field === 'password') {
      showPasswordError(result.data.message);
      return;
    }
    markInvalid(email, true);
    setBanner(banner, result.data.message || messages.email);
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    send();
  });
}

function goToLogIn(email) {
  const form = $('#log-in-form');
  if (email) form.elements.email.value = email;
  form.elements.email.dispatchEvent(new Event('input'));
  showView('log-in');
}

// ---------- Screen 1: code ----------

let resendTimer;

function requestCode(email, password) {
  return api('/api/sign-up/send-code', { method: 'POST', body: { email, password } });
}

// A cooldown answer means a code went out under a minute ago, so the student belongs on the code view too.
function codeIsOnItsWay(result) {
  return result.ok || result.data.error === 'cooldown';
}

function openCodeView(resendIn) {
  prepareCodeView();
  startResendWait(resendIn);
  showView('code');
}

// The server enforces the wait; the countdown only saves the student a refused tap.
function startResendWait(seconds) {
  clearInterval(resendTimer);
  const button = $('[data-resend]');
  // Counted from the clock, because a phone pauses timers while the student is in their mail app.
  const endsAt = Date.now() + seconds * 1000;
  const tick = () => {
    const left = Math.ceil((endsAt - Date.now()) / 1000);
    button.disabled = left > 0;
    button.textContent = left > 0 ? `Resend code in ${left}s` : 'Resend code';
    if (left <= 0) clearInterval(resendTimer);
  };
  resendTimer = setInterval(tick, 1000);
  tick();
}

function prepareCodeView() {
  const form = $('#code-form');
  $('[data-sign-up-email]').textContent = signUp.email;
  form.elements.code.value = '';
  $('.code-boxes', form).classList.remove('is-invalid');
  clearBanner($('.banner', form));
  $('[data-resend-note]', form).hidden = true;
  drawCodeBoxes();
}

function drawCodeBoxes() {
  const form = $('#code-form');
  const input = form.elements.code;
  const boxes = $$('.code-box', form);
  const focused = document.activeElement === input;
  boxes.forEach((box, index) => {
    box.textContent = input.value[index] ?? '';
    box.classList.toggle('is-current', focused && index === Math.min(input.value.length, 5));
  });
  $('button[type="submit"]', form).disabled = input.value.length !== 6;
}

function wireCode() {
  const form = $('#code-form');
  const input = form.elements.code;
  const banner = $('.banner', form);
  const resendLine = $('[data-resend-line]', form);
  const resendButton = $('[data-resend]', form);
  const resendNote = $('[data-resend-note]', form);

  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 6);
    $('.code-boxes', form).classList.remove('is-invalid');
    drawCodeBoxes();
  });
  input.addEventListener('focus', drawCodeBoxes);
  input.addEventListener('blur', drawCodeBoxes);

  resendButton.addEventListener('click', async () => {
    clearBanner(banner);
    resendNote.hidden = true;
    resendButton.disabled = true;
    const result = await requestCode(signUp.email, signUp.password);
    if (codeIsOnItsWay(result)) {
      startResendWait(result.data.resend_in);
      if (!result.ok) return;
      input.value = '';
      $('.code-boxes', form).classList.remove('is-invalid');
      drawCodeBoxes();
      resendNote.hidden = false;
      input.focus();
      return;
    }
    resendButton.disabled = false;
    setBanner(banner, result.data.message || messages.network);
  });

  const send = async () => {
    clearBanner(banner);
    resendNote.hidden = true;
    resendLine.hidden = true;
    setLoading(form, true, 'Verifying…');
    const result = await api('/api/sign-up/verify-code', { method: 'POST', body: { email: signUp.email, code: input.value } });
    setLoading(form, false);
    resendLine.hidden = false;

    if (result.ok) {
      signUp.verificationToken = result.data.verificationToken;
      if (signUp.resuming) {
        signUp.resuming = false;
        // The filled-in profile is still in memory, so the save the student asked for carries on.
        showView('shell');
        saveProfile();
        return;
      }
      showView('verified');
      return;
    }
    if (result.network || result.status >= 500) {
      setBanner(banner, messages.network, { label: 'Retry', onClick: send });
      drawCodeBoxes();
      return;
    }
    setBanner(banner, result.data.message || 'That code is not correct. Try again.');
    input.value = '';
    $('.code-boxes', form).classList.add('is-invalid');
    drawCodeBoxes();
    input.focus();
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (input.value.length === 6) send();
  });
}

// ---------- Screen 1: log-in ----------

function wireLogIn() {
  const form = $('#log-in-form');
  const email = form.elements.email;
  const password = form.elements.password;
  const submit = $('button[type="submit"]', form);
  const banner = $('.banner', form);

  const updateSubmit = () => {
    submit.disabled = !(email.value.trim() && password.value);
  };
  email.addEventListener('input', updateSubmit);
  password.addEventListener('input', updateSubmit);

  const send = async () => {
    clearBanner(banner);
    markInvalid(email, false);

    const typedEmail = email.value.trim();
    if (!studentEmailPattern.test(typedEmail)) {
      markInvalid(email, true);
      setBanner(banner, messages.email);
      return;
    }

    setLoading(form, true, 'Logging in…');
    const result = await api('/api/log-in', { method: 'POST', body: { email: typedEmail, password: password.value } });
    setLoading(form, false);

    if (result.ok && saveSession(result.data.sessionToken, result.data.studentId)) {
      password.value = '';
      updateSubmit();
      openShell('deck');
      return;
    }
    updateSubmit();
    if (result.ok || result.network || result.status >= 500) {
      setBanner(banner, messages.network, { label: 'Retry', onClick: send });
      return;
    }
    if (result.data.error === 'invalid_email') {
      markInvalid(email, true);
      setBanner(banner, result.data.message);
      return;
    }
    // Same message for an unknown email and a wrong password (R12); the email stays, the password clears.
    setBanner(banner, result.data.message || 'Incorrect email or password.');
    password.value = '';
    updateSubmit();
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    send();
  });
}

// ---------- Shell and tab bar ----------

function openShell(tab) {
  showView('shell');
  $('[data-view="shell"]').classList.remove('is-setup');
  selectTab(tab);
}

function selectTab(tab) {
  for (const button of $$('[data-tab]')) {
    if (button.dataset.tab === tab) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  for (const panel of $$('[data-tab-panel]')) {
    panel.hidden = panel.dataset.tabPanel !== tab;
  }
  const titles = { deck: 'Campus Buddy', buddies: 'Your buddies', me: '' };
  $('[data-shell-title]').textContent = titles[tab];
  $('[data-shell-count]').hidden = true;
  // Screen 2 draws its own header with the Save button.
  $('.app-header').hidden = tab === 'me';
  // The deck is fetched fresh on every visit, so a saved gender preference (R15) changes the pool at once.
  if (tab === 'deck') loadDeck();
  if (tab === 'buddies') loadBuddies();
  if (tab === 'me') openProfile();
}

function wireTabs() {
  for (const button of $$('[data-tab]')) {
    button.addEventListener('click', () => selectTab(button.dataset.tab));
  }
}

function setBuddyCount(count) {
  if (typeof count !== 'number') return;
  const badge = $('[data-buddy-badge]');
  badge.textContent = String(count);
  badge.setAttribute('aria-label', `${count} buddies`);
}

// ---------- Screen 3: deck ----------

function stage() {
  return $('[data-deck-stage]');
}

function setControls(visible, enabled = visible) {
  $('[data-swipe-controls]').hidden = !visible;
  for (const button of $$('[data-swipe]')) button.disabled = !enabled;
}

function cardSkeleton(label = 'Loading') {
  const card = document.createElement('div');
  card.className = 'card card-skeleton';
  card.setAttribute('aria-label', label);
  card.setAttribute('aria-busy', 'true');
  card.innerHTML = `
    <div class="card-photo"></div>
    <div class="card-body">
      <div class="skeleton-bar" style="width: 70%; height: 26px"></div>
      <div class="skeleton-bar" style="width: 45%"></div>
      <div class="skeleton-bar" style="width: 60%"></div>
    </div>`;
  return card;
}

function showSkeleton() {
  stage().replaceChildren(cardSkeleton('Loading your deck'));
  setControls(true, false);
}

// The owner's sticker: drop a file at public/empty-deck.png and it shows here with no code change.
// Until it exists, or if it fails to load, the plain circle stays. Decorative, so screen readers skip it.
function emptyDeckDoodle() {
  const box = make('div', 'doodle-space');
  const image = make('img');
  image.alt = '';
  image.draggable = false;
  image.addEventListener('load', () => box.classList.add('has-art'));
  image.addEventListener('error', () => image.remove());
  image.src = '/empty-deck.png';
  box.append(image);
  return box;
}

function showDeckMessage(text, action) {
  const box = document.createElement('div');
  box.className = 'deck-message';
  if (!action) box.append(emptyDeckDoodle());
  box.append(Object.assign(document.createElement('p'), { textContent: text }));
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button button-primary button-small';
    button.textContent = action.label;
    button.addEventListener('click', action.onClick);
    box.append(button);
  }
  stage().replaceChildren(box);
  setControls(false);
}

async function loadDeck() {
  clearBanner($('[data-swipe-banner]'));
  showSkeleton();
  const result = await api('/api/deck');
  if (result.sessionRejected) return;

  if (!result.ok) {
    showDeckMessage(messages.deckFailed, { label: 'Retry', onClick: loadDeck });
    return;
  }

  setBuddyCount(result.data.buddy_count);
  if (result.data.status === 'cap_reached') {
    showDeckMessage(messages.capReached);
    return;
  }
  if (result.data.status === 'deck_exhausted' || !result.data.cards?.length) {
    showDeckMessage(messages.exhausted);
    return;
  }
  deck.cards = result.data.cards;
  showTopCard();
}

function overlapLabel(card) {
  if (card.zero_overlap) return '0 matching windows — schedules conflict';
  return `${card.overlap_score} matching ${card.overlap_score === 1 ? 'window' : 'windows'}`;
}

// The stored value stays `Both`; only cards word it out (decisions.md, 2026-12-12).
function buddyPreferenceLabel(value) {
  return value === 'Both' ? 'Study & Hangout' : value;
}

// The Screen 2 Preview has no stored photos yet, so it hands the card its own sources (ticket 11).
function photoUrl(card, slot) {
  if (card.photo_sources) return card.photo_sources[slot] || '';
  return `/api/students/${encodeURIComponent(card.id)}/photos/${slot}`;
}

// ---------- The card (tickets 06 and 10) ----------
// One component for the deck, Screen 4 "See their card" and, from ticket 11, the Screen 2 Preview.

const scheduleDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
const scheduleBlocks = ['8:30', '10:00', '11:30', '1:00', '2:30'];
const scheduleDayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];

function overlapText(card) {
  // Overlap depends on who is looking, so the student's own card cannot show a number (design.md, Screen 2 Preview).
  if (card.own_card) return 'Matching windows show here';
  return overlapLabel(card);
}

function cardMainPhoto(card) {
  const photo = make('div', 'card-photo');
  const image = make('img');
  image.alt = `Photo of ${card.first_name}`;
  image.draggable = false;
  // A broken main photo must not break the card: show the first-name initial instead.
  const showFallback = () => {
    const fallback = make('div', 'card-photo-fallback', card.first_name.charAt(0).toUpperCase());
    fallback.setAttribute('role', 'img');
    fallback.setAttribute('aria-label', `No photo for ${card.first_name}`);
    image.replaceWith(fallback);
  };
  image.addEventListener('error', showFallback);
  const source = photoUrl(card, 'main');
  photo.append(image);
  if (source) image.src = source;
  else showFallback();
  // R10: the server says yes or no for the Asia/Amman day; the date itself never reaches the browser (N5).
  if (card.birthday_today) photo.append(make('span', 'bday-tag', '🍰 B-DAY TODAY!!'));
  return photo;
}

function cardTop(card) {
  const top = make('div', 'card-top');
  const name = make('h2', 'card-name', `${card.first_name} ${card.last_name}`);
  const pills = make('div', 'pill-row');
  const zeroOverlap = card.zero_overlap && !card.own_card;
  const overlap = make('span', zeroOverlap ? 'pill pill-notice' : 'pill pill-overlap');
  if (!zeroOverlap) overlap.append(icon('icon-clock', 'pill-icon'));
  overlap.append(document.createTextNode(overlapText(card)));
  pills.append(overlap);
  // Only the Preview of a half-filled form can lack it; every saved card has one (R5).
  if (card.buddy_preference) pills.append(make('span', 'pill pill-soft', buddyPreferenceLabel(card.buddy_preference)));
  top.append(name, pills, make('p', 'card-meta', `${card.major} · ${card.academic_year}`));
  return top;
}

// An empty place keeps the zig-zag balanced, so a profile with 1 photo and 1 prompt still has three rows (R14).
function placeholderTile(shape) {
  const tile = make('div', `zig-tile zig-placeholder zig-${shape}`);
  tile.setAttribute('aria-hidden', 'true');
  return tile;
}

function extraPhotoTile(card, slot, shape) {
  // photo_count includes the main photo, so extra photo n exists when n < photo_count.
  if (slot >= (card.photo_count ?? 1) || !photoUrl(card, slot)) return placeholderTile(shape);
  const tile = make('div', `zig-tile zig-photo zig-${shape}`);
  const image = make('img');
  image.alt = `${card.first_name}, photo ${slot + 1}`;
  image.draggable = false;
  image.loading = 'lazy';
  image.addEventListener('error', () => {
    tile.classList.add('zig-placeholder', 'is-broken');
    tile.replaceChildren(icon('icon-broken-image', 'broken-icon'));
    tile.setAttribute('role', 'img');
    tile.setAttribute('aria-label', `Photo ${slot + 1} could not load`);
  });
  image.src = photoUrl(card, slot);
  tile.append(image);
  return tile;
}

function promptTile(prompt) {
  if (!prompt?.answer) return placeholderTile('prompt');
  const tile = make('div', 'zig-tile zig-prompt');
  tile.append(make('p', 'prompt-question', prompt.question), make('p', 'prompt-answer', prompt.answer));
  return tile;
}

function cardZigZag(card) {
  const prompts = Array.isArray(card.prompts) ? card.prompts : [];
  const section = make('div', 'zigzag');
  const rows = [
    [extraPhotoTile(card, 1, 'square'), promptTile(prompts[0])],
    [promptTile(prompts[1]), extraPhotoTile(card, 2, 'circle')],
    [extraPhotoTile(card, 3, 'square'), promptTile(prompts[2])],
  ];
  for (const tiles of rows) {
    const row = make('div', 'zig-row');
    row.append(...tiles);
    section.append(row);
  }
  return section;
}

function cardInto(card) {
  const tags = Array.isArray(card.interest_tags) ? card.interest_tags : [];
  if (!tags.length && !card.mbti && !card.favourite_spot) return null;
  const section = make('section', 'card-section');
  section.append(make('h3', 'card-section-title', 'Into'));
  const pills = make('div', 'pill-row');
  for (const tag of tags) pills.append(make('span', 'pill pill-interest', tag));
  if (card.mbti) pills.append(make('span', 'pill pill-outline', card.mbti));
  if (card.favourite_spot) {
    // A pin, as in the Figma Preview; the words stay for screen readers.
    const spot = make('span', 'pill pill-spot');
    spot.append(icon('icon-pin', 'pill-icon'), make('span', 'visually-hidden', 'Favourite ASU spot: '), document.createTextNode(card.favourite_spot));
    pills.append(spot);
  }
  section.append(pills);
  return section;
}

// Read-only. A ✓ appears only where the server's shared_blocks says so; the browser compares nothing (R14).
function cardFreeBlocks(card) {
  const blocks = Array.isArray(card.schedule_blocks) ? card.schedule_blocks : [];
  const shared = Array.isArray(card.shared_blocks) ? card.shared_blocks : [];
  const section = make('section', 'card-section');
  const title = `When ${card.first_name} is free to meet`;
  section.append(make('h3', 'card-section-title', title));

  const table = make('table', 'free-grid');
  table.append(make('caption', 'visually-hidden', `${title}, Sunday to Thursday`));
  const head = make('thead');
  const headRow = make('tr');
  headRow.append(make('td', 'free-corner'));
  scheduleDays.forEach((day, index) => {
    const th = make('th', '', day);
    th.scope = 'col';
    th.setAttribute('abbr', scheduleDayNames[index]);
    headRow.append(th);
  });
  head.append(headRow);

  const body = make('tbody');
  scheduleBlocks.forEach((time, block) => {
    const row = make('tr');
    const th = make('th', 'free-time', time);
    th.scope = 'row';
    row.append(th);
    scheduleDays.forEach((day, dayIndex) => {
      // data-model.md fixes the order: index = day × 5 + block, Sunday first.
      const cell = dayIndex * 5 + block;
      const td = make('td');
      if (blocks[cell] && shared[cell]) {
        td.className = 'is-free is-shared';
        td.append(icon('icon-tick', 'free-tick'), make('span', 'visually-hidden', "Free, and you're free too"));
      } else if (blocks[cell]) {
        td.className = 'is-free';
        td.append(make('span', 'visually-hidden', 'Free'));
      } else {
        td.append(make('span', 'visually-hidden', 'Busy'));
      }
      row.append(td);
    });
    body.append(row);
  });
  table.append(head, body);

  const legend = make('div', 'free-legend');
  legend.setAttribute('aria-hidden', 'true');
  const free = make('span', 'legend-item');
  free.append(make('span', 'legend-swatch'), document.createTextNode('Free'));
  legend.append(free);
  if (!card.own_card) {
    const both = make('span', 'legend-item');
    const swatch = make('span', 'legend-swatch');
    swatch.append(icon('icon-tick', 'free-tick'));
    both.append(swatch, document.createTextNode("You're free too"));
    legend.append(both);
  }
  section.append(table, legend);
  return section;
}

// `swipeable` is false where the same card is only for reading (Screen 4 "See their card", Screen 2 Preview).
// `inline` lets the Screen 2 Preview scroll with its page instead of inside itself.
function createCard(card, { swipeable = true, inline = false } = {}) {
  const element = make('article', inline ? 'card card-inline' : 'card');
  element.setAttribute('aria-label', `${card.first_name} ${card.last_name}`);

  // Sits at the top of the scroll area with no height of its own, and fades in once the name scrolls away.
  const strip = make('div', 'card-strip');
  strip.setAttribute('aria-hidden', 'true');
  const stripInner = make('div', 'card-strip-inner');
  const thumb = make('span', 'card-strip-thumb');
  const thumbImage = make('img');
  thumbImage.alt = '';
  thumbImage.draggable = false;
  thumbImage.addEventListener('error', () => {
    thumb.replaceChildren(document.createTextNode(card.first_name.charAt(0).toUpperCase()));
  });
  thumbImage.src = photoUrl(card, 'main');
  thumb.append(thumbImage);
  const stripText = make('span', 'card-strip-text');
  stripText.append(
    make('span', 'card-strip-name', `${card.first_name} ${card.last_name}`),
    make('span', 'card-strip-meta', `· ${card.major} · ${card.academic_year}`),
  );
  stripInner.append(thumb, stripText);
  strip.append(stripInner);

  const top = cardTop(card);
  const body = make('div', 'card-body');
  body.append(top, cardZigZag(card));
  const into = cardInto(card);
  if (into) body.append(into);
  body.append(cardFreeBlocks(card));

  element.append(strip, cardMainPhoto(card), body);

  // The strip repeats the name, major and year, so it appears only once all three have scrolled away.
  element.addEventListener('scroll', () => {
    const passed = element.scrollTop > top.offsetTop + top.offsetHeight - 56;
    element.classList.toggle('is-scrolled', passed);
  }, { passive: true });

  if (swipeable) wireDrag(element);
  return element;
}

async function showTopCard() {
  clearBanner($('[data-swipe-banner]'));
  if (deck.cards.length === 0) {
    // The server decides what comes next: more cards, the cap or an empty deck.
    await loadDeck();
    return;
  }
  const element = createCard(deck.cards[0]);
  stage().replaceChildren(element);
  element.scrollTop = 0;
  setControls(true);
}

// ---------- Screen 3: swiping (ticket 07) ----------

function moveCard(element, offsetX) {
  element.style.transform = `translateX(${offsetX}px) rotate(${offsetX / 22}deg)`;
}

function animateOff(element, direction) {
  if (reducedMotion.matches) {
    element.style.visibility = 'hidden';
    return;
  }
  element.classList.remove('is-returning');
  element.classList.add('is-leaving');
  element.style.opacity = '0';
  moveCard(element, direction === 'like' ? window.innerWidth : -window.innerWidth);
}

function slideBack(element) {
  element.classList.remove('is-leaving');
  element.style.visibility = '';
  element.style.opacity = '';
  if (!reducedMotion.matches) element.classList.add('is-returning');
  element.style.transform = '';
}

async function swipe(direction) {
  const card = deck.cards[0];
  const element = $('.card:not(.card-skeleton)', stage());
  if (deck.busy || !card || !element) return;

  deck.busy = true;
  clearBanner($('[data-swipe-banner]'));
  setControls(true, false);
  animateOff(element, direction);

  const result = await api('/api/swipes', { method: 'POST', body: { targetId: card.id, direction } });
  deck.busy = false;
  if (result.sessionRejected) return;

  setBuddyCount(result.data.buddy_count);

  if (result.ok) {
    deck.cards.shift();
    await showTopCard();
    // The server alone decides a match (architecture.md); the next card is already behind the modal.
    if (result.data.matched) {
      openMatch({ id: card.id, firstName: card.first_name, from: 'deck', isNew: true });
    }
    return;
  }
  // A duplicate (N7), or a card the server will not accept, is skipped silently (design.md, Screen 3).
  if (result.data.error === 'duplicate_swipe' || result.data.error === 'not_found') {
    deck.cards.shift();
    await showTopCard();
    return;
  }
  if (result.data.error === 'cap_reached') {
    deck.cards = [];
    showDeckMessage(messages.capReached);
    return;
  }
  slideBack(element);
  setControls(true);
  setBanner($('[data-swipe-banner]'), messages.swipeFailed);
}

// Horizontal drags swipe; vertical movement is left to the card's own scrolling.
function wireDrag(element) {
  let startX = 0;
  let startY = 0;
  let offsetX = 0;
  let dragging = false;
  let decided = false;

  element.addEventListener('pointerdown', (event) => {
    if (deck.busy || event.button !== 0) return;
    startX = event.clientX;
    startY = event.clientY;
    offsetX = 0;
    dragging = true;
    decided = false;
    element.classList.remove('is-returning');
  });

  element.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (!decided) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      decided = true;
      if (Math.abs(dy) > Math.abs(dx)) {
        dragging = false;
        return;
      }
      element.setPointerCapture(event.pointerId);
    }
    offsetX = dx;
    moveCard(element, offsetX);
  });

  const finish = () => {
    if (!dragging) return;
    dragging = false;
    if (Math.abs(offsetX) >= swipeThreshold) {
      swipe(offsetX > 0 ? 'like' : 'pass');
    } else if (offsetX !== 0) {
      slideBack(element);
    }
  };
  element.addEventListener('pointerup', finish);
  element.addEventListener('pointercancel', finish);
}

function wireSwipeButtons() {
  for (const button of $$('[data-swipe]')) {
    button.addEventListener('click', () => swipe(button.dataset.swipe));
  }
}

// ---------- Screen 4: Match Revealed (ticket 08) ----------

const match = { id: '', firstName: '', from: 'deck', returnFocus: null, request: 0 };

function modal() {
  return $('[data-match-modal]');
}

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(symbolId, className = 'icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${symbolId}`);
  svg.append(use);
  return svg;
}

// Students may type "@handle" or "handle"; links and labels need it one way only.
function cleanHandle(handle) {
  return String(handle).trim().replace(/^@+/, '');
}

// navigator.clipboard only exists on https or localhost, so a phone testing over the LAN needs the old way.
async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      console.error('Clipboard write failed, trying the fallback:', error);
    }
  }
  const field = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch (error) {
    console.error('Copy fallback failed:', error);
  }
  field.remove();
  return copied;
}

function wireCopyButton(button, text, labels) {
  button.addEventListener('click', async (event) => {
    event.stopPropagation();
    const copied = await copyText(text);
    labels.show(copied ? 'Copied' : 'Copy failed');
    window.setTimeout(labels.reset, 1800);
  });
}

// Plays only for a new match: never on reopening from Buddies and never with reduced motion (design.md, Motion).
function celebrate() {
  if (reducedMotion.matches) return;
  if (typeof window.confetti !== 'function') {
    console.error('canvas-confetti did not load from /vendor; the match opens without the burst.');
    return;
  }
  window.confetti({
    particleCount: 110,
    spread: 80,
    startVelocity: 40,
    ticks: 90, // about 1.5 s at 60 frames a second
    origin: { y: 0.32 },
    colors: confettiColours,
    zIndex: 1000,
    disableForReducedMotion: true,
  });
}

function avatar(studentId, label, initial, className) {
  const wrap = make('figure', `hero-person ${className}`);
  const circle = make('div', 'hero-photo');
  if (studentId) {
    const image = make('img');
    image.alt = '';
    image.draggable = false;
    image.addEventListener('error', () => {
      circle.replaceChildren(make('span', 'hero-initial', initial || ''));
    });
    image.src = `/api/students/${encodeURIComponent(studentId)}/photos/main`;
    circle.append(image);
  } else {
    circle.classList.add('is-placeholder');
  }
  wrap.append(circle, make('figcaption', 'hero-label', label));
  return wrap;
}

function hero(details) {
  const box = make('div', 'match-hero');
  const viewerInitial = details?.viewer_first_name?.charAt(0).toUpperCase();
  const buddyInitial = match.firstName.charAt(0).toUpperCase();
  box.append(
    avatar(readOwnId(), 'You', viewerInitial, 'hero-you'),
    icon('high-five', 'high-five'),
    avatar(details ? match.id : null, match.firstName, buddyInitial, 'hero-buddy'),
  );
  return box;
}

function socialRow({ brand, name, handle, href }) {
  const row = make(href ? 'a' : 'div', 'social-row');
  if (href) {
    row.href = href;
    row.target = '_blank';
    row.rel = 'noopener noreferrer';
    row.setAttribute('aria-label', `Open ${name} profile ${handle}`);
  }
  const badge = make('span', 'social-badge');
  badge.append(icon(brand, 'social-icon'));
  row.append(badge, make('span', 'social-name', name), make('span', 'social-handle', handle));
  if (href) {
    row.append(icon('icon-external', 'social-open'));
    return row;
  }
  // Discord has no public profile link from a username, so the row copies it instead (design.md, Screen 4).
  const button = make('button', 'copy-button');
  button.type = 'button';
  button.setAttribute('aria-label', `Copy Discord username ${handle}`);
  const label = make('span', '', 'Copy');
  button.append(icon('icon-copy', 'copy-icon'), label);
  wireCopyButton(button, handle, {
    show: (text) => { label.textContent = text; },
    reset: () => { label.textContent = 'Copy'; },
  });
  row.append(button);
  return row;
}

function socialRows(buddy) {
  const rows = [];
  if (buddy.instagram_handle) {
    const handle = cleanHandle(buddy.instagram_handle);
    rows.push(socialRow({ brand: 'brand-instagram', name: 'Instagram', handle: `@${handle}`, href: `https://instagram.com/${encodeURIComponent(handle)}` }));
  }
  if (buddy.discord_handle) {
    rows.push(socialRow({ brand: 'brand-discord', name: 'Discord', handle: String(buddy.discord_handle).trim() }));
  }
  if (buddy.x_handle) {
    const handle = cleanHandle(buddy.x_handle);
    rows.push(socialRow({ brand: 'brand-x', name: 'X', handle: `@${handle}`, href: `https://x.com/${encodeURIComponent(handle)}` }));
  }
  return rows;
}

function whatsappLink(number) {
  return `https://wa.me/${encodeURIComponent(number)}`;
}

function whatsappButton(number) {
  const label = [icon('brand-whatsapp', 'button-icon'), make('span', '', 'Open WhatsApp')];
  if (!number) {
    const button = make('button', 'button button-whatsapp');
    button.type = 'button';
    button.disabled = true;
    button.append(...label);
    return button;
  }
  const link = make('a', 'button button-whatsapp');
  link.href = whatsappLink(number);
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.append(...label);
  return link;
}

function sheetActions(sheet, whatsappNumber) {
  const seeCard = make('button', 'button button-outline button-see-card');
  seeCard.type = 'button';
  seeCard.append(icon('icon-card', 'button-icon'), make('span', '', 'See their card'));
  seeCard.addEventListener('click', renderMatchCard);
  const leave = make('button', 'link-button match-leave', match.from === 'deck' ? 'Continue matching' : 'Back to Buddies');
  leave.type = 'button';
  leave.addEventListener('click', closeMatch);
  const actions = make('div', 'match-actions');
  actions.append(whatsappButton(whatsappNumber), seeCard, leave);
  sheet.append(actions);
}

function sheetLoading() {
  const sheet = make('div', 'match-sheet');
  sheet.setAttribute('aria-busy', 'true');
  const list = make('div', 'social-list');
  list.append(make('div', 'social-row is-placeholder'), make('div', 'social-row is-placeholder'));
  sheet.append(make('div', 'skeleton-bar skeleton-name'), make('div', 'skeleton-bar skeleton-meta'), list);
  sheetActions(sheet, null);
  return sheet;
}

function sheetFull(buddy) {
  const sheet = make('div', 'match-sheet');
  sheet.append(
    make('h3', 'match-name', `${buddy.first_name} ${buddy.last_name}`),
    make('p', 'match-meta', `${buddy.major} · ${buddy.academic_year}`),
  );
  const rows = socialRows(buddy);
  if (rows.length) {
    const list = make('div', 'social-list');
    list.append(...rows);
    sheet.append(list);
  } else {
    sheet.append(make('p', 'note-cream', messages.noSocials));
  }
  sheetActions(sheet, buddy.whatsapp_number);
  const report = make('button', 'link-button match-report', 'Report / Unmatch');
  report.type = 'button';
  report.addEventListener('click', renderReportForm);
  sheet.append(report);
  return sheet;
}

function sheetError() {
  const sheet = make('div', 'match-sheet match-error');
  sheet.setAttribute('role', 'alert');
  const goToBuddies = make('button', 'button button-primary', 'Go to Buddies');
  goToBuddies.type = 'button';
  goToBuddies.addEventListener('click', () => {
    closeMatch();
    selectTab('buddies');
  });
  const close = make('button', 'button button-outline', 'Close');
  close.type = 'button';
  close.addEventListener('click', closeMatch);
  sheet.append(make('p', 'match-error-text', messages.matchDetailsFailed), goToBuddies, close);
  return sheet;
}

function closeButton() {
  const button = make('button', 'modal-close');
  button.type = 'button';
  button.setAttribute('aria-label', match.from === 'deck' ? 'Close and continue matching' : 'Close and go back to Buddies');
  button.append(icon('icon-close'));
  button.addEventListener('click', closeMatch);
  return button;
}

function renderMatchMain(state, details) {
  const page = make('div', 'modal-page');
  page.append(closeButton());

  const fromDeck = match.from === 'deck';
  const heading = make('h2', 'match-heading', fromDeck ? 'Buddy found!' : `You & ${match.firstName}`);
  heading.id = 'match-heading';
  const header = make('div', 'match-header');
  header.append(heading);
  if (fromDeck) header.append(make('p', 'match-sub', 'You both said yes. Say hi!'));
  page.append(header);

  page.append(hero(state === 'full' ? details : null));

  if (state === 'error') page.append(sheetError());
  else page.append(state === 'full' ? sheetFull(details.buddy) : sheetLoading());

  modal().replaceChildren(page);
  page.scrollTop = 0;
  // Redrawing removes the focused button; without this, focus drops to the page behind and Escape stops working.
  if (!modal().contains(document.activeElement)) $('.modal-close', page).focus({ preventScroll: true });
}

async function loadMatchDetails() {
  const request = ++match.request;
  renderMatchMain('loading');
  const result = await api(`/api/matches/${encodeURIComponent(match.id)}`);
  // A closed or replaced modal must not be redrawn by an answer that arrives late.
  if (request !== match.request || modal().hidden || result.sessionRejected) return;
  match.details = result.ok ? result.data : null;
  renderMatchMain(result.ok ? 'full' : 'error', result.data);
}

function modalBackButton() {
  const back = make('button', 'button button-outline button-small modal-back');
  back.type = 'button';
  back.append(icon('icon-back', 'button-icon'), make('span', '', 'Back'));
  back.addEventListener('click', () => {
    match.request += 1;
    if (match.details) renderMatchMain('full', match.details);
    else loadMatchDetails();
  });
  return back;
}

async function renderMatchCard() {
  const request = ++match.request;
  const page = make('div', 'modal-page modal-card-page');
  const back = modalBackButton();
  const holder = make('div', 'modal-card-holder');
  holder.append(cardSkeleton());
  page.append(back, holder);
  modal().replaceChildren(page);
  back.focus();

  const result = await api(`/api/students/${encodeURIComponent(match.id)}/card`);
  if (request !== match.request || modal().hidden || result.sessionRejected) return;
  if (result.ok) {
    holder.replaceChildren(createCard(result.data.card, { swipeable: false }));
    return;
  }
  const failed = make('div', 'deck-message');
  failed.setAttribute('role', 'alert');
  const retry = make('button', 'button button-primary button-small', 'Retry');
  retry.type = 'button';
  retry.addEventListener('click', renderMatchCard);
  failed.append(make('p', '', messages.matchDetailsFailed), retry);
  holder.replaceChildren(failed);
}

// ---------- Report / Unmatch (Batch 3) ----------
// A page inside the match modal, like "See their card": the bottom sheets open behind this modal.

const maxReasonLength = 500;

function renderReportForm() {
  const request = ++match.request;
  const { id, firstName, from } = match;
  const page = make('div', 'modal-page');
  const back = modalBackButton();

  const form = make('form', 'match-sheet report-sheet');
  form.noValidate = true;
  const heading = make('h2', 'report-heading', `Report / Unmatch ${firstName}?`);
  heading.id = 'match-heading';
  const intro = make('p', 'report-text',
    `Your match ends right away. ${firstName} leaves your buddies and your deck, and you leave theirs. This can't be undone.`);

  const field = make('div', 'field');
  const label = make('label', 'field-label', 'What happened? (optional)');
  label.htmlFor = 'report-reason';
  const reason = make('textarea', 'input prompt-answer-input');
  reason.id = 'report-reason';
  reason.rows = 4;
  reason.maxLength = maxReasonLength;
  reason.setAttribute('aria-describedby', 'report-hint');
  const hint = make('p', 'field-hint', `Only the Campus Buddy team sees this. ${firstName} won't be told.`);
  hint.id = 'report-hint';
  field.append(label, reason, hint);

  const banner = make('div', 'banner');
  banner.setAttribute('role', 'alert');
  banner.hidden = true;
  const submit = make('button', 'button button-danger', 'Report and unmatch');
  submit.type = 'submit';

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    clearBanner(banner);
    submit.disabled = true;
    submit.textContent = 'Sending…';

    const result = await api(`/api/buddies/${encodeURIComponent(id)}/report`, { method: 'POST', body: { reason: reason.value } });
    if (result.sessionRejected) return;
    const ended = result.ok || result.data.error === 'not_found';
    // Runs even if the student closed the modal while waiting, so the list never keeps an ended match.
    if (ended) {
      setBuddyCount(result.data.buddy_count);
      if (from === 'buddies') loadBuddies();
    }
    if (request !== match.request || modal().hidden) return;

    if (ended) {
      renderReportDone(result.ok
        ? `${firstName} is out of your buddies and your deck. If they saved your number, you can block them on WhatsApp too.`
        : 'This match had already ended, so your report may not have been saved.');
      return;
    }
    submit.disabled = false;
    submit.textContent = 'Report and unmatch';
    setBanner(banner, result.network ? messages.network : result.data.message || messages.reportFailed);
  });

  form.append(heading, intro, field, banner, submit);
  page.append(back, form);
  modal().replaceChildren(page);
  back.focus();
}

function renderReportDone(text) {
  match.details = null;
  // The row that opened this modal is gone, so focus returns to the tab the student is on.
  match.returnFocus = $('[data-tab][aria-current="page"]');
  const page = make('div', 'modal-page');
  const box = make('div', 'match-sheet report-sheet');
  const heading = make('h2', 'report-heading', "You're no longer buddies");
  heading.id = 'match-heading';
  const done = make('button', 'button button-primary', 'Done');
  done.type = 'button';
  done.addEventListener('click', closeMatch);
  box.append(heading, make('p', 'report-text', text), done);
  page.append(box);
  modal().replaceChildren(page);
  done.focus();
}

function openMatch({ id, firstName, from, isNew }) {
  Object.assign(match, { id, firstName, from, details: null, returnFocus: document.activeElement });
  modal().hidden = false;
  document.body.classList.add('has-modal');
  loadMatchDetails();
  if (isNew) celebrate();
}

function closeMatch() {
  if (modal().hidden) return;
  match.request += 1;
  modal().hidden = true;
  modal().replaceChildren();
  document.body.classList.remove('has-modal');
  if (match.returnFocus?.isConnected) match.returnFocus.focus();
}

// Escape closes, and Tab stays inside the modal while it is open.
function wireMatchModal() {
  document.addEventListener('keydown', (event) => {
    if (modal().hidden) return;
    if (event.key === 'Escape') {
      closeMatch();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = $$('button:not(:disabled), a[href], textarea', modal());
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

// ---------- Screen 5: History Buddies (ticket 09) ----------

function buddiesContent() {
  return $('[data-buddies-content]');
}

function buddiesPlaceholder() {
  const list = make('ul', 'buddy-list');
  list.setAttribute('aria-label', 'Loading your buddies');
  list.setAttribute('aria-busy', 'true');
  for (let index = 0; index < 3; index += 1) {
    const row = make('li', 'buddy-row is-placeholder');
    const text = make('div', 'buddy-text');
    text.append(make('div', 'skeleton-bar buddy-bar-name'), make('div', 'skeleton-bar buddy-bar-major'));
    row.append(make('div', 'buddy-photo'), text);
    list.append(row);
  }
  return list;
}

function buddyThumb(buddy) {
  const circle = make('div', 'buddy-photo');
  const image = make('img');
  image.alt = '';
  image.draggable = false;
  image.loading = 'lazy';
  image.addEventListener('error', () => {
    circle.replaceChildren(make('span', 'buddy-initial', buddy.first_name.charAt(0).toUpperCase()));
  });
  image.src = `/api/students/${encodeURIComponent(buddy.id)}/photos/main`;
  circle.append(image);
  return circle;
}

function buddyLink(className, brand, href, label) {
  const link = make('a', `icon-button ${className}`);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', label);
  link.append(icon(brand));
  return link;
}

function buddyActions(buddy) {
  const fullName = `${buddy.first_name} ${buddy.last_name}`;
  const actions = make('div', 'buddy-actions');
  actions.append(buddyLink('icon-button-whatsapp', 'brand-whatsapp', whatsappLink(buddy.whatsapp_number), `Open WhatsApp with ${fullName}`));
  if (buddy.instagram_handle) {
    const handle = cleanHandle(buddy.instagram_handle);
    actions.append(buddyLink('icon-button-outline', 'brand-instagram', `https://instagram.com/${encodeURIComponent(handle)}`, `Open ${fullName}'s Instagram @${handle}`));
  }
  if (buddy.discord_handle) {
    // No public Discord profile link exists for a username, so this button copies it, as on Screen 4.
    const handle = String(buddy.discord_handle).trim();
    const button = make('button', 'icon-button icon-button-outline');
    button.type = 'button';
    button.setAttribute('aria-label', `Copy ${fullName}'s Discord username ${handle}`);
    button.append(icon('brand-discord'));
    wireCopyButton(button, handle, {
      show: (text) => {
        button.classList.add('is-copied');
        button.replaceChildren(icon('icon-tick'));
        $('[data-buddies-live]').textContent = text === 'Copied' ? `${fullName}'s Discord username copied` : 'Copy failed';
      },
      reset: () => {
        button.classList.remove('is-copied');
        button.replaceChildren(icon('brand-discord'));
        $('[data-buddies-live]').textContent = '';
      },
    });
    actions.append(button);
  }
  if (buddy.x_handle) {
    const handle = cleanHandle(buddy.x_handle);
    actions.append(buddyLink('icon-button-outline', 'brand-x', `https://x.com/${encodeURIComponent(handle)}`, `Open ${fullName}'s X profile @${handle}`));
  }
  return actions;
}

function buddyRow(buddy) {
  const row = make('li', 'buddy-row');
  const open = () => openMatch({ id: buddy.id, firstName: buddy.first_name, from: 'buddies', isNew: false });

  // The whole row opens Screen 4 except the icon buttons; the inner button gives keyboards the same path.
  const main = make('button', 'buddy-open');
  main.type = 'button';
  main.setAttribute('aria-label', `Open ${buddy.first_name} ${buddy.last_name}`);
  const text = make('div', 'buddy-text');
  text.append(make('span', 'buddy-name', `${buddy.first_name} ${buddy.last_name}`), make('span', 'buddy-major', buddy.major));
  main.append(buddyThumb(buddy), text);
  main.addEventListener('click', open);
  $('.buddy-name', text).title = `${buddy.first_name} ${buddy.last_name}`;

  row.addEventListener('click', (event) => {
    if (event.target.closest('.buddy-actions, .buddy-open')) return;
    open();
  });
  const actions = buddyActions(buddy);
  // Four round buttons leave too little room for a full name at the Figma sizes, so that row tightens up.
  if (actions.children.length === 4) row.classList.add('buddy-row-compact');
  row.append(main, actions);
  return row;
}

function showBuddiesMessage(text, action, withDoodle) {
  const box = make('div', 'deck-message');
  if (action.retry) box.setAttribute('role', 'alert');
  if (withDoodle) box.append(make('div', 'doodle-space'));
  const button = make('button', 'button button-primary button-small', action.label);
  button.type = 'button';
  button.addEventListener('click', action.onClick);
  box.append(make('p', '', text), button);
  buddiesContent().replaceChildren(box);
}

async function loadBuddies() {
  buddiesContent().replaceChildren(buddiesPlaceholder());
  const result = await api('/api/buddies');
  if (result.sessionRejected) return;
  // The student may have switched tabs while the list was loading.
  if ($('[data-tab-panel="buddies"]').hidden) return;

  if (!result.ok) {
    showBuddiesMessage("Couldn't load your buddies.", { label: 'Retry', onClick: loadBuddies, retry: true }, false);
    return;
  }

  const { buddies = [], buddy_count: count } = result.data;
  setBuddyCount(count);
  const countLabel = $('[data-shell-count]');
  countLabel.textContent = String(buddies.length);
  countLabel.setAttribute('aria-label', `${buddies.length} buddies`);
  countLabel.hidden = false;

  if (buddies.length === 0) {
    showBuddiesMessage(
      "No buddies yet. When someone you liked likes you back, they'll appear here.",
      { label: 'Back to the deck', onClick: () => selectTab('deck') },
      true,
    );
    return;
  }
  const list = make('ul', 'buddy-list');
  list.append(...buddies.map(buddyRow));
  buddiesContent().replaceChildren(list, make('p', 'buddies-caption', 'Newest match first. Tap a buddy to see their match card.'));
}

// ---------- Screen 2: the 'Me' profile (tickets 11 and 12) ----------
// One state object; text inputs update it in place, everything else redraws the open tab.
// The server checks every rule again (R5, N8); the browser only marks problems sooner.

const requiredTotal = 11;
const photoFrames = 4;
const maxPhotoBytes = 100 * 1024;
const photoTargetBytes = 60 * 1024;
const blockRanges = ['8:30–10:00', '10:00–11:30', '11:30–1:00', '1:00–2:30', '2:30–4:00'];
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const daysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const profileMessages = {
  photo: "That file isn't a photo. Pick a JPG, PNG or WebP image.",
  photoUnopened: "Couldn't open that photo. Check your connection and try again.",
  saveFailed: "Couldn't save your profile. Your changes are still here.",
  saveUnreached: "Your connection dropped before we could save. Your changes are still here.",
  loadFailed: "Couldn't load your profile.",
  mainPhoto: 'Add your main photo.',
  secondPhoto: 'Add a second photo. Two photos are required.',
  firstName: 'Add your first name.',
  lastName: 'Add your last name.',
  major: 'Add your major.',
  academicYear: 'Pick your academic year.',
  gender: 'Pick your gender.',
  genderPreference: "Pick who you'd like to meet.",
  buddyPreference: "Pick what you're looking for.",
  whatsapp: 'Enter the 9 digits after +962, e.g. 791234567',
  promptMissing: 'Answer at least one prompt',
  handle: 'Use 2 to 32 letters, numbers, dots or underscores.',
  interestsFull: "That's 8! Remove one to pick another.",
  genderLocked: "Gender can't be changed once your profile is saved.",
};
// Where each field sits on the page, top to bottom, so "scroll to the first problem" picks the right one.
const fieldOrder = [
  'photo_0', 'photo_1', 'photo_2', 'photo_3', 'first_name', 'last_name', 'gender', 'gender_preference',
  'birthday', 'mbti', 'major', 'academic_year', 'favourite_spot', 'buddy_preference', 'schedule_blocks',
  'prompts', 'interest_tags', 'whatsapp_number', 'instagram_handle', 'discord_handle', 'x_handle',
];

function emptyProfileValues() {
  return {
    first_name: '', last_name: '', gender: '', gender_preference: '', birthday: '', mbti: '',
    major: '', academic_year: '', favourite_spot: '', buddy_preference: '',
    schedule_blocks: Array(25).fill(false), prompts: [], interest_tags: [],
    whatsapp_local: '', instagram_handle: '', discord_handle: '', x_handle: '',
  };
}

const profile = {
  mode: 'edit', // 'setup' until the first save creates the account
  tab: 'edit',
  status: 'idle', // 'loading' | 'ready' | 'failed'
  saving: false,
  options: null,
  values: emptyProfileValues(),
  // Each frame: null, or { state: 'preparing' | 'ready', src, data, source, view } where data is a new data
  // URL or a { keep } pointer to a photo the server already has. source and view exist only for a photo
  // picked on this visit: the uncropped picture and how it was framed.
  photos: Array(photoFrames).fill(null),
  savedGender: '',
  errors: {},
  banner: null,
  loadedFor: null,
  pendingFrame: 0,
};

function profileScroll() {
  return $('[data-profile-scroll]');
}

async function loadProfileOptions() {
  if (profile.options) return true;
  const result = await api('/api/profile/options');
  if (!result.ok) return false;
  profile.options = result.data;
  return true;
}

// First-time setup: the account does not exist yet, so there is no tab bar to leave by (design.md, Navigation).
async function startSetup() {
  Object.assign(profile, {
    mode: 'setup', tab: 'edit', status: 'loading', saving: false, values: emptyProfileValues(),
    photos: Array(photoFrames).fill(null), savedGender: '', errors: {}, banner: null, loadedFor: null,
  });
  showView('shell');
  $('[data-view="shell"]').classList.add('is-setup');
  selectTab('me');
}

function openProfile() {
  if (profile.mode === 'setup') {
    if (profile.options) profile.status = 'ready';
    renderProfile();
    if (!profile.options) loadSetupOptions();
    return;
  }
  // Unsaved edits survive a trip to the Deck; a different account always reloads.
  if (profile.status === 'ready' && profile.loadedFor === readSession()) {
    renderProfile();
    return;
  }
  loadOwnProfile();
}

async function loadSetupOptions() {
  profile.status = 'loading';
  renderProfile();
  const loaded = await loadProfileOptions();
  profile.status = loaded ? 'ready' : 'failed';
  renderProfile();
}

async function loadOwnProfile() {
  profile.status = 'loading';
  profile.errors = {};
  profile.banner = null;
  renderProfile();
  const [optionsLoaded, result] = await Promise.all([loadProfileOptions(), api('/api/profile')]);
  if (result.sessionRejected) return;
  if (!optionsLoaded || !result.ok) {
    profile.status = 'failed';
    renderProfile();
    return;
  }
  fillProfile(result.data.profile);
  profile.status = 'ready';
  profile.loadedFor = readSession();
  renderProfile();
}

function fillProfile(stored) {
  const blocks = Array.isArray(stored.schedule_blocks) && stored.schedule_blocks.length === 25
    ? stored.schedule_blocks.map(Boolean) : Array(25).fill(false);
  profile.values = {
    first_name: stored.first_name ?? '',
    last_name: stored.last_name ?? '',
    gender: stored.gender ?? '',
    gender_preference: stored.gender_preference ?? '',
    birthday: stored.birthday ?? '',
    mbti: stored.mbti ?? '',
    major: stored.major ?? '',
    academic_year: stored.academic_year ?? '',
    favourite_spot: stored.favourite_spot ?? '',
    buddy_preference: stored.buddy_preference ?? '',
    schedule_blocks: blocks,
    prompts: Array.isArray(stored.prompts) ? stored.prompts.map((prompt) => ({ ...prompt })) : [],
    interest_tags: Array.isArray(stored.interest_tags) ? [...stored.interest_tags] : [],
    // The form shows a fixed +962 and the student types the rest (R5).
    whatsapp_local: String(stored.whatsapp_number ?? '').replace(/^962/, ''),
    instagram_handle: stored.instagram_handle ?? '',
    discord_handle: stored.discord_handle ?? '',
    x_handle: stored.x_handle ?? '',
  };
  profile.savedGender = stored.gender ?? '';
  // A version on the link, because the photo route lets the browser cache a photo for an hour.
  const version = Date.now();
  const base = `/api/students/${encodeURIComponent(stored.id)}/photos`;
  profile.photos = Array.from({ length: photoFrames }, (_, frame) => {
    if (frame >= (stored.photo_count ?? 1)) return null;
    const slot = frame === 0 ? 'main' : frame;
    return { state: 'ready', src: `${base}/${slot}?v=${version}`, data: { keep: slot } };
  });
}

// ---------- Screen 2: progress and Save ----------

function whatsappComplete() {
  return /^\d{9}$/.test(profile.values.whatsapp_local);
}

function answeredPrompts() {
  return profile.values.prompts.filter((prompt) => prompt.question && prompt.answer.trim());
}

// The 11 required inputs of R5, counted the way the progress card words them.
function requiredDone() {
  const v = profile.values;
  return [
    v.first_name.trim(), v.last_name.trim(), v.major.trim(), v.academic_year, v.gender,
    v.gender_preference, v.buddy_preference, whatsappComplete(),
    profile.photos[0]?.state === 'ready', profile.photos[1]?.state === 'ready', answeredPrompts().length > 0,
  ].filter(Boolean).length;
}

function photosBusy() {
  return profile.photos.some((photo) => photo?.state === 'preparing');
}

// Save waits for both required frames and for any photo still shrinking (ticket 12); every other
// missing item is shown on the form when Save is pressed (ticket 11).
function canSave() {
  return !profile.saving && profile.status === 'ready' && !photosBusy()
    && profile.photos[0]?.state === 'ready' && profile.photos[1]?.state === 'ready';
}

function updateProfileChrome() {
  const save = $('[data-profile-save]');
  if (!profile.saving) {
    save.replaceChildren('Save');
    save.disabled = !canSave();
  }
  const done = requiredDone();
  const progressText = $('[data-progress-text]');
  if (progressText) {
    const percent = Math.round((done / requiredTotal) * 100);
    progressText.textContent = done === requiredTotal ? 'All set! Your card is ready.' : `${done} of ${requiredTotal} required things done`;
    $('[data-progress-percent]').textContent = `${percent}%`;
    const bar = $('[data-progress-bar]');
    bar.style.width = `${percent}%`;
    bar.parentElement.setAttribute('aria-valuenow', String(done));
  }
}

// ---------- Screen 2: drawing ----------

// The Edit form is built once and then kept. Every control adds a function to `form.updates` that brings
// it in line with `profile` and writes only what is different. Rebuilding the form on every tap, even with
// the scroll position put back, made the page creep on iPhones.
const form = { root: null, values: null, mode: '', updates: [] };

function onFormUpdate(update) {
  form.updates.push(update);
  update();
}

// Another account, or the first save (which locks Gender), needs a new form.
function formIsCurrent() {
  return Boolean(form.root?.isConnected) && form.values === profile.values && form.mode === profile.mode;
}

function updateForm() {
  if (!formIsCurrent()) return;
  const scroll = profileScroll();
  const focused = document.activeElement?.closest?.('[data-key]');
  // A banner or an error line can still appear above what the student is looking at, so the first control
  // in view is held in place. At the very top nothing is held, or a new banner would be pushed out of sight.
  const top = scroll.getBoundingClientRect().top;
  const anchor = scroll.scrollTop > 0
    ? $$('[data-key]', scroll).find((control) => control.getBoundingClientRect().top >= top) : null;
  const before = anchor?.getBoundingClientRect().top;

  for (const update of form.updates) update();

  if (anchor?.isConnected) {
    const moved = anchor.getBoundingClientRect().top - before;
    // Only when something did move, so an ordinary tap never touches the scroll position.
    if (Math.abs(moved) >= 1) scroll.scrollTop += moved;
  }
  if (focused && !focused.isConnected) {
    $(`[data-key="${CSS.escape(focused.dataset.key)}"]`, scroll)?.focus({ preventScroll: true });
  }
  updateProfileChrome();
}

function syncText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function syncAttribute(element, name, value) {
  if (value === null) element.removeAttribute(name);
  else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

function renderProfile() {
  const panel = $('[data-tab-panel="me"]');
  $('[data-profile-title]').textContent = profile.mode === 'setup' ? 'Set up your profile' : 'My profile';
  // No account exists before the first save, so there is nothing to log out of or delete yet.
  $('[data-account-menu]').hidden = profile.mode === 'setup';
  for (const tab of $$('[data-profile-tab]', panel)) {
    const active = tab.dataset.profileTab === profile.tab;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  const scroll = profileScroll();
  scroll.setAttribute('aria-labelledby', `profile-tab-${profile.tab}`);
  scroll.inert = profile.saving;
  if (profile.status === 'ready' && profile.tab === 'edit' && formIsCurrent()) {
    updateForm();
    return;
  }

  const scrollTop = scroll.scrollTop;
  const focusKey = document.activeElement?.closest?.('[data-key]')?.dataset.key;

  let content;
  if (profile.status === 'loading') content = profileSkeleton();
  else if (profile.status === 'failed') content = profileLoadFailed();
  else content = profile.tab === 'edit' ? editTab() : previewTab();
  scroll.replaceChildren(content);
  scroll.scrollTop = scrollTop;
  if (focusKey) $(`[data-key="${CSS.escape(focusKey)}"]`, scroll)?.focus({ preventScroll: true });
  updateProfileChrome();
}

function profileSkeleton() {
  const box = make('div', 'profile-cards');
  box.setAttribute('aria-busy', 'true');
  box.setAttribute('aria-label', 'Loading your profile');
  for (const height of [64, 300, 220, 180]) {
    const card = make('div', 'profile-card profile-card-skeleton');
    card.style.height = `${height}px`;
    box.append(card);
  }
  return box;
}

function profileLoadFailed() {
  const box = make('div', 'deck-message');
  box.setAttribute('role', 'alert');
  const retry = make('button', 'button button-primary button-small', 'Retry');
  retry.type = 'button';
  retry.addEventListener('click', () => (profile.mode === 'setup' ? loadSetupOptions() : loadOwnProfile()));
  box.append(make('p', '', profileMessages.loadFailed), retry);
  return box;
}

function cardBlock(title, extraClass = '') {
  const card = make('section', `profile-card ${extraClass}`.trim());
  if (title) card.append(make('h2', 'profile-card-title', title));
  return card;
}

// Always on the page and hidden while there is nothing to say, so showing it needs no redraw.
function fieldError(field) {
  const line = make('p', 'field-error');
  line.id = `error-${field}`;
  onFormUpdate(() => {
    const text = profile.errors[field] ?? '';
    syncText(line, text);
    line.hidden = !text;
  });
  return line;
}

function setError(field, text) {
  if (text) profile.errors[field] = text;
  else delete profile.errors[field];
}

function editTab() {
  const box = make('div', 'profile-cards');
  Object.assign(form, { root: box, values: profile.values, mode: profile.mode, updates: [] });
  const banner = make('div', 'banner');
  banner.setAttribute('role', 'alert');
  banner.hidden = true;
  let shown = null;
  onFormUpdate(() => {
    if (shown === profile.banner) return;
    shown = profile.banner;
    if (shown) setBanner(banner, shown.text, shown.action);
    else clearBanner(banner);
  });
  box.append(
    banner, progressCard(), photoCard(), basicsCard(), campusCard(), promptsCard(), interestsCard(), contactCard(),
  );
  return box;
}

function progressCard() {
  const card = cardBlock('', 'profile-progress');
  const row = make('div', 'progress-row');
  const text = make('span', 'progress-text');
  text.dataset.progressText = '';
  const percent = make('span', 'progress-percent');
  percent.dataset.progressPercent = '';
  row.append(text, percent);
  const track = make('div', 'progress-track');
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-label', 'Required things done');
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', String(requiredTotal));
  const bar = make('div', 'progress-bar');
  bar.dataset.progressBar = '';
  track.append(bar);
  card.append(row, track);
  return card;
}

// ---------- Screen 2: the photo wall (ticket 12) ----------

// `ratio` is width over height, and must match styles.css twice: the frame here and the photo on the card.
const frameSpecs = [
  { shape: 'main', ratio: 20 / 21, label: 'Main photo', badge: 'badge-coral', name: 'main photo' },
  { shape: 'second', ratio: 1, label: 'Photo 2', badge: 'badge-sage', name: 'photo 2' },
  { shape: 'circle', ratio: 1, label: '', badge: '', name: 'optional photo 3' },
  { shape: 'square', ratio: 1, label: '', badge: '', name: 'optional photo 4' },
];

function photoCard() {
  const card = cardBlock('Your photos');
  card.append(make('p', 'profile-card-lead', 'Tap a frame to add a photo. Tap a photo to move, zoom or change it. Your main photo leads your card; the others sit between your prompts.'));
  const wall = make('div', 'photo-wall');
  frameSpecs.forEach((spec, frame) => {
    let drawn = profile.photos[frame];
    let wrap = photoFrame(spec, frame);
    wall.append(wrap);
    onFormUpdate(() => {
      const photo = profile.photos[frame];
      // Only this frame is redrawn, and only for another picture, so the others never blink.
      if (photo?.state !== drawn?.state || photo?.src !== drawn?.src) {
        const next = photoFrame(spec, frame);
        wrap.replaceWith(next);
        wrap = next;
      }
      drawn = photo;
      wrap.classList.toggle('is-invalid', Boolean(profile.errors[`photo_${frame}`]));
    });
  });
  card.append(wall);
  for (let frame = 0; frame < photoFrames; frame += 1) card.append(fieldError(`photo_${frame}`));
  return card;
}

function photoFrame(spec, frame) {
  const photo = profile.photos[frame];
  const wrap = make('div', `photo-frame frame-${spec.shape}`);
  wrap.dataset.field = `photo_${frame}`;

  const pick = make('button', 'frame-pick');
  pick.type = 'button';
  pick.dataset.key = `frame-${frame}`;
  const required = frame < 2;
  pick.setAttribute('aria-label', photo ? `Move, zoom or change your ${spec.name}` : `Add your ${spec.name}${required ? ' (required)' : ''}`);
  if (photo?.state === 'ready') {
    const image = make('img');
    image.alt = '';
    image.src = photo.src;
    image.draggable = false;
    pick.append(image);
  } else if (photo?.state === 'preparing') {
    pick.setAttribute('aria-busy', 'true');
    const busy = make('span', 'frame-busy');
    busy.append(make('span', 'spinner'), make('span', '', 'Preparing photo…'));
    pick.append(busy);
  } else {
    pick.classList.add(required ? 'is-empty-required' : 'is-empty');
    pick.append(icon('icon-plus', 'frame-plus'));
  }
  pick.addEventListener('click', () => {
    if (photo?.state === 'ready') reframePhoto(frame);
    else if (!photo) pickPhotoFor(frame);
  });
  wrap.append(pick);

  if (spec.label) wrap.append(make('span', `frame-badge ${spec.badge}`, spec.label));
  if (photo?.state === 'ready') {
    const remove = make('button', 'frame-remove');
    remove.type = 'button';
    remove.setAttribute('aria-label', `Remove your ${spec.name}`);
    remove.append(icon('icon-close'));
    remove.addEventListener('click', () => {
      profile.photos[frame] = null;
      setError(`photo_${frame}`, null);
      updateForm();
      $(`[data-key="frame-${frame}"]`, profileScroll())?.focus({ preventScroll: true });
    });
    wrap.append(remove);
  }
  return wrap;
}

function readAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function canvasBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

// createImageBitmap honours the phone's rotation flag; the <img> path covers browsers without it.
async function decodeImage(file) {
  if (window.createImageBitmap) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch (error) {
      console.error('createImageBitmap could not read the file, trying an <img>:', error);
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// A phone photo can be 48 megapixels, too heavy to drag smoothly, so the crop screen works on a copy.
// The copy stays on the photo, so it can be framed again from the whole picture until the page is closed.
// 3072 keeps a phone screenshot at full size and stays well under the largest canvas an iPhone allows.
const sourceLongest = 3072;

function drawOnWhite(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d');
  // A transparent PNG would turn black as JPEG, so the picture sits on white.
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, canvas.width, canvas.height);
  draw(context, canvas);
  return canvas;
}

async function prepareSource(file) {
  const image = await decodeImage(file);
  const width = image.width || image.naturalWidth;
  const height = image.height || image.naturalHeight;
  if (!width || !height) throw new Error('The picture has no size');
  const scale = Math.min(1, sourceLongest / Math.max(width, height));
  const canvas = drawOnWhite(width * scale, height * scale, (context, { width: w, height: h }) => {
    context.drawImage(image, 0, 0, w, h);
  });
  image.close?.();
  const blob = await canvasBlob(canvas, 'image/jpeg', 0.92);
  if (!blob) throw new Error('The picture could not be copied');
  return blob;
}

// A photo from an earlier visit exists only as the server stored it, already cropped.
async function storedSource(photo) {
  const response = await fetch(photo.src);
  if (!response.ok) throw new Error(`The stored photo answered ${response.status}`);
  return response.blob();
}

// R3: the framed part is shrunk here (longest side about 800 px, WebP or JPEG, aiming for 40–60 KB)
// with the Canvas API alone, so the free database stays small. The server refuses anything over 100 KB.
async function shrinkPhoto(image, rect) {
  let best = null;
  for (const longest of [800, 640, 480]) {
    const scale = Math.min(1, longest / Math.max(rect.width, rect.height));
    const canvas = drawOnWhite(rect.width * scale, rect.height * scale, (context, { width, height }) => {
      context.drawImage(image, rect.left, rect.top, rect.width, rect.height, 0, 0, width, height);
    });
    for (const quality of [0.82, 0.72, 0.62, 0.52, 0.42]) {
      let blob = await canvasBlob(canvas, 'image/webp', quality);
      // Browsers that cannot write WebP hand back a PNG instead; JPEG is the fallback the server accepts.
      if (!blob || blob.type !== 'image/webp') blob = await canvasBlob(canvas, 'image/jpeg', quality);
      if (!blob) continue;
      if (!best || blob.size < best.size) best = blob;
      if (blob.size <= photoTargetBytes) return readAsDataUrl(blob);
    }
  }
  if (best && best.size <= maxPhotoBytes) return readAsDataUrl(best);
  throw new Error('The picture is still over 100 KB after shrinking');
}

// ---------- Screen 2: framing a photo (Batch 7) ----------
// Every photo goes through here before it is shrunk. The frames have the same shapes as the photos on
// the card, so what the student frames is what others see. (Only very short screens trim a little more
// off the main photo, to keep the name in view: max-height on .card-photo.)

const cropper = { open: 0, frame: 0, image: null, picture: null, source: null, view: startView, firstView: null };

function cropScreen() {
  return $('[data-photo-cropper]');
}

function freeCropImage() {
  if (cropper.image) URL.revokeObjectURL(cropper.image.src);
  cropper.image = null;
}

function closeCropper() {
  freeCropImage();
  // A picture still being prepared checks this number and stops if its screen is gone.
  cropper.open += 1;
  cropScreen().hidden = true;
  cropScreen().replaceChildren();
  document.body.classList.remove('has-modal');
  $(`[data-key="frame-${cropper.frame}"]`, profileScroll())?.focus({ preventScroll: true });
}

function photoFailed(frame, message) {
  setError(`photo_${frame}`, message);
  profile.banner = { text: message };
  renderProfile();
}

// `getSource` gives the picture as a Blob; `view` is how it was framed last time, if it was.
async function openCropper(frame, getSource, { view = startView, stored = false } = {}) {
  freeCropImage();
  const opened = cropper.open + 1;
  Object.assign(cropper, { open: opened, frame, source: null, view, firstView: stored ? view : null });
  if ([profileMessages.photo, profileMessages.photoUnopened].includes(profile.banner?.text)) {
    profile.banner = null;
    setError(`photo_${frame}`, null);
    renderProfile();
  }
  renderCropper(stored);

  const image = new Image();
  try {
    const source = await getSource();
    image.src = URL.createObjectURL(source);
    await image.decode();
    if (cropper.open !== opened) {
      URL.revokeObjectURL(image.src);
      return;
    }
    // The natural size, because an <img> on the page reports the size it is drawn at.
    Object.assign(cropper, { image, source, picture: { width: image.naturalWidth, height: image.naturalHeight } });
  } catch (error) {
    console.error('The photo could not be opened for framing:', error);
    if (cropper.open !== opened) return;
    closeCropper();
    photoFailed(frame, stored ? profileMessages.photoUnopened : profileMessages.photo);
    return;
  }
  showCropImage();
}

function renderCropper(stored) {
  const screen = cropScreen();
  const spec = frameSpecs[cropper.frame];

  const head = make('div', 'picker-head');
  const close = make('button', 'picker-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close without changing the photo');
  close.append(icon('icon-close'));
  close.addEventListener('click', closeCropper);
  const title = make('h2', 'picker-title', 'Frame your photo');
  title.id = 'crop-title';
  head.append(close, title);

  const area = make('div', 'crop-area');
  area.tabIndex = 0;
  area.setAttribute('role', 'group');
  area.setAttribute('aria-label', `Your ${spec.name}. Drag it, or use the arrow keys, to move it.`);
  area.setAttribute('aria-busy', 'true');
  const box = make('div', `crop-box crop-${spec.shape}`);
  box.style.setProperty('--crop-ratio', spec.ratio);
  const busy = make('span', 'frame-busy');
  busy.append(make('span', 'spinner'), make('span', '', 'Opening photo…'));
  box.append(busy);
  area.append(box);
  wireCropArea(area, box);

  const zoom = make('label', 'crop-zoom');
  const slider = make('input');
  Object.assign(slider, { type: 'range', min: 1, max: maxZoom, step: 0.01, value: 1, disabled: true });
  slider.addEventListener('input', () => {
    setCropView(zoomView(cropper.view, cropper.picture, spec.ratio, Number(slider.value)));
  });
  zoom.append(make('span', '', 'Zoom'), slider);
  // A stored photo was already cropped, so there is nothing outside it to bring back.
  const hint = make('p', 'field-hint crop-hint', stored
    ? 'Drag to move, pinch or slide to zoom. To get back parts that were cut off, choose the photo again.'
    : 'Drag to move, pinch or slide to zoom.');

  const foot = make('div', 'picker-foot crop-foot');
  const another = make('button', 'button button-outline', 'Choose another');
  another.type = 'button';
  another.addEventListener('click', () => pickPhotoFor(cropper.frame));
  const use = make('button', 'button button-primary', 'Use photo');
  use.type = 'button';
  use.disabled = true;
  use.dataset.useCrop = '';
  use.addEventListener('click', useCrop);
  foot.append(another, use);

  screen.replaceChildren(head, area, zoom, hint, foot);
  screen.hidden = false;
  document.body.classList.add('has-modal');
  close.focus({ preventScroll: true });
}

function showCropImage() {
  const screen = cropScreen();
  const { image, picture, view } = cropper;
  const { ratio } = frameSpecs[cropper.frame];
  // At zoom 1 the picture just covers the box; setCropView only ever moves and scales it from there.
  const share = visibleShare(picture, ratio, 1);
  image.alt = '';
  image.draggable = false;
  image.className = 'crop-image';
  image.style.width = `${100 / share.width}%`;
  image.style.height = `${100 / share.height}%`;
  $('.crop-box', screen).replaceChildren(image, make('div', 'crop-mask'));
  $('.crop-area', screen).removeAttribute('aria-busy');
  $('.crop-zoom input', screen).disabled = false;
  $('[data-use-crop]', screen).disabled = false;
  setCropView(clampView(view, picture, ratio));
}

function setCropView(view) {
  cropper.view = view;
  cropper.image.style.transform = `scale(${view.zoom}) translate(${-view.x * 100}%, ${-view.y * 100}%)`;
  $('.crop-zoom input', cropScreen()).value = view.zoom;
}

// One finger drags. Two fingers drag and zoom at once, around the point between them.
function wireCropArea(area, box) {
  const { ratio } = frameSpecs[cropper.frame];
  const fingers = new Map();
  const grip = () => {
    const points = [...fingers.values()];
    const x = points.reduce((sum, point) => sum + point.x, 0) / points.length;
    const y = points.reduce((sum, point) => sum + point.y, 0) / points.length;
    return { x, y, spread: points.length > 1 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0 };
  };

  // Without this the browser may take the end of a quick drag for a flick and swallow the next tap,
  // so "Use photo" would sometimes do nothing.
  area.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  area.addEventListener('pointerdown', (event) => {
    if (!cropper.image || fingers.size === 2) return;
    area.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  });
  area.addEventListener('pointermove', (event) => {
    if (!fingers.has(event.pointerId) || !cropper.image) return;
    const from = grip();
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const to = grip();
    const bounds = box.getBoundingClientRect();
    let view = moveView(cropper.view, cropper.picture, ratio, (to.x - from.x) / bounds.width, (to.y - from.y) / bounds.height);
    if (from.spread > 0) {
      view = zoomView(view, cropper.picture, ratio, view.zoom * (to.spread / from.spread), {
        x: (to.x - bounds.left) / bounds.width - 0.5,
        y: (to.y - bounds.top) / bounds.height - 0.5,
      });
    }
    setCropView(view);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    area.addEventListener(type, (event) => fingers.delete(event.pointerId));
  }
  area.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[event.key];
    if (!step || !cropper.image) return;
    event.preventDefault();
    setCropView(moveView(cropper.view, cropper.picture, ratio, ...step));
  });
}

async function useCrop() {
  const { frame, image, picture, source, view, firstView } = cropper;
  const { ratio } = frameSpecs[frame];
  // An untouched stored photo is left alone: saving it again would only lose quality and send it twice.
  const untouched = firstView && ['zoom', 'x', 'y'].every((key) => Math.abs(firstView[key] - view[key]) < 0.001);
  if (untouched) {
    closeCropper();
    return;
  }
  // Still needed below, so closing the screen must not free it.
  cropper.image = null;
  closeCropper();

  const previous = profile.photos[frame];
  const preparing = { state: 'preparing' };
  profile.photos[frame] = preparing;
  setError(`photo_${frame}`, null);
  renderProfile();
  try {
    const data = await shrinkPhoto(image, cropRect(view, picture, ratio));
    // Logging out meanwhile clears the frames, and this photo must not land in the next account.
    if (profile.photos[frame] !== preparing) return;
    profile.photos[frame] = { state: 'ready', src: data, data, source, view };
  } catch (error) {
    console.error('The framed photo could not be used:', error);
    if (profile.photos[frame] !== preparing) return;
    profile.photos[frame] = previous;
    photoFailed(frame, profileMessages.photo);
    return;
  } finally {
    URL.revokeObjectURL(image.src);
  }
  renderProfile();
}

function pickPhotoFor(frame) {
  profile.pendingFrame = frame;
  $('[data-photo-input]').click();
}

// Until "Use photo" is tapped nothing changes, so closing the screen keeps the photo that was there.
function photoPicked(file) {
  openCropper(profile.pendingFrame, () => prepareSource(file));
}

function reframePhoto(frame) {
  const photo = profile.photos[frame];
  if (photo.source) openCropper(frame, async () => photo.source, { view: photo.view });
  else openCropper(frame, () => storedSource(photo), { stored: true });
}

// ---------- Screen 2: Basics and Campus & schedule ----------

function textField({ field, label, value, required, onInput, autocomplete, maxLength }) {
  const wrap = make('label', 'field');
  wrap.dataset.field = field;
  wrap.append(make('span', 'field-label', `${label}${required ? ' *' : ''}`));
  const input = make('input', 'input');
  input.value = value;
  input.dataset.key = field;
  if (autocomplete) input.autocomplete = autocomplete;
  if (maxLength) input.maxLength = maxLength;
  onFormUpdate(() => {
    const invalid = Boolean(profile.errors[field]);
    markInvalid(input, invalid);
    syncAttribute(input, 'aria-describedby', invalid ? `error-${field}` : null);
  });
  input.addEventListener('input', () => {
    onInput(input.value);
    setError(field, null);
    updateForm();
  });
  wrap.append(input, fieldError(field));
  return wrap;
}

// A row of pills that behaves as one radio group. `value` is a function, because the pills outlive a change;
// `offered` hides the choices that do not fit right now.
function choicePills({
  field, label, required, choices, columns = choices.length, offered = () => true, value, onPick, disabled = false, note,
}) {
  const group = make('div', 'field');
  group.dataset.field = field;
  const labelId = `label-${field}`;
  const heading = make('span', 'field-label', `${label}${required ? ' *' : ''}`);
  heading.id = labelId;
  const row = make('div', `choice-row choice-row-${columns}`);
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-labelledby', labelId);
  const pills = choices.map((choice) => {
    const button = make('button', 'choice', choice);
    button.type = 'button';
    button.dataset.key = `${field}-${choice}`;
    button.setAttribute('role', 'radio');
    button.disabled = disabled;
    button.addEventListener('click', () => {
      setError(field, null);
      onPick(choice);
      updateForm();
    });
    return button;
  });
  row.append(...pills);
  onFormUpdate(() => {
    row.classList.toggle('is-invalid', Boolean(profile.errors[field]));
    choices.forEach((choice, index) => {
      syncAttribute(pills[index], 'aria-checked', String(value() === choice));
      pills[index].hidden = !offered(choice);
    });
  });
  group.append(heading, row);
  if (note) group.append(make('p', 'field-hint', note));
  group.append(fieldError(field));
  return group;
}

function pickerRow({ field, iconId, label, required, value, placeholder, onOpen }) {
  const row = make('button', 'picker-row');
  row.type = 'button';
  row.dataset.field = field;
  row.dataset.key = field;
  const badge = make('span', 'row-icon');
  badge.append(icon(iconId));
  const text = make('span', 'row-text');
  const shown = make('span', 'row-value');
  text.append(make('span', 'row-label', `${label}${required ? ' *' : ''}`), shown);
  row.append(badge, text, icon('icon-open', 'row-chevron'));
  row.addEventListener('click', () => onOpen(row));
  onFormUpdate(() => {
    syncText(shown, value() || placeholder);
    shown.classList.toggle('is-empty', !value());
    row.classList.toggle('is-invalid', Boolean(profile.errors[field]));
  });
  const wrap = make('div', 'picker-row-wrap');
  wrap.append(row, fieldError(field));
  return wrap;
}

function birthdayLabel(value) {
  const match = /^(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return '';
  return `${Number(match[2])} ${monthNames[Number(match[1]) - 1]}`;
}

function basicsCard() {
  const v = profile.values;
  const card = cardBlock('Basics');
  const names = make('div', 'field-pair');
  names.append(
    textField({ field: 'first_name', label: 'First name', required: true, value: v.first_name, autocomplete: 'given-name', maxLength: 40, onInput: (text) => { v.first_name = text; } }),
    textField({ field: 'last_name', label: 'Last name', required: true, value: v.last_name, autocomplete: 'family-name', maxLength: 40, onInput: (text) => { v.last_name = text; } }),
  );
  card.append(names);

  // Gender is locked after the first save (decided 2026-12-12); the server refuses a change too.
  const locked = profile.mode === 'edit' && Boolean(profile.savedGender);
  card.append(choicePills({
    field: 'gender', label: 'Gender', required: true, choices: ['Female', 'Male'], value: () => v.gender, disabled: locked,
    note: locked ? profileMessages.genderLocked : '',
    onPick: (gender) => {
      if (v.gender === gender) return;
      v.gender = gender;
      // R15: the preference defaults to the student's own gender whenever Gender is picked.
      v.gender_preference = gender === 'Female' ? 'Only Girls' : 'Only Boys';
      setError('gender_preference', null);
    },
  }));

  // Shown only once Gender is chosen, and only the student's own gender's option or Both (R15).
  const notOffered = () => (v.gender === 'Female' ? 'Only Boys' : 'Only Girls');
  const preference = choicePills({
    field: 'gender_preference', label: "Who you'd like to meet", required: true,
    choices: ['Only Girls', 'Only Boys', 'Both'], columns: 2, offered: (choice) => choice !== notOffered(),
    value: () => v.gender_preference, onPick: (choice) => { v.gender_preference = choice; },
  });
  onFormUpdate(() => { preference.hidden = !v.gender; });
  card.append(preference);

  const rows = make('div', 'picker-rows');
  rows.append(
    pickerRow({ field: 'birthday', iconId: 'icon-cake', label: 'Birthday', value: () => birthdayLabel(v.birthday), placeholder: 'Add your birthday', onOpen: openBirthdaySheet }),
    pickerRow({ field: 'mbti', iconId: 'icon-sparkle', label: 'MBTI', value: () => v.mbti, placeholder: 'Add your type', onOpen: (row) => openListSheet({
      title: 'MBTI', choices: profile.options.mbti_types, value: v.mbti, optional: true, columns: 4, returnTo: row,
      onPick: (choice) => { v.mbti = choice; },
    }) }),
  );
  card.append(rows);
  return card;
}

function campusCard() {
  const v = profile.values;
  const card = cardBlock('Campus & schedule');
  const rows = make('div', 'picker-rows');
  rows.append(
    pickerRow({ field: 'major', iconId: 'icon-deck', label: 'Major', required: true, value: () => v.major, placeholder: 'Add your major', onOpen: openMajorSheet }),
    pickerRow({ field: 'academic_year', iconId: 'icon-clock', label: 'Academic year', required: true, value: () => v.academic_year, placeholder: 'Pick your year', onOpen: (row) => openListSheet({
      title: 'Academic year', choices: profile.options.academic_years, value: v.academic_year, returnTo: row,
      onPick: (choice) => { v.academic_year = choice; setError('academic_year', null); },
    }) }),
    pickerRow({ field: 'favourite_spot', iconId: 'icon-pin', label: 'Favourite ASU spot', value: () => v.favourite_spot, placeholder: 'Pick a spot', onOpen: (row) => openListSheet({
      title: 'Favourite ASU spot', choices: profile.options.asu_spots, value: v.favourite_spot, optional: true, returnTo: row,
      onPick: (choice) => { v.favourite_spot = choice; },
    }) }),
  );
  card.append(rows);
  card.append(choicePills({
    field: 'buddy_preference', label: 'Looking for a buddy to…', required: true, choices: ['Study', 'Hangout', 'Both'],
    value: () => v.buddy_preference, onPick: (choice) => { v.buddy_preference = choice; },
  }));
  card.append(scheduleEditor());
  return card;
}

// R6: 5 blocks × 5 days, saved as 25 booleans with index = day × 5 + block, Sunday first.
function scheduleEditor() {
  const blocks = profile.values.schedule_blocks;
  const section = make('div', 'field');
  section.dataset.field = 'schedule_blocks';
  const title = make('span', 'field-label', 'Free lecture blocks');
  title.id = 'schedule-title';
  const table = make('table', 'free-grid edit-grid');
  table.setAttribute('aria-labelledby', 'schedule-title');
  const headRow = make('tr');
  headRow.append(make('td', 'free-corner'));
  scheduleDays.forEach((day, index) => {
    const th = make('th', '', day);
    th.scope = 'col';
    th.setAttribute('abbr', scheduleDayNames[index]);
    headRow.append(th);
  });
  const head = make('thead');
  head.append(headRow);
  const body = make('tbody');
  const toggles = [];
  blockRanges.forEach((range, block) => {
    const row = make('tr');
    const th = make('th', 'free-time', range);
    th.scope = 'row';
    row.append(th);
    scheduleDays.forEach((day, dayIndex) => {
      const cell = dayIndex * 5 + block;
      const td = make('td');
      const toggle = make('button', 'grid-toggle');
      toggle.type = 'button';
      toggle.dataset.key = `cell-${cell}`;
      toggle.setAttribute('aria-label', `${scheduleDayNames[dayIndex]} ${range}`);
      // The tick is always there; styles.css shows it only in a free cell.
      toggle.append(icon('icon-tick', 'free-tick'));
      toggle.addEventListener('click', () => {
        blocks[cell] = !blocks[cell];
        updateForm();
      });
      toggles[cell] = toggle;
      td.append(toggle);
      row.append(td);
    });
    body.append(row);
  });
  table.append(head, body);
  const counter = make('p', 'grid-counter');
  counter.setAttribute('aria-live', 'polite');
  onFormUpdate(() => {
    toggles.forEach((toggle, cell) => {
      toggle.classList.toggle('is-free', blocks[cell]);
      syncAttribute(toggle, 'aria-pressed', String(blocks[cell]));
    });
    const count = blocks.filter(Boolean).length;
    syncText(counter, `${count} free ${count === 1 ? 'block' : 'blocks'} selected`);
  });
  section.append(title, table, counter, fieldError('schedule_blocks'));
  return section;
}

// ---------- Screen 2: Prompts, Interests, Contact ----------

// The owner's stickers, kept for Demo Night (decisions.md, 2026-12-12). Decorative, so screen readers skip them.
const stickers = {
  prompts: { src: 'assets/stickers/prompts-jump.png', width: 480, height: 337 },
  interests: { src: 'assets/stickers/interests-wink.png', width: 480, height: 461 },
  picker: { src: 'assets/stickers/picker-sparkle.png', width: 327, height: 383 },
};

function spotIllustration(name) {
  const box = make('div', `spot-illustration spot-${name}`);
  const image = make('img', 'spot-art');
  image.src = stickers[name].src;
  // Width and height reserve the space before the file arrives, so the card never jumps.
  image.width = stickers[name].width;
  image.height = stickers[name].height;
  image.alt = '';
  image.draggable = false;
  box.append(image);
  return box;
}

function cardHeading(title, countText) {
  const row = make('div', 'card-heading-row');
  const count = make('span', 'card-count');
  onFormUpdate(() => syncText(count, countText()));
  row.append(make('h2', 'profile-card-title', title), count);
  return row;
}

function promptsCard() {
  const prompts = profile.values.prompts;
  const card = cardBlock('');
  card.dataset.field = 'prompts';
  card.append(spotIllustration('prompts'), cardHeading('Prompts', () => `${answeredPrompts().length}/3`));
  card.append(make('p', 'profile-card-lead', 'Answer 1 to 3. They sit between your photos on your card.'));
  const list = make('div', 'prompt-list');
  let drawn;
  onFormUpdate(() => {
    card.classList.toggle('is-invalid', Boolean(profile.errors.prompts));
    const now = JSON.stringify(prompts);
    if (now === drawn) return;
    drawn = now;
    list.replaceChildren(...promptPlaces(prompts));
  });
  card.append(list, fieldError('prompts'));
  return card;
}

function promptPlaces(prompts) {
  const places = prompts.map((prompt, index) => {
    const item = make('div', 'prompt-item');
    item.append(make('p', 'prompt-question', prompt.question), make('p', 'prompt-answer', prompt.answer));
    const edit = make('button', 'prompt-edit');
    edit.type = 'button';
    edit.dataset.key = `prompt-${index}`;
    edit.setAttribute('aria-label', `Edit your answer to: ${prompt.question}`);
    edit.append(icon('icon-pencil'));
    edit.addEventListener('click', () => openPromptSheet(index, edit));
    item.append(edit);
    return item;
  });
  // Empty places stay dashed; the first one is tinted while no prompt is answered, because one is required.
  for (let index = prompts.length; index < 3; index += 1) {
    const add = make('button', index === 0 ? 'prompt-add is-required' : 'prompt-add');
    add.type = 'button';
    add.dataset.key = `prompt-add-${index}`;
    add.append(make('span', '', index === 0 ? 'Add a prompt *' : 'Add a prompt'), icon('icon-plus', 'prompt-add-icon'));
    add.addEventListener('click', () => openPromptSheet(prompts.length, add));
    places.push(add);
    // The empty Figma state shows all three; once one is answered, only the next empty place is offered.
    if (prompts.length > 0) break;
  }
  return places;
}

function interestPill(tag, className = 'pill pill-interest') {
  return make('span', className, tag);
}

function interestsCard() {
  const card = cardBlock('');
  card.dataset.field = 'interest_tags';
  card.append(spotIllustration('interests'), cardHeading('Interests', () => `${profile.values.interest_tags.length}/8`));
  card.append(make('p', 'profile-card-lead', 'Pick up to 8 things you love. They help you find your kind of people.'));
  const pills = make('div', 'pill-row');
  let drawn;
  onFormUpdate(() => {
    const tags = profile.values.interest_tags;
    const now = JSON.stringify(tags);
    if (now === drawn) return;
    drawn = now;
    pills.replaceChildren(...(tags.length ? tags.map((tag) => interestPill(tag)) : Array.from({ length: 3 }, () => {
      const empty = make('span', 'pill pill-empty');
      empty.setAttribute('aria-hidden', 'true');
      return empty;
    })));
  });
  const edit = make('button', 'button button-outline edit-interests', 'Edit interests');
  edit.type = 'button';
  edit.dataset.key = 'edit-interests';
  edit.addEventListener('click', () => openInterestPicker(edit));
  card.append(pills, edit, fieldError('interest_tags'));
  return card;
}

function socialField({ field, label, brand, value, placeholder, onInput }) {
  const wrap = make('div', 'social-field');
  const badge = make('span', 'row-icon');
  badge.append(icon(brand));
  const inner = textField({ field, label, value, onInput, autocomplete: 'off', maxLength: 33 });
  const input = $('input', inner);
  input.placeholder = placeholder;
  input.autocapitalize = 'none';
  input.spellcheck = false;
  wrap.append(badge, inner);
  return wrap;
}

function contactCard() {
  const v = profile.values;
  const card = cardBlock('Contact & socials');
  card.append(make('p', 'profile-card-lead', 'Shared with a buddy only after you both swipe right.'));

  const whatsapp = make('div', 'field');
  whatsapp.dataset.field = 'whatsapp_number';
  const label = make('label', 'field-label', 'WhatsApp number *');
  label.htmlFor = 'whatsapp-input';
  const combo = make('div', 'phone-combo');
  const prefix = make('span', 'phone-prefix');
  prefix.append(icon('icon-chat', 'phone-icon'), make('span', '', '+962'));
  const input = make('input', 'phone-input');
  input.id = 'whatsapp-input';
  input.dataset.key = 'whatsapp_number';
  input.inputMode = 'numeric';
  input.autocomplete = 'tel-national';
  input.placeholder = '791234567';
  // No maxLength: it would cut a pasted "0791234567" to "079123456" before the cleanup below sees it.
  input.value = v.whatsapp_local;
  onFormUpdate(() => {
    const invalid = Boolean(profile.errors.whatsapp_number);
    combo.classList.toggle('is-invalid', invalid);
    markInvalid(input, invalid);
    syncAttribute(input, 'aria-describedby', invalid ? 'error-whatsapp_number' : 'whatsapp-hint');
  });
  // Only digits after the fixed +962: a pasted "+962 79…" or "079…" is trimmed to the 9 that matter.
  input.addEventListener('input', () => {
    let digits = input.value.replace(/\D/g, '');
    if (digits.length > 9 && digits.startsWith('962')) digits = digits.slice(3);
    if (digits.length === 10 && digits.startsWith('0')) digits = digits.slice(1);
    input.value = digits.slice(0, 9);
    v.whatsapp_local = input.value;
    setError('whatsapp_number', null);
    updateForm();
  });
  combo.append(prefix, input);
  const hint = make('p', 'visually-hidden', 'Type the 9 digits after +962.');
  hint.id = 'whatsapp-hint';
  whatsapp.append(label, combo, hint, fieldError('whatsapp_number'));
  card.append(whatsapp);

  card.append(
    socialField({ field: 'instagram_handle', label: 'Instagram (optional)', brand: 'brand-instagram', value: v.instagram_handle, placeholder: 'username', onInput: (text) => { v.instagram_handle = text; } }),
    socialField({ field: 'discord_handle', label: 'Discord (optional)', brand: 'brand-discord', value: v.discord_handle, placeholder: 'username', onInput: (text) => { v.discord_handle = text; } }),
    socialField({ field: 'x_handle', label: 'X / Twitter (optional)', brand: 'brand-x', value: v.x_handle, placeholder: 'username', onInput: (text) => { v.x_handle = text; } }),
  );
  return card;
}

// ---------- Screen 2: Preview ----------

// R10 for the student's own card, which has no server answer before the first save.
// The form already holds the date, so nothing new is shown (N5).
function birthdayIsToday(mmdd) {
  if (!mmdd) return false;
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Amman', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const month = parts.find((part) => part.type === 'month').value;
  const day = parts.find((part) => part.type === 'day').value;
  return mmdd === `${month}-${day}`;
}

// Built from the form's current values, so it also works before the first save (ticket 11).
// Extra photos are packed as the server packs them, so the zig-zag matches what others will see.
function previewCard() {
  const v = profile.values;
  const extras = profile.photos.slice(1).filter((photo) => photo?.state === 'ready');
  const sources = { main: profile.photos[0]?.state === 'ready' ? profile.photos[0].src : '' };
  extras.forEach((photo, index) => { sources[index + 1] = photo.src; });
  return {
    id: 'preview',
    first_name: v.first_name.trim() || 'You',
    last_name: v.last_name.trim(),
    major: v.major.trim() || 'Your major',
    academic_year: v.academic_year || 'Your year',
    buddy_preference: v.buddy_preference,
    prompts: answeredPrompts(),
    interest_tags: v.interest_tags,
    mbti: v.mbti || null,
    favourite_spot: v.favourite_spot || null,
    schedule_blocks: v.schedule_blocks,
    shared_blocks: Array(25).fill(false),
    own_card: true,
    zero_overlap: false,
    photo_count: 1 + extras.length,
    photo_sources: sources,
    birthday_today: birthdayIsToday(v.birthday),
  };
}

function previewTab() {
  const box = make('div', 'preview-wrap');
  box.append(make('p', 'preview-lead', 'This is exactly how other ASUers see your card. They scroll down for the rest.'));
  box.append(createCard(previewCard(), { swipeable: false, inline: true }));
  return box;
}

// ---------- Screen 2: sheets (pickers) ----------

const sheet = { returnFocus: null, onClose: null };

function sheetLayer() {
  return $('[data-sheet-layer]');
}

function openSheet(title, body, footer, returnTo) {
  sheet.returnFocus = returnTo ?? document.activeElement;
  const layer = sheetLayer();
  const panel = make('div', 'sheet');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'sheet-title');
  const head = make('div', 'sheet-head');
  const heading = make('h2', 'sheet-title', title);
  heading.id = 'sheet-title';
  const close = make('button', 'sheet-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  close.append(icon('icon-close'));
  close.addEventListener('click', closeSheet);
  head.append(heading, close);
  const scroll = make('div', 'sheet-body');
  scroll.append(...[body].flat());
  panel.append(head, scroll);
  if (footer) panel.append(footer);
  layer.replaceChildren(panel);
  layer.hidden = false;
  document.body.classList.add('has-modal');
  const first = $('[data-autofocus]', panel);
  if (first) first.focus();
  else close.focus({ preventScroll: true });
}

function closeSheet() {
  const layer = sheetLayer();
  if (layer.hidden) return;
  layer.hidden = true;
  layer.replaceChildren();
  document.body.classList.remove('has-modal');
  updateForm();
  const key = sheet.returnFocus?.dataset?.key;
  const target = key ? $(`[data-key="${CSS.escape(key)}"]`, profileScroll()) : null;
  (target ?? sheet.returnFocus)?.focus?.({ preventScroll: true });
}

function sheetFooter(label, onClick, extra) {
  const footer = make('div', 'sheet-foot');
  if (extra) footer.append(extra);
  const done = make('button', 'button button-primary', label);
  done.type = 'button';
  done.addEventListener('click', onClick);
  footer.append(done);
  return footer;
}

function openListSheet({ title, choices, value, optional = false, columns = 1, onPick, returnTo }) {
  const list = make('div', `sheet-options sheet-options-${columns}`);
  list.setAttribute('role', 'radiogroup');
  list.setAttribute('aria-label', title);
  const all = optional ? [...choices, ''] : choices;
  for (const choice of all) {
    const button = make('button', 'sheet-option', choice || 'None');
    button.type = 'button';
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-checked', String((value || '') === choice));
    if ((value || '') === choice) button.dataset.autofocus = '';
    button.addEventListener('click', () => {
      onPick(choice);
      closeSheet();
    });
    list.append(button);
  }
  openSheet(title, list, null, returnTo);
}

function openBirthdaySheet(returnTo) {
  const current = /^(\d{2})-(\d{2})$/.exec(profile.values.birthday || '');
  const month = make('select', 'input');
  const day = make('select', 'input');
  month.setAttribute('aria-label', 'Month');
  day.setAttribute('aria-label', 'Day');
  month.dataset.autofocus = '';
  month.append(new Option('Month', ''));
  monthNames.forEach((name, index) => month.append(new Option(name, String(index + 1).padStart(2, '0'))));
  const fillDays = () => {
    const keep = day.value;
    const max = month.value ? daysInMonth[Number(month.value) - 1] : 31;
    day.replaceChildren(new Option('Day', ''));
    for (let index = 1; index <= max; index += 1) day.append(new Option(String(index), String(index).padStart(2, '0')));
    if (keep && Number(keep) <= max) day.value = keep;
  };
  if (current) month.value = current[1];
  fillDays();
  if (current) day.value = current[2];
  month.addEventListener('change', fillDays);

  const row = make('div', 'field-pair');
  row.append(month, day);
  // N5: no year is ever asked for or stored.
  const note = make('p', 'field-hint', 'Month and day only. Your card never shows the date; on the day it shows "🍰 B-DAY TODAY!!".');
  const clear = make('button', 'button button-outline', 'Clear');
  clear.type = 'button';
  clear.addEventListener('click', () => {
    profile.values.birthday = '';
    closeSheet();
  });
  openSheet('Birthday', [row, note], sheetFooter('Done', () => {
    profile.values.birthday = month.value && day.value ? `${month.value}-${day.value}` : '';
    setError('birthday', null);
    closeSheet();
  }, clear), returnTo);
}

// Major is free text; the list only suggests (decisions.md, 2026-11-05).
function openMajorSheet(returnTo) {
  const input = make('input', 'input');
  input.value = profile.values.major;
  input.placeholder = 'Type your major';
  input.maxLength = 60;
  input.setAttribute('aria-label', 'Major');
  input.dataset.autofocus = '';
  const list = make('div', 'sheet-options sheet-options-1');
  const drawSuggestions = () => {
    const typed = input.value.trim().toLowerCase();
    const matches = profile.options.major_suggestions.filter((major) => major.toLowerCase().includes(typed));
    list.replaceChildren(...matches.map((major) => {
      const button = make('button', 'sheet-option', major);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(profile.values.major === major));
      button.addEventListener('click', () => {
        profile.values.major = major;
        setError('major', null);
        closeSheet();
      });
      return button;
    }));
  };
  input.addEventListener('input', drawSuggestions);
  drawSuggestions();
  const save = () => {
    profile.values.major = input.value.trim();
    if (profile.values.major) setError('major', null);
    closeSheet();
  };
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') save();
  });
  openSheet('Major', [input, make('p', 'sheet-subtitle', 'Suggestions'), list], sheetFooter('Done', save), returnTo);
}

// R5, N8: questions from prompts.md, each used once; answers stop at 150 characters.
function openPromptSheet(index, returnTo) {
  const prompts = profile.values.prompts;
  const existing = prompts[index];
  const maxLength = profile.options.max_answer_length;
  const usedElsewhere = new Set(prompts.filter((_, other) => other !== index).map((prompt) => prompt.question));
  let question = existing?.question ?? '';

  const answer = make('textarea', 'input prompt-answer-input');
  answer.maxLength = maxLength;
  answer.rows = 4;
  answer.value = existing?.answer ?? '';
  answer.setAttribute('aria-label', 'Your answer');
  const counter = make('p', 'answer-counter');
  counter.setAttribute('aria-live', 'polite');
  const drawCounter = () => {
    counter.textContent = `${answer.value.length}/${maxLength}`;
    counter.classList.toggle('is-full', answer.value.length >= maxLength);
  };
  answer.addEventListener('input', drawCounter);
  drawCounter();

  const chosen = make('p', 'prompt-chosen', question || 'Pick a prompt below, then answer it.');
  const groups = make('div', 'prompt-groups');
  for (const group of profile.options.prompt_groups) {
    groups.append(make('h3', 'sheet-subtitle', group.name));
    const list = make('div', 'sheet-options sheet-options-1');
    list.setAttribute('role', 'radiogroup');
    list.setAttribute('aria-label', group.name);
    for (const item of group.items) {
      const button = make('button', 'sheet-option', item);
      button.type = 'button';
      button.setAttribute('role', 'radio');
      button.setAttribute('aria-checked', String(item === question));
      // Already-used prompts stay visible but greyed out (design.md, Screen 2).
      if (usedElsewhere.has(item)) {
        button.disabled = true;
        button.setAttribute('aria-label', `${item} (already used)`);
      }
      button.addEventListener('click', () => {
        question = item;
        chosen.textContent = item;
        for (const other of $$('.prompt-groups .sheet-option', sheetLayer())) other.setAttribute('aria-checked', String(other === button));
        answer.focus();
      });
      list.append(button);
    }
    groups.append(list);
  }
  if (question) answer.dataset.autofocus = '';

  const save = () => {
    if (!question) {
      chosen.classList.add('is-invalid');
      chosen.textContent = 'Pick a prompt first.';
      return;
    }
    const text = answer.value.trim().slice(0, maxLength);
    if (!text) {
      answer.setAttribute('aria-invalid', 'true');
      answer.focus();
      return;
    }
    prompts[index] = { question, answer: text };
    setError('prompts', null);
    closeSheet();
  };
  let remove = null;
  if (existing) {
    remove = make('button', 'button button-outline', 'Remove');
    remove.type = 'button';
    remove.addEventListener('click', () => {
      prompts.splice(index, 1);
      closeSheet();
    });
  }
  openSheet(existing ? 'Edit prompt' : 'Add a prompt', [chosen, answer, counter, groups], sheetFooter('Save prompt', save, remove), returnTo);
}

// ---------- Screen 2: the Interests picker ----------

const interestPicker = { picks: [], returnFocus: null };

function pickerScreen() {
  return $('[data-interest-picker]');
}

// Figma words the categories with "and"; the tags themselves are stored exactly as in interests.md.
function categoryLabel(name) {
  return name.replace(' & ', ' and ');
}

function openInterestPicker(returnTo) {
  interestPicker.picks = [...profile.values.interest_tags];
  interestPicker.returnFocus = returnTo;
  pickerScreen().hidden = false;
  document.body.classList.add('has-modal');
  renderInterestPicker();
  $('.picker-close', pickerScreen()).focus({ preventScroll: true });
}

function closeInterestPicker(keep) {
  if (keep) {
    profile.values.interest_tags = [...interestPicker.picks];
    setError('interest_tags', null);
  }
  pickerScreen().hidden = true;
  pickerScreen().replaceChildren();
  document.body.classList.remove('has-modal');
  updateForm();
  const key = interestPicker.returnFocus?.dataset?.key;
  (key ? $(`[data-key="${CSS.escape(key)}"]`, profileScroll()) : interestPicker.returnFocus)?.focus?.({ preventScroll: true });
}

// Drawn once when it opens. A tap then changes only what it must: redrawing the whole list on every tap
// made it jump on iPhones, where the browser does not hold the reader's place by itself.
function renderInterestPicker() {
  const screen = pickerScreen();

  const head = make('div', 'picker-head');
  const close = make('button', 'picker-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close without saving');
  close.append(icon('icon-close'));
  close.addEventListener('click', () => closeInterestPicker(false));
  const title = make('h2', 'picker-title', 'Your interests');
  title.id = 'interest-picker-title';
  head.append(close, title, make('span', 'card-count'));

  const body = make('div', 'picker-body');
  body.append(spotIllustration('picker'));
  body.append(make('p', 'picker-lead', 'Pick up to 8. They help you find your kind of people.'));
  const pickSection = make('section', 'picker-section');
  pickSection.append(make('h3', 'picker-subtitle', 'Your picks'), make('div', 'pill-row picker-picks'));
  body.append(pickSection);

  for (const group of profile.options.interest_groups) {
    const section = make('section', 'picker-section');
    section.append(make('h3', 'picker-subtitle', categoryLabel(group.name)));
    const row = make('div', 'pill-row');
    for (const tag of group.items) {
      const button = make('button', 'tag-option');
      button.type = 'button';
      button.dataset.tag = tag;
      const text = make('span', 'tag-text', tag);
      // styles.css keeps room for the bold version of the same words, so picking never widens the chip.
      text.dataset.text = tag;
      button.append(text, make('span', 'tag-mark'));
      button.addEventListener('click', () => toggleInterest(tag, button));
      row.append(button);
    }
    section.append(row);
    body.append(section);
  }

  // In the footer and always there, so reaching 8 pushes nothing and is seen from anywhere in the list.
  const status = make('p', 'picker-status');
  status.setAttribute('role', 'status');
  const foot = make('div', 'picker-foot');
  const done = make('button', 'button button-primary', 'Done');
  done.type = 'button';
  done.addEventListener('click', () => closeInterestPicker(true));
  foot.append(status, done);

  screen.replaceChildren(head, body, foot);
  updateInterestPicker();
}

function updateInterestPicker() {
  const screen = pickerScreen();
  const max = profile.options.max_interests;
  const { picks } = interestPicker;
  const full = picks.length >= max;

  const count = $('.card-count', screen);
  count.textContent = `${picks.length}/${max}`;
  count.setAttribute('aria-label', `${picks.length} of ${max} picked`);
  const status = $('.picker-status', screen);
  status.textContent = full ? profileMessages.interestsFull : `You can pick ${max - picks.length} more.`;
  status.classList.toggle('is-full', full);

  const row = $('.picker-picks', screen);
  row.replaceChildren(...picks.map((tag) => {
    const chip = make('button', 'pill pill-interest pick-chip', tag);
    chip.type = 'button';
    chip.setAttribute('aria-label', `Remove ${tag}`);
    chip.addEventListener('click', () => toggleInterest(tag, chip));
    return chip;
  }));
  if (picks.length === 0) row.append(make('p', 'field-hint', 'Nothing picked yet.'));
  // The row only ever grows while the picker is open, so removing a pick never pulls the list up.
  row.style.minHeight = `${row.offsetHeight}px`;

  for (const button of $$('.tag-option', screen)) {
    const picked = picks.includes(button.dataset.tag);
    const dimmed = full && !picked;
    button.classList.toggle('is-picked', picked);
    button.setAttribute('aria-pressed', String(picked));
    // At 8 the rest dim; they stay focusable so the note in the footer explains why nothing happens.
    button.classList.toggle('is-dimmed', dimmed);
    if (dimmed) button.setAttribute('aria-disabled', 'true');
    else button.removeAttribute('aria-disabled');
    $('.tag-mark', button).textContent = picked ? '✓' : '+';
  }
}

function toggleInterest(tag, tapped) {
  const { picks } = interestPicker;
  const at = picks.indexOf(tag);
  if (at < 0 && picks.length >= profile.options.max_interests) return;
  const body = $('.picker-body', pickerScreen());
  const hadFocus = document.activeElement === tapped;
  const before = tapped.getBoundingClientRect().top;

  if (at >= 0) picks.splice(at, 1);
  else picks.push(tag);
  updateInterestPicker();

  if (tapped.isConnected) {
    // "Your picks" sits above the list and can gain a line, so the list scrolls by exactly as much.
    body.scrollTop += tapped.getBoundingClientRect().top - before;
  } else if (hadFocus) {
    $$('.tag-option', body).find((button) => button.dataset.tag === tag)?.focus({ preventScroll: true });
  }
}

// ---------- Screen 2: saving ----------

// The server stores the extra photos without gaps, so removing one moves the later ones down a place.
// A { keep } pointer to a moved photo would be wrong if this save had to be sent twice, so a photo that
// is about to move is sent whole.
function photosToSend() {
  let place = 0;
  return Promise.all(profile.photos.map(async (photo, frame) => {
    if (photo?.state !== 'ready') return null;
    if (frame > 0) place += 1;
    const { keep } = photo.data;
    if (keep === undefined || keep === 'main' || keep === place) return photo.data;
    return readAsDataUrl(await storedSource(photo));
  }));
}

async function profilePayload() {
  const v = profile.values;
  return {
    first_name: v.first_name.trim(),
    last_name: v.last_name.trim(),
    major: v.major.trim(),
    academic_year: v.academic_year,
    gender: v.gender,
    gender_preference: v.gender_preference,
    buddy_preference: v.buddy_preference,
    whatsapp_number: `962${v.whatsapp_local}`,
    birthday: v.birthday || null,
    mbti: v.mbti || null,
    favourite_spot: v.favourite_spot || null,
    instagram_handle: v.instagram_handle.trim() || null,
    discord_handle: v.discord_handle.trim() || null,
    x_handle: v.x_handle.trim() || null,
    prompts: answeredPrompts().map(({ question, answer }) => ({ question, answer: answer.trim() })),
    interest_tags: v.interest_tags,
    schedule_blocks: v.schedule_blocks,
    photos: await photosToSend(),
  };
}

// The same rules the server applies, only so the student sees every problem at once (R5).
function checkBeforeSave() {
  const v = profile.values;
  const errors = {};
  if (!profile.photos[0]) errors.photo_0 = profileMessages.mainPhoto;
  if (!profile.photos[1]) errors.photo_1 = profileMessages.secondPhoto;
  if (!v.first_name.trim()) errors.first_name = profileMessages.firstName;
  if (!v.last_name.trim()) errors.last_name = profileMessages.lastName;
  if (!v.gender) errors.gender = profileMessages.gender;
  else if (!v.gender_preference) errors.gender_preference = profileMessages.genderPreference;
  if (!v.major.trim()) errors.major = profileMessages.major;
  if (!v.academic_year) errors.academic_year = profileMessages.academicYear;
  if (!v.buddy_preference) errors.buddy_preference = profileMessages.buddyPreference;
  if (answeredPrompts().length === 0) errors.prompts = profileMessages.promptMissing;
  if (!whatsappComplete()) errors.whatsapp_number = profileMessages.whatsapp;
  for (const field of ['instagram_handle', 'discord_handle', 'x_handle']) {
    const handle = v[field].trim().replace(/^@+/, '');
    if (handle && !/^[A-Za-z0-9._]{2,32}$/.test(handle)) errors[field] = profileMessages.handle;
  }
  return errors;
}

function scrollToFirstProblem() {
  const first = fieldOrder.find((field) => profile.errors[field]);
  if (!first) return;
  const target = $(`[data-field="${first}"]`, profileScroll());
  if (!target) return;
  // Only the form scrolls: scrollIntoView would also move the page and push the Save header away.
  const scroll = profileScroll();
  const offset = target.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
  scroll.scrollTo({ top: scroll.scrollTop + offset - scroll.clientHeight / 3, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  $('input, button, textarea', target)?.focus({ preventScroll: true });
}

function setSaving(isSaving) {
  profile.saving = isSaving;
  const save = $('[data-profile-save]');
  if (isSaving) {
    save.disabled = true;
    save.replaceChildren(make('span', 'spinner'), 'Saving…');
  }
  profileScroll().inert = isSaving;
  for (const tab of $$('[data-profile-tab]')) tab.disabled = isSaving;
  if (!isSaving) updateProfileChrome();
}

// The proof of the checked email lasts an hour. Running out must never cost a filled-in profile.
async function checkEmailAgain() {
  const result = await requestCode(signUp.email, signUp.password);
  if (codeIsOnItsWay(result)) {
    signUp.resuming = true;
    openCodeView(result.data.resend_in);
    return;
  }
  profile.banner = { text: result.data.message || messages.network, action: { label: 'Retry', onClick: checkEmailAgain } };
  renderProfile();
}

// A save with new photos is the heaviest request in the app, and often the first one after minutes of
// filling in the form, when the phone has changed networks or the free server has gone to sleep.
// Trying again is safe: the server finishes an earlier save instead of making a second account.
const saveTimeoutMs = 90_000;
const saveWaitsMs = [2000, 5000, 10_000, 20_000, 20_000];

async function sendProfile(method, body) {
  const giveUpAt = Date.now() + 2 * 60_000;
  for (let tries = 0; ; tries += 1) {
    const result = await api('/api/profile', { method, body, timeoutMs: saveTimeoutMs });
    // An error from our own server rarely passes by waiting; no answer at all often does.
    const most = result.network ? saveWaitsMs.length : 2;
    const passing = result.network || result.status >= 500;
    if (!passing || tries >= most || Date.now() > giveUpAt || navigator.onLine === false) return result;
    $('[data-profile-save]').lastChild.textContent = 'Still saving…';
    await new Promise((resolve) => { setTimeout(resolve, saveWaitsMs[tries]); });
  }
}

async function saveProfile() {
  if (!canSave()) return;
  profile.banner = null;
  profile.errors = checkBeforeSave();
  if (Object.keys(profile.errors).length) {
    profile.tab = 'edit';
    renderProfile();
    scrollToFirstProblem();
    return;
  }

  setSaving(true);
  const firstSave = profile.mode === 'setup';
  let result;
  try {
    const body = await profilePayload();
    result = firstSave
      ? await sendProfile('POST', {
        email: signUp.email, password: signUp.password, verificationToken: signUp.verificationToken, profile: body,
      })
      : await sendProfile('PUT', { profile: body });
  } catch (error) {
    console.error('The photos could not be prepared for saving:', error);
    result = { ok: false, status: 0, network: true, data: {} };
  }
  setSaving(false);
  if (result.sessionRejected) return;

  if (result.ok && (!firstSave || saveSession(result.data.sessionToken, result.data.studentId))) {
    if (firstSave) {
      // The plain password is dropped the moment the account exists (N9).
      Object.assign(signUp, { email: '', password: '', verificationToken: '', resuming: false });
      profile.mode = 'edit';
    }
    profile.savedGender = profile.values.gender;
    profile.loadedFor = readSession();
    // From now on the server has these photos; later saves point at them instead of sending them again.
    let extra = 0;
    profile.photos = profile.photos.map((photo, frame) => {
      if (photo?.state !== 'ready') return null;
      if (frame === 0) return { ...photo, data: { keep: 'main' } };
      extra += 1;
      return { ...photo, data: { keep: extra } };
    });
    profile.tab = 'edit';
    deck.cards = [];
    // Screen 2 → Screen 3 after a save (design.md, Navigation); the deck reloads with the saved preference (R15).
    openShell('deck');
    return;
  }

  if (result.status === 400 && result.data.errors) {
    profile.errors = result.data.errors;
    if (result.data.message === profileMessages.photo) profile.banner = { text: profileMessages.photo };
    profile.tab = 'edit';
    renderProfile();
    scrollToFirstProblem();
    return;
  }
  if (result.data.error === 'email_taken') {
    profile.banner = { text: result.data.message, action: { label: 'Log in', onClick: () => goToLogIn(signUp.email) } };
  } else if (result.data.error === 'email_not_verified') {
    profile.banner = { text: result.data.message, action: { label: 'Send me a code', onClick: checkEmailAgain } };
  } else {
    profile.banner = {
      text: result.network ? profileMessages.saveUnreached : profileMessages.saveFailed,
      action: { label: 'Retry', onClick: saveProfile },
    };
  }
  profile.tab = 'edit';
  renderProfile();
  profileScroll().scrollTop = 0;
}

// ---------- Screen 2: wiring ----------

function trapFocus(event, container) {
  const focusable = $$('button:not(:disabled), a[href], input:not([type="file"]), select, textarea', container)
    .filter((element) => element.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function wireProfile() {
  $('[data-start-setup]').addEventListener('click', startSetup);
  $('[data-profile-save]').addEventListener('click', saveProfile);

  const tabs = $$('[data-profile-tab]');
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      profile.tab = tab.dataset.profileTab;
      renderProfile();
      profileScroll().scrollTop = 0;
    });
    // Arrow keys move between Edit and Preview, as in any tab list.
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const next = tabs[(tabs.indexOf(tab) + 1) % tabs.length];
      next.click();
      next.focus();
    });
  }

  const input = $('[data-photo-input]');
  input.addEventListener('change', () => {
    const [file] = input.files;
    // Cleared at once, so picking the same file again still fires a change.
    input.value = '';
    if (file) photoPicked(file);
  });

  sheetLayer().addEventListener('click', (event) => {
    if (event.target === sheetLayer()) closeSheet();
  });

  document.addEventListener('keydown', (event) => {
    if (!sheetLayer().hidden) {
      if (event.key === 'Escape') closeSheet();
      else if (event.key === 'Tab') trapFocus(event, sheetLayer());
      return;
    }
    if (!cropScreen().hidden) {
      if (event.key === 'Escape') closeCropper();
      else if (event.key === 'Tab') trapFocus(event, cropScreen());
      return;
    }
    if (!pickerScreen().hidden) {
      if (event.key === 'Escape') closeInterestPicker(false);
      else if (event.key === 'Tab') trapFocus(event, pickerScreen());
    }
  });
}

// ---------- Me tab: account menu (Log out, Delete account, Send feedback) ----------

const account = { config: null };

// The feedback link comes from FEEDBACK_URL on the server; until it is set, the row stays hidden.
async function loadAccountConfig() {
  if (account.config) return account.config;
  const result = await api('/api/config');
  if (result.ok) account.config = result.data;
  return result.data ?? {};
}

// Everything this browser held for the student goes, so the next person on it starts clean.
function forgetLocalAccount() {
  clearSession();
  deck.cards = [];
  Object.assign(profile, {
    mode: 'edit', tab: 'edit', status: 'idle', saving: false, values: emptyProfileValues(),
    photos: Array(photoFrames).fill(null), savedGender: '', errors: {}, banner: null, loadedFor: null,
  });
  setBuddyCount(0);
  $('[data-buddies-content]').replaceChildren();
}

function logOut() {
  closeSheet();
  forgetLocalAccount();
  showView('welcome');
}

function accountRow(label, className = '') {
  const button = make('button', `sheet-option account-row ${className}`.trim(), label);
  button.type = 'button';
  return button;
}

async function openAccountMenu() {
  const returnTo = $('[data-account-menu]');
  const list = make('div', 'sheet-options');

  const feedback = make('a', 'sheet-option account-row', 'Send feedback / Report a bug');
  feedback.target = '_blank';
  feedback.rel = 'noopener noreferrer';
  feedback.hidden = true;

  const logOutRow = accountRow('Log out');
  logOutRow.dataset.autofocus = '';
  logOutRow.addEventListener('click', logOut);

  const deleteRow = accountRow('Delete account', 'account-row-danger');
  deleteRow.addEventListener('click', () => openDeleteSheet(returnTo));

  list.append(feedback, logOutRow, deleteRow);
  openSheet('Account', list, null, returnTo);

  const config = await loadAccountConfig();
  if (config.feedback_url) {
    feedback.href = config.feedback_url;
    feedback.hidden = false;
  }
}

function openDeleteSheet(returnTo) {
  const intro = make('p', 'account-warning',
    "This permanently deletes your profile, photos, swipes and buddies. Your buddies won't see your details anymore. Safety reports are kept. This can't be undone.");

  const field = make('div', 'field');
  const label = make('label', 'field-label', 'Enter your Campus Buddy password to confirm');
  label.htmlFor = 'delete-password';
  const input = make('input', 'input');
  input.id = 'delete-password';
  input.type = 'password';
  input.autocomplete = 'current-password';
  input.dataset.autofocus = '';
  field.append(label, input);

  const banner = make('div', 'banner');
  banner.setAttribute('role', 'alert');
  banner.hidden = true;

  const cancel = make('button', 'button button-outline', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', closeSheet);

  const footer = sheetFooter('Delete my account', () => send(), cancel);
  const confirm = footer.lastElementChild;
  confirm.classList.replace('button-primary', 'button-danger');
  confirm.disabled = true;
  input.addEventListener('input', () => {
    confirm.disabled = !input.value;
    markInvalid(input, false);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && input.value) send();
  });

  async function send() {
    if (confirm.disabled) return;
    clearBanner(banner);
    confirm.disabled = true;
    cancel.disabled = true;
    confirm.replaceChildren('Deleting…');

    const result = await api('/api/account/delete', { method: 'POST', body: { password: input.value } });
    if (result.sessionRejected) return;

    if (result.ok) {
      closeSheet();
      forgetLocalAccount();
      showView('welcome');
      return;
    }
    confirm.replaceChildren('Delete my account');
    cancel.disabled = false;
    if (result.data.error === 'wrong_password') {
      input.value = '';
      markInvalid(input, true);
      setBanner(banner, result.data.message);
      input.focus();
      return;
    }
    confirm.disabled = !input.value;
    setBanner(banner, result.data.message || messages.network);
  }

  openSheet('Delete account?', [intro, field, banner], footer, returnTo);
}

function wireAccountMenu() {
  $('[data-account-menu]').addEventListener('click', openAccountMenu);
}

// ---------- Start ----------

function start() {
  wireNavigation();
  wirePasswordEyes();
  wireSignUp();
  wireCode();
  wireLogIn();
  wireTabs();
  wireSwipeButtons();
  wireMatchModal();
  wireProfile();

  wireAccountMenu();

  try {
    window.localStorage.removeItem(oldSessionKey);
  } catch (error) {
    console.error('Could not clear the old session:', error);
  }

  // A stored token goes straight to the deck; the deck route itself rejects a token it does not know,
  // which clears LocalStorage and returns to Screen 1.
  if (readSession()) openShell('deck');
  else showView('welcome');
}

start();
