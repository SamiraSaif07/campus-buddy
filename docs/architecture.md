# Architecture

The application implements a mobile-first, three-tier web architecture optimized for a solo developer workflow, where the client browser interacts exclusively with a unified Node/Express server application.

## 1. Data Routing Map
* Layer 1: Client Browser Viewport (HTML5 / Vanilla JavaScript Asset Layer)
* Layer 2: Web Server Router (Node.js / Express API Coordinator)
* Layer 3: Relational Database Storage (PostgreSQL Persistent Data Store)

## 2. Layer Responsibilities & System Boundaries

### A. The Client Browser (Frontend Viewport Layout)
* **Core Responsibilities:**
  * Extracts the cryptographically random student `id` text token from LocalStorage (`{"asu_matcher_student_id": "STU_9f2c41ab7d03e6b8"}`) on network actions for session persistence.
  * Manages the Screen 1 views (welcome, sign-up, code, verified, log-in) in frontend state. Whether a code is right is decided by the server only (R2).
  * Holds the sign-up email, the plain password and the token that proves the checked email in memory only until the first Save Profile; never writes them to LocalStorage.
  * Opens the phone gallery for each photo frame, lets the student frame the photo (the maths is in `/public/photo-crop.js`), and shrinks the framed part with the browser's Canvas API (longest side about 800 px, WebP or JPEG, aiming for 40–60 KB) before sending it. No image library is used.
  * Renders the scrollable card (deck, Screen 2 Preview and Screen 4 "See their card") from card data the server sent (for the Screen 2 Preview tab, from the form's current values, so it works before the first save), loading each photo from the photo route.
* **Not Allowed To Do (Browser Boundaries):**
  * The browser is strictly forbidden from querying or communicating with the database layer directly.
  * The browser never calculates the daily exploration cap count, checks for mutual matching conditions, applies the gender filter, or evaluates schedule overlap metrics. It only displays what the server returns.

### B. The Web Server (Node/Express API Coordinator)
* **Core Responsibilities:**
  * Serves the static HTML/CSS/JS frontend files directly to the client from a unified public folder asset layer, eliminating complex cross-domain hosting dependencies.
  * **The Session Check:** Validates incoming student `id` tokens against existing database rows to accept returning user connections.
  * **Photo Check (R3, N6):** Accepts a photo only if it is a WebP or JPEG data URL of at most 100 KB, so a browser that skips the shrinking step cannot store large files.
  * **Photo Route:** Serves each stored photo by student `id` and slot with cache headers, so deck responses stay small and photos load one by one.
  * **Sign-Up and Log-In (R1, R2, R12, N9):** Enforces the digits-only `@students.asu.edu.jo` email rule, rejects sign-up for an email that already has a Student row, sends and checks the 6-digit email code (`/server/helpers/email-code.js`), refuses the first profile save without the token a right code returns, hashes the password with `crypto.scrypt` on the first profile save, and on log-in compares the password with `password_hash` and returns the student's `id`, answering "Incorrect email or password." for both an unknown email and a wrong password.
  * **Email Sending (R2):** `/server/helpers/send-email.js` is the only file that talks to Brevo, through its REST API with Node's built-in `fetch`. It reads `BREVO_API_KEY` and `EMAIL_FROM` from `.env`. Brevo's answers are logged, never shown to the student, and codes are never logged.
  * **Profile Form Validation (R5, N8):** Rejects saves if any of the 11 required inputs are missing, if the WhatsApp number is not `962` plus exactly 9 digits, if a prompt is not in `prompts.md`, is used twice, or has an answer over 150 characters, or if an interest tag is not in `interests.md`, is repeated, or there are more than 8.
  * **Deck Retrieval Layer (R7, R8, R15):** Pulls candidate datasets by filtering out the active user's own profile, anyone they have already swiped, and anyone excluded by the mutual gender filter, dynamic sorting by schedule block overlap at runtime, checking the daily cap first (cap reached wins even when the deck is also empty), building each card's `shared_blocks` so the browser never computes overlap, including `buddy_count` in every deck response, and returning an empty-deck signal payload so the client browser can draw the Deck Exhausted view state if availability hits zero under the cap.
  * **Match Evaluation Engine (R11, R13):** Detects if opposite right-swipe entries exist between two IDs to confirm mutual matches, returning the match's contact details for the Screen 4 modal and the Screen 5 Buddies list (newest match first). Contact details and `GET /api/students/:id/card` answer only for a mutual match (the card route also for the viewer's own id) and answer 404 for anyone else, including an unknown id.
  * **Timezone Normalization (R10, N3):** Stores all data logs in UTC format. Converts timestamps dynamically to Asia/Amman time only when counting the daily cap and checking birthdays.
  * **Swipe Recording (N3, N7):** Writes the swipe operation and its corresponding daily view log row in UTC format, and rejects duplicate swipe attempts by the same student on the same target profile.
  * **Session Rejection:** An unrecognized or cleared student ID string is rejected by the server query, causing the frontend state to return the viewport to Screen 1.
* **Not Allowed To Do (Server Boundaries):**
  * The server is strictly prohibited from sending phone numbers, social handles (Instagram, Discord, X), gender, or gender preference inside Screen 3 deck card payloads, and from inlining photo data in them.
  * The server never stores or logs a plain password and never sends `password_hash` in any response (N9).

### C. The Database Layer (Isolated Persistent Storage)
* **Core Responsibilities:**
  * Safely persists and indexes records within the structural relational schemas (`students`, `daily_view_logs`, `swipes`), and keeps the short-lived sign-up codes in `email_verifications`.
  * Integrates the 20 pre-seeded student profiles and pre-liked swipe entries on initial database seeding to guarantee live matching flows on Demo Night.
* **Not Allowed To Do (Database Boundaries):**
  * The database layer contains zero hard or soft row deletion routines. All profile modifications execute as direct text string overwrites in place for solo project simplicity.