# Screens

Five screens. Mobile-first: one column, designed for a 390–420px phone width. On a laptop the app sits in a centered phone-width column. Full layouts and the four states of each screen are in `design.md`.

### 1. Screen 1: Welcome, Sign Up & Log In
* Purpose: one entry point for new and returning students.
* UI Elements: welcome view (logo, pledge "Strictly for platonic study buddies and campus friends at ASU.", "Sign up with university email", "Log in"); sign-up view (student email, Campus Buddy password); code view (six digit boxes, "Demo version: use the code from the Campus Buddy team.", Resend code); Verified view ("You're in, ASUer."); log-in view (student email, Campus Buddy password). Sign-up routes to Screen 2; log-in routes to Screen 3 with no code step. A saved LocalStorage session skips this screen.
* Requirements Served: R1, R2, R12, N9

### 2. Screen 2: The 'Me' Profile Suite & Schedule Panel
* Purpose: create the profile on first visit; edit it later.
* UI Elements: header with a Save button and Edit | Preview tabs; progress card; photo wall of 4 tilted frames that open the phone gallery (main photo and photo 2 required); Basics (First and Last Name, Gender, a reactive "Who you'd like to meet" toggle, Birthday, MBTI); Campus & schedule (Major, Academic Year, Favourite ASU spot, Buddy Preference, the 5×5 free-block grid); Prompts (1–3 from `prompts.md`, 150 characters each); Interests (up to 8 from `interests.md`, chosen in a full-screen picker); Contact & socials (WhatsApp after a fixed +962, optional Instagram, Discord and X); doodle spots on Prompts and Interests; bottom tab bar when editing (hidden during first-time setup). The Preview tab shows the student's own card as the deck shows it, without Pass or Connect.
* Requirements Served: R3, R5, R6, R14, R15, N5, N6, N8

### 3. Screen 3: The Main Swipe Deck
* Purpose: discover buddies one card at a time.
* UI Elements: bottom tab bar (Me · Deck · Buddies with a count badge, shared with Screens 2 and 5). One card at a time.
  * The card scrolls vertically; there is no flip.
  * Top: main photo with the "🍰 B-DAY TODAY!!" tag when it applies, First and Last Name, Overlap Score pill (or the R8 notice), Buddy Preference, Major · Academic Year.
  * Middle: a zig-zag of 3 extra photos and 3 prompts (missing ones as warm-neutral placeholders).
  * Bottom: interest tags, MBTI, Favourite ASU spot, and a read-only grid of their free blocks.
  * Controls: Pass (look-away face) and Connect (happy face), floating over the card while it scrolls; swiping does the same.
* Blocking states:
  * "Daily Cap Reached": shown after 15 swipes on the current Asia/Amman date; it wins even when no candidates remain.
  * "Deck Exhausted": shown when no unswiped candidates remain and the cap is not reached.
  * The tab bar works in both.
* Requirements Served: R7, R8, R9, R10, R14, R15, N3, N4, N5, N7

### 4. Screen 4: The 'Match Revealed' Modal
* Purpose: celebrate a mutual match and hand off to WhatsApp.
* UI Elements: modal over Screen 3 (or Screen 5) on cream with a "Buddy found!" heading ("You & <first name>" from Screen 5), both students' photos high-fiving, a close ✕, First and Last Name, Major, Academic Year, Instagram, Discord and X (if present), "Open WhatsApp" button, "See their card" control (shows their full scrollable card), and "Continue matching" (or "Back to Buddies" when opened from Screen 5).
* Requirements Served: R11, N1, N4

### 5. Screen 5: History Buddies
* Purpose: every match in one place, so a contact is never lost.
* UI Elements: the title "Your buddies" and the bottom tab bar; a scrollable list, newest first. Each row: main photo thumbnail, full name and major on the left; WhatsApp, Instagram, Discord and X buttons on the right. Tapping a row reopens Screen 4 for that buddy.
* Requirements Served: R13, R11, N4

---

## Data-Only Specifications
* Pre-seeded Profiles and Likes (N2): a backend database seed of 20 profiles, including the demo account (`202400000@students.asu.edu.jo`) and profiles that have already liked it. No student-facing screen.

## Not Building Line
The application excludes: in-app chat or message inboxes, a free-text "About me" bio, Sharespot-style music/book/movie folders (v2), community reporting or flagging (v2), admin review queues, user search, deck filters by favourite spot, buddy preference or interests, an opposite-gender-only filter, account deletion, and analytics.
