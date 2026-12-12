// Campus Buddy front end: Screen 1 (tickets 04) and Screen 3 (tickets 06 and 07).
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
};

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
  $('[data-shell-title]').textContent = tab === 'deck' ? 'Campus Buddy' : '';
  if (tab === 'deck') loadDeck();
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

function showSkeleton() {
  const card = document.createElement('div');
  card.className = 'card card-skeleton';
  card.setAttribute('aria-label', 'Loading your deck');
  card.innerHTML = `
    <div class="card-photo"></div>
    <div class="card-body">
      <div class="skeleton-bar" style="width: 70%; height: 26px"></div>
      <div class="skeleton-bar" style="width: 45%"></div>
      <div class="skeleton-bar" style="width: 60%"></div>
    </div>`;
  stage().replaceChildren(card);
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

function photoUrl(card, slot) {
  return `/api/students/${encodeURIComponent(card.id)}/photos/${slot}`;
}

// Ticket 10 adds the zig-zag, interests and free blocks below this top section.
function createCard(card) {
  const element = document.createElement('article');
  element.className = 'card';
  element.setAttribute('aria-label', `${card.first_name} ${card.last_name}`);

  const photo = document.createElement('div');
  photo.className = 'card-photo';
  const image = document.createElement('img');
  image.alt = `Photo of ${card.first_name}`;
  image.draggable = false;
  // A broken main photo must not break the card: show the first-name initial instead.
  image.addEventListener('error', () => {
    const fallback = document.createElement('div');
    fallback.className = 'card-photo-fallback';
    fallback.setAttribute('role', 'img');
    fallback.setAttribute('aria-label', `No photo for ${card.first_name}`);
    fallback.textContent = card.first_name.charAt(0).toUpperCase();
    image.replaceWith(fallback);
  });
  image.src = photoUrl(card, 'main');
  photo.append(image);

  const body = document.createElement('div');
  body.className = 'card-body';

  const name = document.createElement('h2');
  name.className = 'card-name';
  name.textContent = `${card.first_name} ${card.last_name}`;

  const pills = document.createElement('div');
  pills.className = 'pill-row';
  const overlap = document.createElement('span');
  overlap.className = card.zero_overlap ? 'pill pill-notice' : 'pill';
  overlap.textContent = overlapLabel(card);
  const buddy = document.createElement('span');
  buddy.className = 'pill';
  buddy.textContent = card.buddy_preference;
  pills.append(overlap, buddy);

  const meta = document.createElement('p');
  meta.className = 'card-meta';
  meta.textContent = `${card.major} · ${card.academic_year}`;

  body.append(name, pills, meta);
  element.append(photo, body);
  wireDrag(element);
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
    // result.data.matched opens Screen 4 once ticket 08 exists; until then the badge count is the only sign.
    deck.cards.shift();
    await showTopCard();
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

// ---------- Start ----------

function start() {
  wireNavigation();
  wirePasswordEyes();
  wireSignUp();
  wireCode();
  wireLogIn();
  wireTabs();
  wireSwipeButtons();

  // A stored id goes straight to the deck; the deck route itself rejects an id it does not know,
  // which clears LocalStorage and returns to Screen 1.
  if (readSession()) openShell('deck');
  else showView('welcome');
}

start();
