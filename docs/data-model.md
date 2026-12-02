# Data Model

Three nouns: Student, View Log, Swipe. A Match is not stored; it is derived from two Swipes.

## Student (`students`)
* `id`: cryptographically random, unguessable alphanumeric string with the prefix `STU_` (e.g., `STU_XXXXX`). Never sequential.
* `email`: unique; digits only before `@students.asu.edu.jo` (the student number, e.g. `202400000@students.asu.edu.jo`). Used for the R12 sign-up and log-in lookups.
* `password_hash`: required; the Campus Buddy password hashed with Node's built-in `crypto.scrypt` and a random 16-byte salt, stored as `salt:hash` in hex. Unrelated to the ASU portal password. The plain password is never stored and `password_hash` is never sent to the browser (N9).
* `first_name`: required. Shown on cards.
* `last_name`: required. Shown on the card with the first name.
* `major`: required; open free text. Compared case-insensitively with surrounding whitespace trimmed (R8). The input suggests values from the Major Suggestions list but accepts any text.
* `academic_year`: required; one value from the Academic Years list.
* `buddy_preference`: required; `Study`, `Hangout`, or `Both`.
* `whatsapp_number`: required; digits only, stored as `962` plus the 9-digit Jordanian mobile number (e.g., `962791234567`). Screen 2 shows a fixed +962 and the student types the rest. Withheld until a mutual match (N4).
* `main_photo`: required; the photo picked from the student's gallery, shrunk in the browser and stored as a WebP or JPEG data URL of at most 100 KB (R3, N6).
* `extra_photos`: required; 1 to 3 photos in the same format, shown in the card's zig-zag (R14). The first is required; the other two are optional.
* `gender`: required; one value from the Gender Options list. Used only by the R15 filter; never displayed on a card.
* `gender_preference`: required; `Only Girls`, `Only Boys`, or `Both`. Defaults to the student's own gender (`Female` → `Only Girls`, `Male` → `Only Boys`). A student may choose only their own gender's option or `Both`.
* `prompts`: required; 1 to 3 objects `{ question, answer }`. `question` is one of the prompts in `prompts.md`, used at most once per profile; `answer` is at most 150 characters.
* `mbti`: optional; four-letter type.
* `birthday`: optional; month and day only, as `MM-DD`. No year is stored.
* `interest_tags`: optional; 0 to 8 tags, each exactly as written in `interests.md`, no repeats.
* `favourite_spot`: optional; one value from the ASU Spots list. Shown on the card as "Favourite ASU spot".
* `instagram_handle`: optional. Withheld until a mutual match (N4).
* `discord_handle`: optional. Withheld until a mutual match (N4).
* `x_handle`: optional; X / Twitter handle. Withheld until a mutual match (N4).
* `schedule_blocks`: 25 booleans, one per cell of the 5×5 grid (Sunday–Thursday × 5 blocks).
* `created_at`: UTC timestamp.

## View Log (`daily_view_logs`)
* `id`: cryptographically random alphanumeric string with the prefix `LOG_`.
* `user_id`: the Student who swiped.
* `viewed_profile_id`: the Student whose card was swiped.
* `viewed_at`: UTC timestamp of the swipe.

## Swipe (`swipes`)
* `id`: cryptographically random alphanumeric string with the prefix `SWP_`.
* `swiper_id`: the Student who swiped.
* `target_id`: the Student whose card was swiped.
* `direction`: `like` or `pass`.
* `created_at`: UTC timestamp.

## Relationships
* A Student has zero or more View Logs and zero or more Swipes, as swiper and as target.
* A Match exists between Student A and Student B when a `like` Swipe exists from A to B and a `like` Swipe exists from B to A. The Buddies screen (R13) and the Match Revealed modal (R11) both read Matches this way. A Match's date is the `created_at` of the later of the two `like` Swipes; Screen 5 lists Matches newest first.

## Rules
* A Student row and its `id` are created on the first successful save of Screen 2, using the email and password carried from Screen 1 in frontend state; the password is hashed at that moment. Before that, nothing is stored and LocalStorage stays empty. A student who quits before saving has no account and signs up again.
* A View Log row is written at the moment a card is swiped, left or right. Showing a card writes nothing.
* A Student can swipe a given target at most once: one Swipe per (`swiper_id`, `target_id`) pair.
* The deck for a Student excludes their own `id`, every `target_id` they have already swiped, and every Student ruled out by the gender filter. When no candidates remain, the deck shows the Deck Exhausted state.
* Gender filter (R15) is mutual: Student A sees Student B only if B's `gender` fits A's `gender_preference` and A's `gender` fits B's `gender_preference`.
* All timestamps are stored in UTC. The N3 daily cap converts to the Asia/Amman calendar date only when counting.
* Overlap Score is calculated at query time by counting cells that are `true` in both Students' `schedule_blocks`. It is never stored.
* Photos are never inlined in the deck response; each one is fetched from a photo route by student `id` and slot, so a deck of 15 cards stays small.
* No rows are ever deleted. Profile edits overwrite the Student's fields in place.

## Not stored
* Verification status: local frontend state only (R2).
* Session: held in browser LocalStorage as `{"asu_matcher_student_id": "STU_XXXXX"}`, written after the first save of Screen 2 or a successful log-in, so a returning student on the same browser skips Screen 1.
* Plain password: frontend state only, from sign-up until the first save of Screen 2; never stored (N9).
* Mock verification code: server-side `.env` variable `MOCK_VERIFICATION_CODE`. Never stored in the database.
* Demo account password: server-side `.env` variable `SEED_DEMO_PASSWORD`, read by the seed script and stored only as `password_hash`.
* Overlap Score: computed at query time.
* Matches: derived from Swipes.

## Fixed lists
Kept as static configuration arrays in one shared place, so new universities can add their own later (Risk 6).
* Academic Years: ['First Year', 'Second Year', 'Third Year', 'Fourth Year', 'Fifth Year+']
* Gender Options: ['Male', 'Female']
* Gender Preferences: ['Only Girls', 'Only Boys', 'Both']
* Prompts: the 20 prompts in `prompts.md`.
* ASU Spots: ['IT Faculty Lab', '360 Square', 'Main Library', 'Deanship Courtyard', 'Engineering Building Cafe']
* Interests: the 42 tags in `interests.md`.
* Major Suggestions (frontend only, offline; suggestions, not a restriction): ['Computer Science', 'Software Engineering', 'Cybersecurity', 'Artificial Intelligence', 'Computer Information Systems', 'Civil Engineering', 'Electrical Engineering', 'Mechanical Engineering', 'Architecture', 'Pharmacy', 'Nursing', 'Accounting', 'Business Administration', 'Marketing', 'Law', 'English Language and Literature', 'Graphic Design', 'Interior Design']

## Demo seed (N2)
* 20 Student rows covering diverse ASU majors, interest tags from `interests.md`, schedule blocks, favourite spots, photos (main plus 1–3 extras, each at most 100 KB) and 1–3 prompt answers. Seed photos are illustrated avatars or photos of people who agreed to it, never pictures of strangers taken from the web. One of the 20 is the demo account, `202400000@students.asu.edu.jo`, whose `password_hash` is made from `SEED_DEMO_PASSWORD`. The other 19 get random passwords nobody needs to know. Every seeded email follows the digits-only rule.
* At least 8 of the other 19 profiles are visible to the demo account under its default same-gender preference, so the demo deck is never thin.
* Seeded Swipe rows in which at least 3 seeded profiles visible to the demo account have already sent a `like` to its `id`, so a right-swipe on one of them produces a mutual match live on Demo Night.