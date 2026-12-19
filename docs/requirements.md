# Requirements

## Must do

### R1 — ASU Email Domain Restriction & Community Pledge (Screen 1)
* **Specification:** Sign-up and log-in accept only ASU student emails: digits only before `@students.asu.edu.jo` (the student number, e.g. `202400000@students.asu.edu.jo`); letters, dots and any other suffix are rejected. The check runs on the server; the browser repeats it only to show the error sooner. The welcome view and the sign-up view display the pledge line: "Strictly for platonic study buddies and campus friends at ASU."
* **Done when:** An email with letters or dots before the `@`, or any other suffix, shows "Use your ASU student email, e.g. 202400000@students.asu.edu.jo." and goes no further, and the pledge line is visible on the welcome and sign-up views.

### R2 — Email Code Verification at Sign-Up (Screen 1)
* **Specification:** After the sign-up email passes R1, is not already registered, and the Campus Buddy password has at least 8 characters, the server makes a random 6-digit code for that email and sends it through Brevo. Only a hash of the code is stored. A code works for 10 minutes, once, and for at most 5 tries; a new one can be asked for after 60 seconds and replaces the old one. The right code gives that browser a random token that works for 60 minutes, and the first Save Profile (R5) is refused without it, so no account can be created by skipping the code. Log-in never asks for a code.
* **Done when:** The right code shows the Verified view ("You're in, ASUer. Let's set up your profile.") and routes to Screen 2. A wrong code says how many tries are left, the fifth wrong try locks the code, and an expired code says so. A second code within 60 seconds is refused. A request that creates a profile without the token is answered with 403. `node --test` covers all of these without sending an email.

### R3 — Photos from the Phone Gallery (Screen 2)
* **Specification:** An empty photo frame opens the phone's gallery (`<input type="file" accept="image/*">`); a filled one opens the photo to move, zoom or replace it. Every picked photo is first framed by the student (drag to move, pinch or slider to zoom) in the same shape the card shows it in: 20:21 for the main photo, square for the others. The browser then shrinks the framed part (longest side about 800 px) and converts it to WebP, or JPEG where WebP is not available, aiming for 40–60 KB. The server accepts a photo only if it is a WebP or JPEG data URL of at most 100 KB; anything else is rejected with "That file isn't a photo. Pick a JPG, PNG or WebP image." and Save stays blocked until every required frame holds an accepted photo.
* **Done when:** Picking a normal phone photo fills the frame and saves; picking a non-image file shows the error and blocks Save; a request that sends a photo over 100 KB or in another format straight to the server is rejected.

### R4 — Removed (2026-11-19)
* The 3-strike photo lockout was dropped when photos moved from typed URLs to the gallery picker (see decisions.md). The number is kept so other references stay stable.

### R5 — Mandatory & Optional Profile Data (Screen 2)
* **Specification:**
  * Required inputs (11): First Name, Last Name, Major, Academic Year, Gender, Gender Preference (R15), Buddy Preference (Study, Hangout, or Both), WhatsApp number, main photo, a second photo (extra photo 1), and at least 1 prompt answer.
  * Optional inputs: up to 2 more extra photos (3 extras in total), up to 2 more prompt answers (3 in total), MBTI, Birthday (month and day only), 0–8 interest tags from `interests.md`, Favourite ASU spot, Instagram, Discord and X handles.
  * Screen 2 has Edit and Preview tabs; Preview shows the student's own card exactly as the deck shows it, without Pass or Connect.
  * Prompts are chosen from the 20 in `prompts.md`; each prompt may be used once per profile, and each answer is at most 150 characters.
  * The WhatsApp number is entered after a fixed +962: the student types exactly 9 digits, and it is stored as digits only, `962` plus those 9 digits, 12 digits in total (e.g., `962791234567`).
  * Interest tags must be in `interests.md`, with no repeats and at most 8.
  * Photos follow R3.
* **Done when:** The profile saves if and only if all 11 required inputs are present, the WhatsApp number is `962` plus exactly 9 digits (12 digits, digits only), every prompt answer is 150 characters or fewer, and there are at most 8 interest tags, all from `interests.md`; a save attempt failing any condition is rejected.

### R6 — 5×5 Timetable Schedule Grid (Screen 2)
* **Specification:** Students set availability by toggling a 5×5 grid: 5 daily blocks (8:30–10:00, 10:00–11:30, 11:30–1:00, 1:00–2:30, 2:30–4:00) across 5 campus days (Sunday through Thursday).
* **Done when:** The saved selections map to a 25-element boolean schedule array in the data layer, with each element matching its grid cell.

### R7 — Deck Selection & Hierarchical Sorting (Screen 3)
* **Specification:** When building the daily deck, the backend excludes the user's own profile, every profile the user has already swiped, and every profile ruled out by the R15 gender filter. It sorts the remaining candidates primarily by number of overlapping timetable blocks with the user (descending), calculated at query time, and secondarily by a random tie-breaker. The N3 daily cap is checked first: when the cap is reached, Screen 3 shows Daily Cap Reached even if no candidates remain; under the cap, when no candidates remain, Screen 3 shows the Deck Exhausted state.
* **Done when:** For a test dataset with a known highest-overlap profile, the query returns that profile at index 0 on every run; the user's own profile, already-swiped profiles and gender-filtered profiles never appear; a user under the cap with no remaining candidates sees the Deck Exhausted state, and a user at the cap sees Daily Cap Reached even when no candidates remain.

### R8 — Zero-Overlap Card Treatment (Screen 3)
* **Specification:** Every candidate who passes the R7 exclusions stays in the deck, including candidates with 0 overlapping schedule blocks, who sort after everyone with an overlap. A card with 0 overlapping blocks shows the notice "0 matching windows — schedules conflict" in place of the Overlap Score pill, regardless of Major or Buddy Preference. Wherever buddy preferences are compared, `Both` counts as matching both `Study` and `Hangout`; the notice itself never depends on that comparison.
* **Done when:** A candidate with 0 overlapping blocks renders in the swipe deck with the notice visible, whether or not they share the user's Major or Buddy Preference, and a candidate with 1 or more overlapping blocks never shows it.

### R9 — Card Top Contents (Screen 3)
* **Specification:** The top of the swipe card (what shows before scrolling) displays: main photo, First Name and Last Name, Overlap Score pill (or the R8 notice), Buddy Preference, Major · Academic Year, and the R10 birthday tag when it applies. Gender is never displayed on any card.
* **Done when:** Every listed field renders at the top of the card, and no card shows gender.

### R10 — Birthday Tag Visibility (Screen 3)
* **Specification:** If a profile's stored birthday (`MM-DD`) matches the current Asia/Amman calendar day, the tag "🍰 B-DAY TODAY!!" renders on the main photo at the top of the card.
* **Done when:** The tag appears on profiles whose birthday matches today's date and on no others.

### R11 — Match Revealed Modal (Screen 4)
* **Specification:** When a user's right-swipe completes a mutual right-swipe, a modal opens over Screen 3 headed "Buddy found!" showing: both students' main photos with a high-five between them, the buddy's First Name, Last Name, Major, Academic Year, Instagram, Discord and X handles (each only if present), a click-to-open WhatsApp link, and a "See their card" control that shows the full R14 card. The same modal reopens when the user taps a buddy on Screen 5.
* **Done when:** A mutual right-swipe immediately opens the modal with the listed fields and a working WhatsApp link, and tapping a buddy on Screen 5 opens the same modal for that buddy.

### R12 — Separate Sign-Up and Log-In with a Campus Buddy Password (Screen 1)
* **Specification:** Sign-up and log-in are separate views. Sign-up takes the email and a Campus Buddy password (at least 8 characters, unrelated to the ASU portal password); if the email already has a Student row, sign-up stops with "This email already has an account." and a link to log in. The password stays in frontend state until the first Save Profile on Screen 2, when the server stores it only as `password_hash` (N9). Log-in takes the email and password; the server compares the password with `password_hash` and, on a match, returns the student's `id`, which is saved to LocalStorage before routing to Screen 3.
* **Done when:** A returning student logs in with email and password, skips the code view and Screen 2, and lands on Screen 3 with their profile intact; an unknown email and a wrong password both show "Incorrect email or password."; signing up with a registered email never creates a second account.

### R13 — Buddies Screen (Screen 5)
* **Specification:** The system stores every swipe persistently. Mutual matches are derived from two `like` swipes in opposite directions and are listed on Screen 5, newest match first. Each row shows the buddy's main photo, full name and major on the left and WhatsApp, Instagram, Discord and X buttons on the right (the last three only if present). Screen 5 is reachable from Screen 3 at any time, including in the Daily Cap Reached and Deck Exhausted states.
* **Done when:** After a mutual match, reopening Screen 5 lists that buddy with a working WhatsApp button, and the list survives a page reload and a new sign-in.

### R14 — Scrollable Profile Card (Screen 3)
* **Specification:** Each card scrolls vertically inside itself; there is no flip. Below the R9 top section comes a zig-zag of the 3 extra-photo places and the 3 prompt places (photo 1 left / prompt 1 right, prompt 2 left / photo 2 in a circle right, photo 3 left / prompt 3 right), with a `#EFE9E0` block wherever a photo or prompt is missing. Then the interest tags, the MBTI pill and the Favourite ASU spot pill, then a read-only 5×5 grid of the student's free blocks, marking the blocks the viewer shares, exactly as the server's `shared_blocks` array says (the browser compares nothing). Pass and Connect stay visible over the card while it scrolls. The Screen 2 Preview tab and the Screen 4 "See their card" view use the same card.
* **Done when:** Scrolling a card shows every listed section in order with no contact details; a profile with 1 extra photo and 1 prompt keeps all three zig-zag rows with placeholders; and Pass and Connect work at any scroll position.

### R15 — Same-Gender Default Filter (Screens 2 & 3)
* **Specification:** On Screen 2, each student chooses a Gender Preference of either their own gender only (`Only Girls` or `Only Boys`) or `Both`. It defaults to their own gender. An opposite-gender-only option is not offered. The deck filter is mutual: A sees B only if B's gender fits A's preference and A's gender fits B's preference.
* **Done when:** A new profile saves with the same-gender preference unless `Both` is chosen; a student with the same-gender preference never sees an opposite-gender card; and a `Both` student never sees a student whose preference excludes them.

## Must never do

### N1 — Never Run In-App Messaging
* **Specification:** The system never maintains real-time chat pipelines, in-app message boxes, WebSocket listeners, or user-to-user data relays. All communication is offloaded to WhatsApp links.
* **Done when:** The repository contains zero messaging controllers, socket listeners, or chat hooks.

### N2 — Never Depend on Live Registrations for Demo Night
* **Specification:** Persistent storage is pre-populated with exactly 20 mock ASU student profiles, one of which is the demo account (`202400000@students.asu.edu.jo`), covering diverse majors, interest tags, schedule blocks, favourite spots, seed photos and prompt answers. The seed also includes swipes in which selected profiles visible to the demo account under its gender preference have already liked it.
* **Done when:** A fresh login as the demo account on Demo Night loads a deck with overlap scores and working swipe mechanics without any live user registrations, and a right-swipe on a pre-liking profile opens the Match Revealed modal.

### N3 — Never Serve More Than 15 Cards per Day
* **Specification:** Each swipe, left or right, writes a record to `daily_view_logs` (user_id, viewed_profile_id, viewed_at) at the moment of the swipe. Timestamps are stored in UTC. Before serving cards, the backend counts the user's records whose `viewed_at`, converted to Asia/Amman, falls on the current calendar date. If the count is greater than or equal to 15, card retrieval is blocked.
* **Done when:** At a count of 15, the app returns an empty stack and displays the "Daily Cap Reached" screen, even when no unswiped candidates remain; on the next Asia/Amman calendar date, the same user receives cards again with no separate reset job.

### N4 — Never Expose Contact Details Before a Mutual Match
* **Specification:** WhatsApp numbers and Instagram, Discord and X handles are withheld at the database layer from every response that serves the swipe deck cards, and are released only for mutual matches through the R11 modal and the R13 Buddies screen. (Names are not contact details; first and last names show on every card.)
* **Done when:** Inspecting the network payload for deck cards shows no phone numbers or Instagram, Discord or X handles, and a one-sided right-swipe reveals none of them.

### N5 — Never Display a Birthday or Age
* **Specification:** No screen displays a user's birthday date or age. Birth years are never collected.
* **Done when:** No rendered card or screen contains a birthday date or age value for any profile.

### N6 — Never Use Paid Image Hosting or Store Large Images
* **Specification:** Photos are stored only as small compressed data URLs (at most 100 KB each, up to 4 per student) inside the free Postgres database. No image hosting service, file storage bucket or paid API is used, and original full-size files never leave the phone.
* **Done when:** No photo in the database is over 100 KB, no request goes to an external image host, and monthly cost stays at zero.

### N7 — Never Swipe the Same Profile Twice
* **Specification:** A student can swipe a given target profile at most once.
* **Done when:** A second swipe attempt by the same student on the same target is rejected and creates no new record.

### N8 — Never Offer a Free-Text Bio
* **Specification:** There is no open "About me" field. Self-description is limited to 1–3 prompt answers from `prompts.md` (150 characters each) and up to 8 interest tags from `interests.md`.
* **Done when:** Screen 2 contains no free-text field other than names, major, handles and prompt answers, and the server rejects any prompt answer over 150 characters or any prompt not in `prompts.md`.

### N9 — Never Store or Return a Plain Password
* **Specification:** The Campus Buddy password is hashed on the server with Node's built-in `crypto.scrypt` and a random salt, and only `password_hash` is stored. The plain password is never written to the database, logs, LocalStorage or the repository, and `password_hash` is never sent to the browser.
* **Done when:** The `students` table holds no readable password, no API response contains `password_hash`, and log-in still works after a server restart.
