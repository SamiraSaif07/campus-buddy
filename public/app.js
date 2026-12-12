// Campus Buddy front end: Screen 1 (ticket 04), Screen 3 (tickets 06, 07 and 10),
// Screen 4 (ticket 08) and Screen 5 (ticket 09).
// The browser only shows what the server returns: no cap counting, overlap or match checks here.

const sessionKey = 'asu_matcher_student_id';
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
};

// Coral, both sages and gold (design.md, Motion).
const confettiColours = ['#E57C5A', '#BCE0D3', '#3E8E76', '#E8B54A'];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// The sign-up email and plain password live only here, in memory, until the first profile save
// (ticket 11). They are never written to LocalStorage (architecture.md, N9).
const signUp = { email: '', password: '' };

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

function saveSession(studentId) {
  try {
    window.localStorage.setItem(sessionKey, studentId);
    return true;
  } catch (error) {
    console.error('Could not save the session:', error);
    return false;
  }
}

function clearSession() {
  try {
    window.localStorage.removeItem(sessionKey);
  } catch (error) {
    console.error('Could not clear the session:', error);
  }
}

// One place for every API call, so the session header and the "session rejected" rule never drift.
async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  const studentId = readSession();
  if (studentId) headers['X-Student-Id'] = studentId;
  if (body) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch (error) {
    console.error(`Request to ${path} failed:`, error);
    return { ok: false, status: 0, network: true, data: {} };
  }

  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    console.error(`Response from ${path} was not JSON:`, error);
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

    const typedEmail = email.value.trim();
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

    setLoading(form, true, 'Checking…');
    const result = await api('/api/sign-up/check', {
      method: 'POST',
      body: { email: typedEmail, password: password.value },
    });
    setLoading(form, false);
    updateSubmit();

    if (result.ok) {
      signUp.email = result.data.email;
      signUp.password = password.value;
      prepareCodeView();
      showView('code');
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

  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 6);
    $('.code-boxes', form).classList.remove('is-invalid');
    drawCodeBoxes();
  });
  input.addEventListener('focus', drawCodeBoxes);
  input.addEventListener('blur', drawCodeBoxes);

  $('[data-resend]', form).addEventListener('click', () => {
    $('[data-resend-note]', form).hidden = false;
  });

  const send = async () => {
    clearBanner(banner);
    resendLine.hidden = true;
    setLoading(form, true, 'Verifying…');
    const result = await api('/api/sign-up/verify-code', { method: 'POST', body: { code: input.value } });
    setLoading(form, false);
    resendLine.hidden = false;

    if (result.ok) {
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

    if (result.ok && saveSession(result.data.studentId)) {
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
  if (tab === 'deck') loadDeck();
  if (tab === 'buddies') loadBuddies();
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

function showDeckMessage(text, action) {
  const box = document.createElement('div');
  box.className = 'deck-message';
  if (!action) box.append(Object.assign(document.createElement('div'), { className: 'doodle-space' }));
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

function photoUrl(card, slot) {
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
  image.addEventListener('error', () => {
    const fallback = make('div', 'card-photo-fallback', card.first_name.charAt(0).toUpperCase());
    fallback.setAttribute('role', 'img');
    fallback.setAttribute('aria-label', `No photo for ${card.first_name}`);
    image.replaceWith(fallback);
  });
  image.src = photoUrl(card, 'main');
  photo.append(image);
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
  pills.append(overlap, make('span', 'pill pill-soft', buddyPreferenceLabel(card.buddy_preference)));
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
  if (slot >= (card.photo_count ?? 1)) return placeholderTile(shape);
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
    const spot = make('span', 'pill pill-spot');
    spot.append(make('span', 'pill-label', 'Favourite ASU spot'), document.createTextNode(card.favourite_spot));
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
function createCard(card, { swipeable = true } = {}) {
  const element = make('article', 'card');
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
    avatar(readSession(), 'You', viewerInitial, 'hero-you'),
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

async function renderMatchCard() {
  const request = ++match.request;
  const page = make('div', 'modal-page modal-card-page');
  const back = make('button', 'button button-outline button-small modal-back');
  back.type = 'button';
  back.append(icon('icon-back', 'button-icon'), make('span', '', 'Back'));
  back.addEventListener('click', () => {
    match.request += 1;
    if (match.details) renderMatchMain('full', match.details);
    else loadMatchDetails();
  });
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
    const focusable = $$('button:not(:disabled), a[href]', modal());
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

  // A stored id goes straight to the deck; the deck route itself rejects an id it does not know,
  // which clears LocalStorage and returns to Screen 1.
  if (readSession()) openShell('deck');
  else showView('welcome');
}

start();
