# Decisions

## 2026-10-22 — Staging Dropped and Squash-Merge Adopted (`workflow.md`)
* **Context:** A solo developer cannot have a second reviewer approve PRs, and a separate staging environment adds hosting setup and upkeep with no team to use it.
* **Decision:** Drop the staging environment and keep only `dev` and `production`. Integrate every PR with Squash and Merge after a manual diff review in VS Code for leaked secrets.
* **Rejection:** Rejected a `staging` environment.
* **Consequence:** `main` history has one commit per feature or fix, and production deploys only from Git release tags.

## 2026-11-05 — Re-introduction of Profile Photos via URL Pointers
Superseded on 2026-11-19 by "Photos from the Phone Gallery Replace URLs".
* **Context:** The initial project brief marked all image file uploads out-of-scope to adhere to strict zero-cost hosting limitations. However, a platonic matching deck lacks critical visual context and human connection without profile images.
* **Decision:** Re-introduce a main profile photo and up to 4 auxiliary mood photos into the profile suite.
* **Rejection:** Rejected direct binary image file uploads, asset payload handling, and custom cloud file hosting infrastructure.
* **Consequence:** Students will paste a text-string public image link URL into the profile manager. The application stores and renders this strictly as a standard text string data type, preserving a zero-cost infrastructure footprint.

## 2026-11-05 — Consolidation of Daily Cap Reset Logic
* **Context:** The old cap and reset requirements, now N3, featured overlapping mechanisms for managing the daily swipe cap limit.
* **Decision:** Consolidate into a single database runtime constraint. The card query logic counts logs matching the current calendar date stamp. 
* **Rejection:** Rejected a separate daily reset requirement driven by scheduled cron jobs or backend batch reset daemons.
* **Consequence:** N3 is the only cap rule; the count starts again each Asia/Amman calendar date with no reset job.

## 2026-11-05 — Unified Passwordless Sign-In / Registration Gateway
*Superseded on 2026-11-19 by "Separate Sign-Up and Log-In with a Campus Buddy Password".*
* **Context:** Screen 1 originally only accounted for new user registration onboarding, leaving returning users blocked with no system entry point.
* **Decision:** Consolidate Registration and Sign-in into a single gateway loop on Screen 1. If an email is recognized, the system routes the user straight to Screen 3 upon successful code simulation, bypassing Screen 2.
* **Rejection:** Rejected a separate login screen and password-based sign-in.
* **Consequence:** Eliminates the need to construct password fields, encryption helpers, or independent login screen components.

## 2026-11-05 — Profile Post-Save State Management
* **Context:** A user needs a path to toggle availability or update fields post-save, but multi-tab navigation introduces out-of-scope timeline creep.
* **Decision:** Profile saving is a persistent state override. Screen 3 will include a top navigation button to return to Screen 2 to toggle fields or schedule blocks. Editing profiles after submission is officially in scope via a persistent navigation button.
* **Rejection:** Rejected multi-tab navigation.
* **Consequence:** Screen 3 has a persistent navigation button back to Screen 2, and any edited photo URL re-runs the R3 check.

## 2026-11-05 — Vision Photo Check Stays Simulated
Superseded by the 2026-11-05 server-side URL check entry.
* **Context:** R3 requires every submitted or edited photo URL to pass a Vision validation check before save. A real vision API (e.g., Gemini Flash) costs money per call and needs an API key, which breaks the zero-cost constraint.
* **Decision:** Keep the Vision check simulated: it returns a `pass` or `fail` status and a rejection reason modeled on Gemini Flash, with no paid API call.
* **Rejection:** Rejected integrating a live paid vision API.
* **Consequence:** R3 and R4 (3-strike limiter) stay fully demonstrable at zero cost. Real image moderation is deferred to post-MVP, and Risk 5 (external images changing after save) remains open.

## 2026-11-05 — Buddy Preference Became Required
* **Context:** Buddy Preference (Study, Hangout, or Both) drives the R8 zero-overlap rule.
* **Decision:** Make Buddy Preference a required profile input in R5.
* **Rejection:** Rejected keeping it optional.
* **Consequence:** Every card shows a stated intent, R8 can rely on the field always being present, and the profile cannot save without it.

## 2026-11-05 — Deck Filtering by Landmark or Buddy Preference Killed
* **Context:** The original `brief.md` promised filtering by landmark and buddy preference, but no requirement covered it.
* **Decision:** No deck filters. The deck is ordered only by R7 hierarchical sorting (overlap score, then random tie-breaker); landmark and buddy preference are displayed on the card, not used to filter.
* **Rejection:** Rejected landmark filters, buddy preference filters, and a general filter panel.
* **Consequence:** One query path to build and test. Filtering is listed as out of scope in `brief.md`.

## 2026-11-05 — Social Handles Limited to Instagram and Discord
*Superseded on 2026-11-19 by "X (Twitter) Added to Socials".*
* **Context:** The profile needed optional social links revealed after a mutual match.
* **Decision:** Collect and display only Instagram and Discord handles, alongside the required WhatsApp number.
* **Rejection:** Killed Twitter (X) and rejected any other social platforms.
* **Consequence:** R5, R11, and N4 cover exactly two optional handles. Other platforms are out of scope in `brief.md`.

## 2026-11-05 — Matches Drawer Added
Superseded by the 2026-11-19 History Buddies screen entry.
* **Context:** The Match Revealed screen (Screen 4) shows contact details only once, at the moment of the match. After leaving it, a user had no way to reach an earlier match again, and nothing was reachable once the daily cap hit.
* **Decision:** Add a toggleable Matches Drawer on Screen 3 (R13) that lists every mutual match's first name with a WhatsApp action button, available even after the daily cap is reached.
* **Rejection:** Rejected a separate Matches screen or tab.
* **Consequence:** Mutual matches must be stored persistently, and N4 releases contact details through both R11 and R13.

## 2026-11-05 — Risk 7 (Shared Mock Code) Accepted
Superseded on 2026-12-19 by "Real Email Codes Replace the Shared Code".
* **Context:** R2 uses a single shared 6-digit mock code for all accounts to avoid building an SMTP verification server. Anyone who knows a peer's ASU email could sign in as them and view their matches' WhatsApp links.
* **Decision:** Accept the risk for the MVP and Demo Night prototype, and record it as Risk 7 in `brief.md`.
* **Rejection:** Rejected building live SMTP email verification within the 8-week window.
* **Consequence:** The sign-in gate is a format check plus a simulated code, not real identity verification. Docs describe it as an ASU-email-gated sign-in, not a verified identity. Real closed-loop verification is post-MVP.

## 2026-11-05 — Name Split into First and Last Name
*The split stands; withholding the last name is superseded on 2026-11-19 by "Full Name on the Card".*
* **Context:** Cards show only a first name and N4 withholds last names until a mutual match, but the profile stored a single full name.
* **Decision:** Store `first_name` and `last_name` as separate required fields.
* **Rejection:** Rejected deriving the first name from a single full-name field, which breaks on multi-part names.
* **Consequence:** R5 now has seven required inputs. R11 and Screen 4 show first and last name.

## 2026-11-05 — Verification Status Not Stored
*The flag stays out; keeping verification in frontend state is superseded on 2026-12-19 by "Real Email Codes Replace the Shared Code".*
* **Context:** A draft data model stored an `is_verified` flag, while R2 holds verification in local frontend state. Every stored account has already passed the shared code, so the flag would always be `true`.
* **Decision:** Remove `is_verified` from the data model.
* **Rejection:** Rejected moving verification status into the database.
* **Consequence:** Verification remains local frontend state only (R2), consistent with Risk 7.

## 2026-11-05 — Birthday Stored as Month and Day Only
* **Context:** R10 needs only the day and month, and N5 forbids displaying a birth year or age.
* **Decision:** Store the optional birthday as `MM-DD`. No year is collected.
* **Rejection:** Rejected storing a full date of birth.
* **Consequence:** The app holds no data from which age can be derived. N5 is satisfied by design.

## 2026-11-05 — WhatsApp Number in International Format
* **Context:** The R11 click-to-open WhatsApp link only works with a number in international format.
* **Decision:** Store the WhatsApp number as digits only in international format (e.g., `9627XXXXXXXX`).
* **Rejection:** Rejected accepting numbers in any format.
* **Consequence:** R5 rejects a save with a malformed number, and every revealed WhatsApp link works.

## 2026-11-05 — Views Logged at Swipe Time, in UTC
* **Context:** If a view were logged when a card is shown, refreshing the page would use up the daily cap.
* **Decision:** Write a `daily_view_logs` row only when a card is swiped, left or right. Store all timestamps in UTC and convert to Asia/Amman only when counting for N3.
* **Rejection:** Rejected logging views when a card is displayed, and rejected storing local-time timestamps.
* **Consequence:** The daily count equals the number of swipes made that Asia/Amman calendar day.

## 2026-11-05 — One Swipe per Profile and a Deck Exhausted State
* **Context:** Without exclusions, the same profiles would return to the deck, and duplicate swipes would break the mutual-match check. With 20 seeded profiles and 15 cards a day, the deck can run out by day two.
* **Decision:** A student can swipe a given profile at most once (N7). The deck excludes the student's own profile and every profile already swiped (R7). When none remain, Screen 3 shows a Deck Exhausted state, separate from Daily Cap Reached.
* **Rejection:** Rejected recycling already-swiped profiles back into the deck.
* **Consequence:** Each pair has at most one swipe in each direction, so a match is exactly two opposite `like` swipes.

## 2026-11-05 — Overlap Score Computed, Not Stored
* **Context:** The deck is sorted by schedule overlap (R7), which depends on two students' current schedules.
* **Decision:** Calculate the Overlap Score at query time from the two `schedule_blocks` arrays.
* **Rejection:** Rejected storing the score as a column.
* **Consequence:** Schedule edits take effect immediately, with no stored score to keep in sync.

## 2026-11-05 — Demo Seed Includes Pre-Liked Swipes
* **Context:** Seeded profiles never swipe on their own, so without seeded likes no mutual match could happen live on Demo Night.
* **Decision:** The N2 seed includes `swipes` rows in which selected mock profiles have already liked the demo account.
* **Rejection:** Rejected a seed with profiles only, which cannot produce a live match.
* **Consequence:** A right-swipe on a pre-liking profile triggers the Match Revealed screen live.

## 2026-11-05 — No Account Deletion
* **Context:** The data model never deletes rows; profile edits overwrite fields in place.
* **Decision:** Students cannot delete their account or remove their phone number in the MVP.
* **Rejection:** Rejected building account deletion or data-removal flows.
* **Consequence:** Simpler for a solo 8-week build. Listed as out of scope in `brief.md`.

## 2026-11-05 — Random, Unguessable Student IDs
* **Context:** The browser session stores the student's `id` in LocalStorage. Sequential IDs such as `STU_00001` would let anyone guess another student's ID and use it as a session.
* **Decision:** Student `id` values are cryptographically random alphanumeric strings with the prefix `STU_`, never sequential.
* **Rejection:** Rejected sequential or predictable IDs.
* **Consequence:** Guessing another student's session is impractical. Copying a known ID into LocalStorage still works, which is accepted under Risk 7.

## 2026-11-05 — Risk 7 Widened to Cover LocalStorage Sessions
* **Context:** The session is the student's `id` stored in browser LocalStorage, so anyone who obtains an ID can paste it in and act as that student, in addition to the shared-code risk already accepted.
* **Decision:** Rename Risk 7 to "Mock Security & LocalStorage Vulnerability" in `brief.md` and accept both holes as a prototype limitation.
* **Rejection:** Rejected building signed or server-issued session tokens within the 8-week window.
* **Consequence:** Random IDs reduce the risk but do not remove it. Real session security is post-MVP.

## 2026-11-05 — Major Is Free Text with Offline Suggestions
*The R8 comparison is superseded on 2026-12-02 by "R8 Shows the Notice for Every Zero-Overlap Card"; major is now display-only.*
* **Context:** A fixed majors list would need to cover every ASU program exactly and would block students whose major is missing.
* **Decision:** Major is an open free-text field. The input offers suggestions from a hardcoded frontend array with no server lookup. R8 compares majors case-insensitively with surrounding whitespace trimmed.
* **Rejection:** Rejected a fixed majors dropdown and rejected server-side suggestions drawn from existing profiles.
* **Consequence:** Spellings that differ beyond case and spacing (e.g., "CS" vs. "Computer Science") do not match in R8. The suggestions steer students toward common spellings.

## 2026-11-05 — "Fifth Year+" Added to Academic Years
* **Context:** Some ASU programs, such as engineering and pharmacy, run longer than four years.
* **Decision:** The Academic Years list is First Year through Fourth Year plus "Fifth Year+".
* **Rejection:** Rejected a four-year-only list.
* **Consequence:** Students in longer programs can state their year accurately.

## 2026-11-05 — Moved Vision Check to Server as URL Format Check
*Superseded on 2026-11-19 by "Photos from the Phone Gallery Replace URLs".*
* **Context:** A real image model needs a paid cloud API key, and a check that runs only in the browser can be skipped by overriding a client-side flag from the browser console.
* **Decision:** The simulated Vision check is a server-side check of the URL text only: it must use `https` and end in `.jpg`, `.jpeg`, `.png`, or `.webp`. It never inspects the image and returns a specific rejection reason.
* **Rejection:** Rejected a client-side check, and rejected a real image model.
* **Consequence:** The browser cannot skip the check, but the R4 3-strike lockout stays in the browser and resets on refresh, as accepted in `architecture.md`.

## 2026-11-05 — Stack Chosen
* **Context:** The architecture needed concrete tools that fit a solo 8-week build and a zero-cost budget.
* **Decision:** Vanilla HTML/CSS/JS frontend, Node + Express backend serving the frontend and API from one Render free web service, PostgreSQL on Neon's free plan with a separate Neon project for dev, `pg` with parameterized queries, `dotenv`, and `node --test` for R7 and N3. Render auto-deploy is off; production deploys run through a deploy hook after a Git release tag.
* **Rejection:** Rejected React or another frontend framework, an ORM, MongoDB or Firebase, and Render's free Postgres (expires after 30 days, deleted 14 days later).
* **Consequence:** No build step and one deploy target. The Render cold start is recorded as Risk 8 in `brief.md`. Full details and rejections are in `stack.md`.

## 2026-11-12 — Mock Verification Code Stored in `.env`
Superseded on 2026-12-19 by "Real Email Codes Replace the Shared Code".
* **Context:** R2 uses one shared 6-digit mock code, but no file said where the code lives.
* **Decision:** The code is a server-side `.env` variable, `MOCK_VERIFICATION_CODE`. It is never stored in the database.
* **Rejection:** Rejected storing the code in the database and rejected hard-coding it in source files.
* **Consequence:** `.env.example` lists `MOCK_VERIFICATION_CODE` with no value. The code can differ between dev and production.

## 2026-11-12 — Demo Account Is One of the 20 Seeded Profiles
* **Context:** `data-model.md` referred to "the demo account's `id`" without saying whether it was one of the 20 seeded profiles or an extra row.
* **Decision:** The demo account is one of the 20 seeded Students, `samira.sweidan@students.asu.edu.jo` (changed to `demo.student@students.asu.edu.jo`, then to `202400000@students.asu.edu.jo`, on 2026-11-19). Other seeded profiles hold the pre-seeded `like` swipes aimed at it.
* **Rejection:** Rejected a 21st profile outside the seed.
* **Consequence:** The database holds exactly 20 profiles, matching N2. The demo account's own deck has 19 candidates.

## 2026-11-12 — Student Row Created on First Save of Screen 2
* **Context:** If the Student row were created on Screen 1, a student who quit before saving their profile would be "recognized" next time (R12) and sent to the deck with an empty profile.
* **Decision:** The Student row and its `id` are created on the first successful save of Screen 2. Until then, the email stays in frontend state and LocalStorage stays empty.
* **Rejection:** Rejected creating the row when the code is verified on Screen 1.
* **Consequence:** Every stored Student has all seven required fields. A student who leaves before saving starts again as a new user.

## 2026-11-12 — Design Choices Accepted (`design.md`)
Three bullets are superseded on 2026-11-19: the Matches button now opens the Buddies screen, Gender is now required (only MBTI stays blank by default), and the top bar is replaced by the bottom tab bar.
* **Context:** Writing `design.md` forced decisions that no earlier file had made.
* **Decision:** Accepted all seven:
  * The Student row is created on the first save of Screen 2 (see the entry above).
  * Screen 3 has a top bar with a Matches button showing a count badge, and an Edit profile button.
  * A rejected duplicate swipe (N7) is skipped silently, with no error shown.
  * A photo URL that fails to load shows a grey box with the student's first-name initial; the rest of the card renders normally.
  * Gender and MBTI default to blank ("Prefer not to say"); MBTI is a picker of the 16 types; interest tags are typed and added with Enter (superseded on 2026-11-19 by "Curated Interest Tags").
  * The schedule grid shows a "N free blocks selected" counter.
  * The on-screen wording for empty, loading and error states is as written in `design.md`.
* **Rejection:** Rejected showing an error for a duplicate swipe, and rejected a broken-image icon in place of the initial fallback.
* **Consequence:** `design.md` is the reference for every screen ticket in `docs/tickets/`.

## 2026-11-19 — Five Screens, with the Card Flip as a State of Screen 3
*The five screens stand; the flip is superseded the same day by "Scrollable Card Replaces the Card Flip".*
* **Context:** Students needed more than the card front to decide, and the sitemap drew the extra info as its own page.
* **Decision:** Keep five screens: Gateway, Me, Deck, Match Revealed (modal), History Buddies. The extra info is the back of the same card, shown by an in-place 3D flip on Screen 3 (an instant swap with reduced motion).
* **Rejection:** Rejected a separate profile-details page or route.
* **Consequence:** One card component serves the deck, the Match Revealed modal ("See their card") and the Buddies screen. If week 6 is tight, the animation can drop to an instant swap without breaking R14.

## 2026-11-19 — History Buddies Screen Replaces the Matches Drawer
* **Context:** On 2026-11-05 a drawer was chosen over a separate matches screen. Reviewing a buddy's full profile and contact links does not fit in a drawer.
* **Decision:** Screen 5, History Buddies: a scrollable list, newest first, with photo, name and major on the left and WhatsApp/Instagram/Discord buttons on the right. Tapping a buddy reopens the Match Revealed modal. Reachable from the deck's top bar at any time.
* **Rejection:** Rejected keeping the slide-up Matches Drawer, and rejected a two-column card-and-socials layout (too cramped at phone width).
* **Consequence:** R13 now describes Screen 5. Ticket 09 builds the Buddies screen instead of the drawer.

## 2026-11-19 — Photos: 1 Main + 1 Required Extra + 2 Optional
*The counts stand; URLs and the "card back" are superseded the same day by "Photos from the Phone Gallery Replace URLs" and "Scrollable Card Replaces the Card Flip".*
* **Context:** The card back needs photos, and an empty back would look broken.
* **Decision:** Every profile has a main photo (front) and 1–3 extra photos (back); the first extra is required. Empty slots show a `#EFE9E0` placeholder so the layout keeps its shape. All remain URL strings checked by R3.
* **Rejection:** Rejected up to 4 optional mood photos, and rejected collapsing the layout when slots are empty.
* **Consequence:** `mood_photo_urls` holds 1–3 URLs. R5 counts the first extra photo as required.

## 2026-11-19 — Curated Prompts Instead of Bios; Sharespot Folders Deferred
* **Context:** Shy students need something specific to text about, and open bios invite dating-style self-promotion. Sharespot-style music, book and movie folders would need a media browser.
* **Decision:** Students answer 1–3 prompts from a list of 20 (`prompts.md`), 150 characters each, at least one required. Favourite song, book and movie are prompts in that list. No free-text "About me" field (N8).
* **Rejection:** Rejected a free-text bio, and deferred Sharespot-style media folders to v2.
* **Consequence:** New `prompts` field in `data-model.md`. Prompt answers sit on the card back.

## 2026-11-19 — Gender Required, Hidden from Cards, Same-Gender Default Filter
* **Context:** Campus Buddy must stay platonic without a moderation team.
* **Decision:** Gender is required on Screen 2 but never shown on a card. `gender_preference` defaults to the student's own gender (`Only Girls` / `Only Boys`) and can be switched to `Both`. The filter is mutual: two students see each other only if each fits the other's preference.
* **Rejection:** Rejected an opposite-gender-only option, a one-sided filter, and showing gender as a card badge.
* **Consequence:** New `gender_preference` field and R15. The demo seed needs enough same-gender profiles for the demo account's deck.

## 2026-11-19 — Anti-Dating Guardrails, and a v2 Community Flag
* **Context:** A swipe app on campus can drift into dating.
* **Decision:** Guardrails built into the product: the Screen 1 pledge ("Strictly for platonic study buddies and campus friends at ASU."), the same-gender default, no free-text bios, and cards anchored on schedule overlap, major, year, buddy preference and campus landmarks. Recorded as Risk 9 in `brief.md`.
* **Rejection:** Rejected building reporting or moderation for the MVP.
* **Consequence:** A lightweight 3-strike community flag with auto-suspension is logged as a v2 feature.

## 2026-11-19 — Visual System: Warm Cream, Coral and Sage
*The coral `#F26B3A` and the white-on-coral rule are superseded on 2026-12-02 by "Softer Coral and a Deep Sage WhatsApp Button".*
* **Context:** The app needed a friendly, campus-oriented look before Figma. Colour inspiration came from Tantan.
* **Decision:** Cream `#F7F3EE` background, white `#FFFFFF` surfaces, coral `#F26B3A` primary accent, sage `#BCE0D3` / `#4BA38A` secondary accent, charcoal `#1E1E1E` text, warm neutral `#EFE9E0` placeholders. Mobile-first at 390–420px, centered column on laptops.
* **Rejection:** Rejected copying any app's logo, mascot or screens; only the palette mood is borrowed.
* **Consequence:** White text on coral is only 3:1, so it is used only for bold labels of 19px or larger. Coral and `#4BA38A` are never body text. Details in `design.md`.

## 2026-11-19 — Demo Account Email Made Non-Personal
* **Context:** The repository is public, so the seed's demo email would be published.
* **Decision:** The demo account is `demo.student@students.asu.edu.jo`, still one of the 20 seeded profiles. (Changed to `202400000@students.asu.edu.jo` later on 2026-11-19; see "Digits-Only Student Emails".)
* **Rejection:** Rejected using a real student's address.
* **Consequence:** `data-model.md`, N2 and ticket 03 use the new address.

## 2026-11-19 — Welcome View with Two Buttons on One Flow
*The welcome view stands; the "one flow" part is superseded the same day by "Separate Sign-Up and Log-In with a Campus Buddy Password".*
* **Context:** Screen 1 opened straight onto an email field. Students expect a welcome screen that separates signing up from logging in, as Bumble does.
* **Decision:** Screen 1 starts with a welcome view: logo, name, tagline, pledge, "Sign up with university email" and "Log in". Both buttons open the same email and code steps; only the heading changes. The server still routes by email (R12): a new email goes to Screen 2, a recognized one to Screen 3, whichever button was tapped.
* **Rejection:** Rejected two separate sign-up and log-in flows with their own backend logic, and rejected copying Bumble's logo, colours or screens; only the screen structure is borrowed.
* **Consequence:** `design.md` Screen 1 has four views (welcome, email, code, verified). Ticket 04 adds the welcome view. No backend change.

## 2026-11-19 — Honest Demo Copy on the Code Step
Superseded on 2026-12-19 by "Real Email Codes Replace the Shared Code".
* **Context:** No email is sent; every student types the shared code from `MOCK_VERIFICATION_CODE` (Risk 7). "We sent a code to your email" would be untrue.
* **Decision:** The code step reads "Enter your 6-digit campus code" with the note "Demo version: use the code from the Campus Buddy team."
* **Rejection:** Rejected copy that claims a code was emailed.
* **Consequence:** When real SMTP verification arrives after the MVP, only the note and the heading change.

## 2026-11-19 — Bottom Tab Bar: Me · Deck · Buddies
* **Context:** Screen 3's top bar carried the Me and Buddies buttons, and Screen 5 needed its own back arrow. Three main destinations fit a tab bar better, within thumb reach.
* **Decision:** A bottom tab bar on Screens 2, 3 and 5: Me, Deck, Buddies (with a count badge). It is hidden on Screen 1, on the Screen 4 modal, and on Screen 2 during first-time setup.
* **Rejection:** Rejected keeping the top-bar buttons plus a back arrow on Screen 5.
* **Consequence:** Supersedes the top bar in 2026-11-12 "Design Choices Accepted" and the top-bar wording in "History Buddies Replaces the Matches Drawer" ("reachable from the deck's top bar" now means the Buddies tab). Ticket 06 builds the tab bar; tickets 09 and 11 reuse it.

## 2026-11-19 — Example Data Follows the Same-Gender Default
* **Context:** The design examples had Lina (Only Girls) seeing Omar on her deck and Omar and Ahmad on her Buddies screen, which R15 would never allow.
* **Decision:** Lina's examples are now girls: Rania Odeh (deck card and match), Yara Nasser and Huda Saleh (buddies).
* **Rejection:** Rejected switching Lina to Both, which would hide the default filter in every mockup.
* **Consequence:** `design.md` examples and the Figma mockups use the new names.

## 2026-11-19 — Separate Sign-Up and Log-In with a Campus Buddy Password
* **Context:** With one passwordless flow, a returning student had to type the shared code every time they came back on a new browser, and the Log in button had no real meaning.
* **Decision:** Screen 1 has separate sign-up and log-in views. Sign-up takes the student email and a Campus Buddy password (at least 8 characters, unrelated to the ASU portal password), then the code view. Log-in takes the email and password and skips the code. The password stays in frontend state until the first Save Profile, when the server stores it only as `password_hash` (Node's built-in `crypto.scrypt`, random salt). Both log-in failures show "Incorrect email or password." The Verified view says "You're in, ASUer." because the app does not know the student's name yet.
* **Rejection:** Rejected creating the Student row at verification with only email and password (it would need every profile field to allow blanks and a "profile finished?" check); the row is still created on the first save of Screen 2. Rejected separate messages for unknown email and wrong password, which would reveal who has an account. Rejected the `bcrypt` package (native build) in favour of built-in `crypto.scrypt`.
* **Consequence:** New `password_hash` field and N9. R2 now applies to sign-up only; R12 rewritten. Ticket 04 builds both views, ticket 11 stores the hash, tickets 01, 02 and 03 add `SEED_DEMO_PASSWORD`, the column and the demo password. A student who quits before saving their profile has no account and signs up again. Risk 7 now also covers unlimited log-in attempts.

## 2026-11-19 — Digits-Only Student Emails
* **Context:** ASU student emails are the student number, e.g. `202400000@students.asu.edu.jo`, never names.
* **Decision:** R1 accepts only digits before `@students.asu.edu.jo`, checked on the server. The demo account becomes `202400000@students.asu.edu.jo`, and every example and seeded email uses the numeric format.
* **Rejection:** Rejected accepting any text before the `@`, and rejected fixing an exact number of digits (the format could change for future intakes).
* **Consequence:** `data-model.md`, `requirements.md` (R1, N2), `brief.md`, `screens.md`, `design.md` and tickets 03 and 04 use the new address and rule.

## 2026-11-19 — v2: Real Code Delivery by Email
The upgrade logged here was built on 2026-12-19: see "Real Email Codes Replace the Shared Code".
* **Context:** The MVP uses one shared `.env` code and "Resend code" sends nothing (Risk 7).
* **Decision:** Keep the simulated code for the MVP, with honest copy: Resend shows "Demo version: the code does not change. Ask the Campus Buddy team for it." Log a v2 upgrade: an automated sender that emails a fresh, expiring one-time code to the student's ASU address.
* **Rejection:** Rejected building email delivery inside the 8-week window.
* **Consequence:** Only the code check, the note and Resend change when v2 arrives; the screens stay the same.

## 2026-11-19 — v2: Code-Verified Password Reset
* **Context:** With no reset, a student who forgets their Campus Buddy password cannot get back in.
* **Decision:** Log a v2 feature: "Forgot password?" on the log-in view reuses the code view, then lets the student set a new password. Not built in the MVP.
* **Rejection:** Rejected adding a reset ticket to the remaining build weeks.
* **Consequence:** No "Forgot password?" link in the MVP screens. Listed as out of scope in `brief.md`.

## 2026-11-19 — Photos from the Phone Gallery Replace URLs
* **Context:** Seeing Screen 2 as a mockup showed that typed photo URLs don't work on a phone: nobody has a public image link ready.
* **Decision:** Each photo frame opens the phone gallery. The browser shrinks the picture (about 800 px, WebP or JPEG, aiming for 40–60 KB) and the server accepts only a WebP or JPEG data URL of at most 100 KB. Photos are stored in Postgres as `main_photo` and `extra_photos`, served by a photo route so deck responses stay small. The 3-strike lockout (R4) is dropped: with a gallery picker the only failure is "not an image", shown inline.
* **Rejection:** Rejected keeping URL fields, rejected paid or extra image hosting (Cloudinary, S3, Firebase Storage), and rejected keeping the lockout.
* **Consequence:** R3 and N6 are rewritten and R4 is removed. Up to 4 photos of 100 KB per student means over a thousand students fit in Neon's free 0.5 GB. Risk 5 is now about storage size and moderation. Ticket 12 becomes "Photo wall and upload check". Seed photos must be illustrated avatars or photos of people who agreed, never strangers' pictures from the web.

## 2026-11-19 — Me Screen Redesign
* **Context:** The first Screen 2 mockup read like a long plain form, with none of the warmth of the deck or the welcome screen.
* **Decision:** Screen 2 gets a Save button top-right and Edit | Preview tabs (Tantan-style), a progress card, a tilted photo wall (BeFriend-style: main photo and photo 2 required, a circle and a rectangle optional), grouped white cards (Basics, Campus & schedule, Prompts, Interests, Contact & socials), doodle spots for hand-drawn illustrations (Badoo-style), and a reactive gender toggle (Female → Only Girls / Both; Male → Only Boys / Both). The "Never shown on your card" and "only shown after a mutual match" notes are removed. Contact & socials says once: "Shared with a buddy only after you both swipe right."
* **Rejection:** Rejected copying any app's logo, art or screens; only layout ideas are borrowed.
* **Consequence:** `design.md`, `screens.md` and ticket 11 describe the new layout.

## 2026-11-19 — Full Name on the Card
* **Context:** The last name was withheld until a mutual match. The project owner decided it is not sensitive: names are already public on LinkedIn.
* **Decision:** First and last name both show at the top of every card. Contact details (WhatsApp, Instagram, Discord, X) stay hidden until a mutual match.
* **Rejection:** Rejected keeping the last name hidden. Claude flagged that a full name plus favourite spot and free blocks makes a student easier to find before they agree to connect; the owner accepted that trade-off.
* **Consequence:** R9, N4, `architecture.md` and tickets 05 and 06 no longer withhold the last name.

## 2026-11-19 — X (Twitter) Added to Socials
* **Context:** Some students live on X more than on Instagram or Discord.
* **Decision:** Add an optional `x_handle`, shown with Instagram and Discord only after a mutual match.
* **Rejection:** Rejected adding more platforms.
* **Consequence:** `data-model.md`, R11, R13, N4, `brief.md` and tickets 08 and 09 include X.

## 2026-11-19 — Curated Interest Tags
* **Context:** Free-typed tags were messy and hard to match on, and other apps showed that tappable emoji tags feel friendlier.
* **Decision:** Students pick up to 8 tags from `interests.md`: 42 emoji tags in 5 categories (Study & campus, Hobbies & creative, Film & TV, Reading & books, Sports & fitness). Study & campus is written for every faculty, not only IT.
* **Rejection:** Rejected free-typed tags, and rejected food, values, travel and lifestyle categories.
* **Consequence:** New `interests.md`; `interest_tags` holds 0–8 tags from it; R5 and N8 updated. "Competitive programming" uses 🥇 so it doesn't share 🏆 with "Self-help books".

## 2026-11-19 — "Favourite ASU Spot" Replaces "Preferred ASU Landmark"
* **Context:** "Preferred ASU landmark" sounded formal.
* **Decision:** The field is `favourite_spot`, labelled "Favourite ASU spot", chosen from the ASU Spots list (same five places).
* **Rejection:** Rejected keeping the old label.
* **Consequence:** All docs use the new name.

## 2026-11-19 — Scrollable Card Replaces the Card Flip
* **Context:** None of the matching apps reviewed (Tantan, Bumble, Badoo, BeFriend) uses a flip; they all scroll, which is simpler to build and easier to use.
* **Decision:** Each card scrolls vertically inside itself. Top: main photo, full name, birthday tag, overlap pill, buddy preference, major and year. Middle: a zig-zag of the 3 extra photos and 3 prompts (photo left / prompt right, prompt left / circle photo right, photo left / prompt right), with `#EFE9E0` blocks for missing ones. Bottom: interest tags, MBTI, favourite spot, and a read-only grid of free blocks marking the ones the viewer shares. Pass (look-away face) and Connect (happy face) float over the card. The same card is used by the Screen 2 Preview tab (no buttons) and Screen 4's "See their card".
* **Rejection:** Rejected the 3D flip and its flip button, and rejected heart and ✕ icons (a heart reads as dating).
* **Consequence:** R9 and R14 rewritten; ticket 10 becomes "Scrollable card details"; the cut order now drops the free-blocks grid instead of the flip animation.

## 2026-11-19 — v2: Spotify Music Taste
* **Context:** Music taste is a big conversation starter, but connecting to Spotify needs OAuth and an external API.
* **Decision:** Log Spotify music-taste integration as a v2 feature.
* **Rejection:** Rejected building it in the MVP.
* **Consequence:** Listed as out of scope in `brief.md`.

## 2026-12-02 — Softer Coral and a Deep Sage WhatsApp Button
* **Context:** On the mockups, `#F26B3A` read as loud and harsh, especially as a full-screen backdrop.
* **Decision:** The primary accent becomes terracotta coral `#E57C5A` on every screen (logo included), always with charcoal `#1E1E1E` labels and icons (5.8:1). Open WhatsApp buttons and WhatsApp icon buttons use deep sage `#3E8E76` with white (3.9:1, bold 19px or larger, and icons only).
* **Rejection:** Rejected keeping `#F26B3A`, and rejected white text on `#E57C5A` (2.85:1 fails even the large-text minimum).
* **Consequence:** `design.md` colour table and contrast rules updated; all five screens on the design canvas recoloured.

## 2026-12-02 — Match Revealed Redesign: "Buddy Found!" and a High-Five
* **Context:** The first Screen 4 mockup had a full orange backdrop, only one photo, and the heading running behind it.
* **Decision:** Screen 4 sits on plain cream with a ✕ close button, the heading "Buddy found!" ("You & <first name>" when opened from Buddies), both students' photos (viewer higher on the left, buddy lower on the right) with a high-five between them, then the buddy's name and major, social rows (Instagram and X open the profile; Discord has a Copy button, since Discord has no public profile link from a username), a deep sage Open WhatsApp button, an outlined See their card button, and the Continue matching / Back to Buddies link. Error adds a coral "Go to Buddies" button.
* **Rejection:** Rejected "It's a match!" (dating-app wording; works against Risk 9) and rejected drawing platform logos by hand; the build uses each platform's official icon from its brand kit.
* **Consequence:** `design.md` Screen 4, `screens.md`, R11 and ticket 08 updated. The high-five is an inline SVG that can be swapped for the owner's own drawing.

## 2026-12-02 — One-Time Confetti Burst Instead of a Confetti Background
* **Context:** Static confetti drawn on the background made the modal look busy.
* **Decision:** When Screen 4 opens for a new match, `canvas-confetti` plays one burst (coral, sage, gold) for about 1.5s and clears; nothing decorative stays on screen. No burst when reopening from Buddies or with reduced motion enabled.
* **Rejection:** Rejected static confetti, and rejected Lottie or video effects as too heavy.
* **Consequence:** `stack.md` lists `canvas-confetti` as a vendored script in `/public/vendor/`; ticket 08 covers the burst.

## 2026-12-02 — Spot Illustrations on Screen 2
* **Context:** The doodle spots on Screen 2 were dashed placeholders.
* **Decision:** Three spot illustrations, centred on cream with no border: the Prompts card, the Interests card and the Interests picker header. The mockups use stickers the owner picked; they are separate image files that can be replaced.
* **Rejection:** Rejected keeping the dashed placeholders.
* **Consequence:** Before anything ships or is shown publicly, the illustrations must be the owner's own drawings or properly licensed art. The current stickers show characters from existing anime, which the public repo and Demo Night should not use without permission.


## 2026-12-02 — Server-Computed `shared_blocks` for the Card Grid
* **Context:** R14 marks the blocks the viewer shares, but `architecture.md` forbids the browser from computing overlap, and the deck payload carried only the candidate's own blocks.
* **Decision:** Every card carries `shared_blocks`, 25 booleans that are `true` where both students are free, built per viewer at query time and never stored.
* **Rejection:** Rejected sending the viewer's schedule so the browser can compare, which breaks the browser boundary.
* **Consequence:** `data-model.md` fixes the cell order (index = day × 5 + block, Sunday first). Tickets 05 and 10, R14 and `architecture.md` updated.

## 2026-12-02 — Student Card Route for "See their card"
* **Context:** Swiped and matched profiles are excluded from the deck, so the deck route cannot supply the card behind "See their card" on Screen 4, least of all when it is reopened from Screen 5.
* **Decision:** Add `GET /api/students/:id/card` (ticket 08). It answers only for the viewer's own id or a mutual match (two opposite `like` swipes) and answers 404 for every other id, unknown ones included. The match-details route follows the same rule. For the viewer's own card, `shared_blocks` is all `false`.
* **Rejection:** Rejected reusing the deck route and rejected a card route open to any id.
* **Consequence:** Contact details still come only through the R11 and R13 paths (N4). The Screen 2 Preview tab renders from the form's current values, so it works before the first save.

## 2026-12-02 — Daily Cap Wins over Deck Exhausted
* **Context:** R7 said a user with no candidates sees Deck Exhausted, not Daily Cap Reached, while N3 said a count of 15 shows Daily Cap Reached. Both can be true at once.
* **Decision:** The cap is checked first. At 15 swipes on the current Asia/Amman date the student sees Daily Cap Reached even when no candidates remain; Deck Exhausted shows only under the cap.
* **Rejection:** Rejected letting Deck Exhausted win.
* **Consequence:** R7, N3, `data-model.md`, `architecture.md`, `screens.md`, `design.md` and ticket 05 (with a test) updated.

## 2026-12-02 — WhatsApp Number Is `962` Plus Exactly 9 Digits
* **Context:** `data-model.md` said `962` plus a 9-digit number, while R5 and ticket 11 said only "digits only".
* **Decision:** One rule everywhere: the student types exactly 9 digits after the fixed +962, and the server stores `962` plus those 9 digits (12 digits, digits only).
* **Rejection:** Rejected "digits only" with no length.
* **Consequence:** R5, `architecture.md`, `design.md` (error wording), tickets 03 and 11 updated.

## 2026-12-02 — Exact Postgres Column Types
* **Context:** Ticket 02 asked for "every field and type", but `data-model.md` listed no types.
* **Decision:** `data-model.md` gets a "Column types" section: `schedule_blocks` BOOLEAN[], `extra_photos` TEXT[], `prompts` JSONB, `interest_tags` TEXT[], timestamps TIMESTAMPTZ, and the swipe `direction` and unique pair constraints.
* **Rejection:** Rejected writing `BOOLEAN[25]`: Postgres accepts the size but does not enforce it, so a CHECK on `cardinality(schedule_blocks) = 25` keeps the length instead.
* **Consequence:** Ticket 02 can be checked pass or fail, including a row with 24 blocks being rejected.

## 2026-12-02 — Buddies Badge Count Comes from the Server
* **Context:** Ticket 06 shows a count badge on the Buddies tab, but the Buddies list is not built until ticket 09. There is also no Matches table; a Match is derived from two Swipes.
* **Decision:** Every deck-route response, including the cap and exhausted signals, carries `buddy_count`, counted from `swipes`. The swipe route returns the updated count.
* **Rejection:** Rejected a hard-coded 0 until ticket 09, and rejected counting matches in the browser.
* **Consequence:** Tickets 05, 06, 07 and 09 updated; the tab bar shows the right number in every Screen 3 state.

## 2026-12-02 — R8 Shows the Notice for Every Zero-Overlap Card
* **Context:** R8 showed the zero-overlap notice only for profiles sharing a Major or Buddy Preference, and said nothing about zero-overlap profiles that share neither.
* **Decision:** Every candidate with 0 overlapping blocks stays in the deck (sorted last) and shows "0 matching windows — schedules conflict", regardless of Major or Buddy Preference. Where buddy preferences are compared, `Both` counts as matching `Study` and `Hangout`.
* **Rejection:** Rejected gating the notice on a shared Major or Buddy Preference.
* **Consequence:** Major is display-only, so the case-insensitive major comparison is removed from R8, `data-model.md`, `rules.md` and ticket 05. The `Both` definition stays in R8 for any future comparison, but nothing in the MVP uses it. Tickets 03, 05 and 06 updated.

## 2026-12-02 — Pre-Build Docs Audit Fixes
* **Context:** A cross-file audit before ticket 01 found stray phrases and rule mismatches.
* **Decision:** `plan.md` now says N1–N9. The old sign-in-gateway wording is replaced and `04-sign-in-gateway.md` is renamed `04-sign-up-and-log-in.md`. R14 is added to Screen 2's "Serves" list in `design.md`. `README.md` says Applied Science Private University. `workflow.md` branch examples match the tickets. `rules.md` allows the server entry file, `/server/helpers/` (the scrypt password helper), several routes per screen file (deck, photo and swipe) and every test a ticket lists. Ticket 11 gains Done-when lines for the 25-block grid, the `MM-DD` birthday, the 16 MBTI types and the `gender_preference` check. `data-model.md` now lists the 16 MBTI types and requires at least 16 random hex characters in `STU_`, `LOG_` and `SWP_` ids.
* **Rejection:** Rejected leaving `rules.md` and the tickets disagreeing about route files and test scope.
* **Consequence:** The password helper moves to ticket 03, because the demo seed needs it before ticket 04 exists.

## 2026-12-12 — Plus Jakarta Sans as the App Typeface
* **Context:** `design.md` named no typeface, so Phase 2 shipped with the phone's system font. The Figma mockups use Plus Jakarta Sans, and the built screens did not match them.
* **Decision:** Load Plus Jakarta Sans (weights 400, 500, 600 and 700 only) from Google Fonts in `/public/index.html` and set it in `/public/styles.css`, with the system sans-serif stack as the fallback. Text that was set heavier than 700 now uses 700.
* **Rejection:** Rejected keeping the system font, and rejected loading more weights or a second family.
* **Consequence:** `design.md` (Typography) and `stack.md` record the font. The app makes one request to Google Fonts on first load; if it fails, the fallback stack shows and nothing breaks.

## 2026-12-12 — "Both" Reads "Study & Hangout" on Cards
* **Context:** The card showed the stored buddy preference, so a viewer saw a pill reading just "Both", which says nothing on its own.
* **Decision:** `Both` stays the stored value in Postgres and the label on the Screen 2 "Looking for a buddy to…" selector. On every card (Screen 3 deck card, Screen 2 Preview and Screen 4 "See their card") a stored `Both` is shown as "Study & Hangout". `Study` and `Hangout` show as stored.
* **Rejection:** Rejected storing "Study & Hangout" (it would change `data-model.md`, the seed and the R8 definition of `Both`), and rejected renaming the selector button.
* **Consequence:** `data-model.md` is unchanged. `design.md` records the card label, and the one card component in `/public/app.js` does the relabelling, so all three places stay in step.

## 2026-12-12 — Demo Night Reset Flag in the Seed Script (Ticket 14)
* **Context:** The seed keeps the demo account's own swipes, so after one rehearsal its deck is exhausted and the pre-liked profiles can no longer produce a live match. The web app never deletes rows.
* **Decision:** Keep "no rows are ever deleted" for the web application (`architecture.md`, `data-model.md`). Add a new ticket, 14, for a `--reset-demo` flag on `seed/seed.js` (`node --env-file=.env seed/seed.js --reset-demo`) that deletes only the `swipes` and `daily_view_logs` rows whose swiper or viewer is `202400000@students.asu.edu.jo`, then re-inserts the seed's pre-liked swipes aimed at it.
* **Rejection:** Rejected a reset route or button inside the app, rejected re-seeding a fresh demo account, and rejected deleting other students' rows.
* **Consequence:** The only deletion anywhere lives in a command run by hand from a terminal, scoped to one account. Ticket 14 joins Phase 4 in `tickets/README.md`.

## 2026-12-12 — One Branch and One Pull Request per Phase
* **Context:** `workflow.md` said one branch and one pull request per ticket, while the Session 7 plan groups the build into phases of 2 to 4 tickets, one phase per chat. Phase 2 was built on one branch and merged as one PR.
* **Decision:** Each phase is built on one `feature/phase-N-<slug>` branch from `main` (e.g. `feature/phase-3-matches-and-card`), with one commit per ticket or layer, and integrated through one Squash and Merge pull request into `main` after review, `node --test` and a click-through at 390 px.
* **Rejection:** Rejected one branch and pull request per ticket.
* **Consequence:** `workflow.md` and `tickets/README.md` ("When is a phase done") are updated. `main` gets one squashed commit per phase; the per-ticket commits stay readable in the pull request. Stale wording in `README.md` ("Applied Science University", Week 5) and `progress.md` is brought up to date at the same time.

## 2026-12-12 — Gender Locked After the First Save
* **Context:** Gender drives only the R15 filter, but a student who changed it after matching would move into a deck the people they matched never agreed to share with them. Nothing in the docs said whether it could be edited.
* **Decision:** Gender is chosen once, on the first save of Screen 2. After that the Female / Male pills are read-only with the note "Gender can't be changed once your profile is saved.", and the profile route refuses a save that changes it. Gender preference (`Only Girls` / `Only Boys` / `Both`) stays editable at any time.
* **Rejection:** Rejected keeping Gender editable, and rejected a support path for changing it in the MVP.
* **Consequence:** `data-model.md` (`gender`), `design.md` (Screen 2, Basics) and ticket 11 record the lock; `node --test` covers the refused change.

## 2026-12-12 — Demo Reset Also Restores the Demo Profile
* **Context:** On Demo Night the demo account's gender preference is switched live to show R15, and its card may be edited to show Screen 2. Ticket 14 as first written left the `students` row untouched, so the next rehearsal would start with whatever the last one left behind.
* **Decision:** `--reset-demo` also overwrites the demo account's own profile fields with its seeded values (gender preference back to `Only Girls`, names, photos, prompts, interests, free blocks, contacts; MBTI and birthday cleared, as seeded) in the same transaction. Its `id`, `email` and `created_at` stay, so every other student's swipes still point at it. Its own swipes and view logs are deleted as before, and its pre-likes are put back.
* **Rejection:** Rejected restoring only `gender_preference`, and rejected deleting and re-creating the demo row.
* **Consequence:** Ticket 14 is updated. The flag still deletes no `students` row and touches no other student's row.

## 2026-12-12 — Owner's Anime Stickers Kept for Demo Night
* **Context:** The 2026-12-02 decision said the three Screen 2 spot illustrations had to be the owner's own drawings or properly licensed art before anything was shown publicly, because the mockup stickers show characters from existing anime. Phase 4 first shipped three original SVG drawings in their place.
* **Decision:** Keep the owner's three stickers for Demo Night, as in the Figma: the jumping pair with "あはは~" above Prompts, the winking #4 above Interests, and the sparkle portrait at the top of the Interests picker. They are static files in `public/assets/stickers/` (transparent PNGs, cut from the owner's images), drawn with `<img>` and empty `alt`, since they are decorative.
* **Rejection:** Rejected the original SVG drawings for now.
* **Consequence:** This replaces the "before anything ships or is shown publicly" consequence of 2026-12-02 for Demo Night. The characters belong to their rights holders and the repository is public, so the stickers carry the same risk the 2026-12-02 entry named; swapping them later is one file each, with the same names and sizes.

## 2026-12-19 — Real Email Codes Replace the Shared Code
* **Context:** The MVP let everyone sign up with one shared code (`MOCK_VERIFICATION_CODE`), and the server never checked that it had been entered. Before real students join the beta, an account has to prove it belongs to that ASU inbox.
* **Decision:** Every sign-up gets its own random 6-digit code, emailed through Brevo's REST API with Node's built-in `fetch`. Codes are stored only as hashes in `email_verifications`, work for 10 minutes and 5 tries, and can be sent again after 60 seconds. A right code returns a random token to that browser, and the first Save Profile is refused without it.
* **Rejection:** Rejected marking the email itself as verified, because anyone who knew the email could then take the account while its owner filled in the profile. Rejected running an SMTP server or adding an email package.
* **Consequence:** `MOCK_VERIFICATION_CODE` is gone; `BREVO_API_KEY` and `EMAIL_FROM` replace it. Made-up student numbers can no longer sign up, so testing uses the seeded profiles. R2, Risk 7 and Screen 1 are updated. Supersedes "Risk 7 (Shared Mock Code) Accepted", "Mock Verification Code Stored in `.env`" and "Honest Demo Copy on the Code Step".

## 2026-12-19 — Photo Frames Match the Card
* **Context:** A photo was cut twice: by its frame on Screen 2, then differently on the card, where the main photo is 20:21 and the others are square. Students could not move or zoom a photo, so screenshots kept their status bar.
* **Decision:** Every photo is framed by the student before it is shrunk, and the four frames take the card's shapes (20:21, square, circle, square).
* **Rejection:** Rejected cropping to the old frame shapes, because the card would still have cut a well-framed photo. Rejected a cropping library.
* **Consequence:** The main frame is less tall and the fourth frame is a square instead of a rectangle. Very short screens still trim a little off the main photo, to keep the name in view.
