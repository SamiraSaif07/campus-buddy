# Data Model

Three nouns: Student, View Log, Swipe. A Match is not stored; it is derived from two Swipes.

## Student (`students`)
* `id`: the prefix `STU_` followed by at least 16 random hex characters from Node's built-in `crypto.randomBytes` (e.g., `STU_9f2c41ab7d03e6b8`), so it is unguessable. Never sequential.
* `email`: unique; digits only before `@students.asu.edu.jo` (the student number, e.g. `202400000@students.asu.edu.jo`). Used for the R12 sign-up and log-in lookups.
* `password_hash`: required; the Campus Buddy password hashed with Node's built-in `crypto.scrypt` and a random 16-byte salt, stored as `salt:hash` in hex. Unrelated to the ASU portal password. The plain password is never stored and `password_hash` is never sent to the browser (N9).
* `first_name`: required. Shown on cards.
* `last_name`: required. Shown on the card with the first name.
* `major`: required; open free text. The input suggests values from the Major Suggestions list but accepts any text. Shown on the card; it is not used for matching or filtering.
* `academic_year`: required; one value from the Academic Years list.
* `buddy_preference`: required; `Study`, `Hangout`, or `Both`.
* `whatsapp_number`: required; exactly 12 digits, digits only, stored as `962` plus the 9-digit Jordanian mobile number (e.g., `962791234567`). Screen 2 shows a fixed +962 and the student types the rest. Withheld until a mutual match (N4).
* `main_photo`: required; the photo picked from the student's gallery, shrunk in the browser and stored as a WebP or JPEG data URL of at most 100 KB (R3, N6).
* `extra_photos`: required; 1 to 3 photos in the same format, shown in the card's zig-zag (R14). The first is required; the other two are optional.
* `gender`: required; one value from the Gender Options list. Used only by the R15 filter; never displayed on a card. Locked after the first save of Screen 2 (decided 2026-12-12).
* `gender_preference`: required; `Only Girls`, `Only Boys`, or `Both`. Defaults to the student's own gender (`Female` → `Only Girls`, `Male` → `Only Boys`). A student may choose only their own gender's option or `Both`.
* `prompts`: required; 1 to 3 objects `{ question, answer }`. `question` is one of the prompts in `prompts.md`, used at most once per profile; `answer` is at most 150 characters.
* `mbti`: optional; one of the 16 types in the MBTI Types list.
* `birthday`: optional; month and day only, as `MM-DD`. No year is stored.
* `interest_tags`: optional; 0 to 8 tags, each exactly as written in `interests.md`, no repeats.
* `favourite_spot`: optional; one value from the ASU Spots list. Shown on the card as "Favourite ASU spot".
* `instagram_handle`: optional. Withheld until a mutual match (N4).
* `discord_handle`: optional. Withheld until a mutual match (N4).
* `x_handle`: optional; X / Twitter handle. Withheld until a mutual match (N4).
* `schedule_blocks`: 25 booleans, one per cell of the 5×5 grid (Sunday–Thursday × 5 blocks). Cell order: index = day × 5 + block, both 0-based, Sunday first and the earliest block first.
* `created_at`: UTC timestamp.

## View Log (`daily_view_logs`)
* `id`: the prefix `LOG_` followed by at least 16 random hex characters, made the same way as the Student `id`.
* `user_id`: the Student who swiped.
* `viewed_profile_id`: the Student whose card was swiped.
* `viewed_at`: UTC timestamp of the swipe.

## Swipe (`swipes`)
* `id`: the prefix `SWP_` followed by at least 16 random hex characters, made the same way as the Student `id`.
* `swiper_id`: the Student who swiped.
* `target_id`: the Student whose card was swiped.
* `direction`: `like` or `pass`.
* `created_at`: UTC timestamp.

## Email verification (`email_verifications`)
One row per email that is signing up (R2). It belongs to no Student, because there is none yet.
* `email`: the sign-up email, lowercase.
* `code_hash`: the 6-digit code, hashed with a random salt like a password. The code itself is never stored.
* `expires_at`: 10 minutes after the code was sent; set to the past once the code has been used.
* `attempts`: tries so far. The code is locked at 5.
* `last_sent_at`: when the last code was sent. A new one is refused for 60 seconds.
* `verified_token_hash`: a hash of the random token the browser got for a right code; empty until then.
* `verified_until`: 60 minutes after the right code. The first Save Profile needs the token before then.

The row is deleted when the account is created. A row left by someone who never finished is deleted a day later, the next time any code is sent.

## Column types (Postgres)
Ticket 02 builds the tables exactly like this. Every timestamp is `TIMESTAMPTZ`, which Postgres stores in UTC.

**`students`**
* `id` TEXT PRIMARY KEY
* `email` TEXT NOT NULL UNIQUE
* `password_hash` TEXT NOT NULL
* `first_name`, `last_name`, `major`, `academic_year`, `buddy_preference`, `gender`, `gender_preference` TEXT NOT NULL
* `whatsapp_number` TEXT NOT NULL (12 digits; text, not a number type, so nothing is ever reformatted)
* `main_photo` TEXT NOT NULL (WebP or JPEG data URL)
* `extra_photos` TEXT[] NOT NULL (1 to 3 data URLs)
* `prompts` JSONB NOT NULL (an array of 1 to 3 `{ "question", "answer" }` objects)
* `mbti`, `birthday` (as `MM-DD`), `favourite_spot`, `instagram_handle`, `discord_handle`, `x_handle` TEXT, all nullable
* `interest_tags` TEXT[] NOT NULL DEFAULT '{}' (0 to 8 tags)
* `schedule_blocks` BOOLEAN[] NOT NULL with CHECK (cardinality(`schedule_blocks`) = 25). Postgres ignores a size written inside the type (`BOOLEAN[25]` is not enforced), so the CHECK is what keeps the length at 25.
* `created_at` TIMESTAMPTZ NOT NULL DEFAULT now()

**`daily_view_logs`:** `id` TEXT PRIMARY KEY; `user_id` and `viewed_profile_id` TEXT NOT NULL REFERENCES `students(id)`; `viewed_at` TIMESTAMPTZ NOT NULL DEFAULT now().

**`swipes`:** `id` TEXT PRIMARY KEY; `swiper_id` and `target_id` TEXT NOT NULL REFERENCES `students(id)`; `direction` TEXT NOT NULL CHECK (`direction` IN ('like', 'pass')); `created_at` TIMESTAMPTZ NOT NULL DEFAULT now(); UNIQUE (`swiper_id`, `target_id`).

**`email_verifications`:** `email` TEXT PRIMARY KEY; `code_hash` TEXT NOT NULL; `expires_at` and `last_sent_at` TIMESTAMPTZ NOT NULL; `attempts` INTEGER NOT NULL DEFAULT 0; `verified_token_hash` TEXT; `verified_until` TIMESTAMPTZ.

Array lengths other than `schedule_blocks`, the formats, and the lists are enforced by the server (R3, R5, N8).

## Relationships
* A Student has zero or more View Logs and zero or more Swipes, as swiper and as target.
* A Match exists between Student A and Student B when a `like` Swipe exists from A to B and a `like` Swipe exists from B to A. The Buddies screen (R13) and the Match Revealed modal (R11) both read Matches this way. A Match's date is the `created_at` of the later of the two `like` Swipes; Screen 5 lists Matches newest first.

## Rules
* A Student row and its `id` are created on the first successful save of Screen 2, using the email and password carried from Screen 1 in frontend state; the password is hashed at that moment. Before that, only the `email_verifications` row is stored and LocalStorage stays empty. A student who quits before saving has no account and signs up again.
* A View Log row is written at the moment a card is swiped, left or right. Showing a card writes nothing.
* A Student can swipe a given target at most once: one Swipe per (`swiper_id`, `target_id`) pair.
* The deck for a Student excludes their own `id`, every `target_id` they have already swiped, and every Student ruled out by the gender filter. When no candidates remain, the deck shows the Deck Exhausted state, unless the N3 daily cap is already reached: then Daily Cap Reached is shown instead (the cap is checked first).
* Gender filter (R15) is mutual: Student A sees Student B only if B's `gender` fits A's `gender_preference` and A's `gender` fits B's `gender_preference`.
* All timestamps are stored in UTC. The N3 daily cap converts to the Asia/Amman calendar date only when counting.
* Overlap Score is calculated at query time by counting cells that are `true` in both Students' `schedule_blocks`. It is never stored.
* `shared_blocks` is 25 booleans, `true` where the cell is `true` in both the viewer's and the candidate's `schedule_blocks`. It is built per viewer at query time, sent with each card so the browser never computes overlap, and never stored. On the viewer's own card it is all `false`.
* `buddy_count` is the number of Matches the viewer has, counted from Swipes at query time. It is never stored.
* Photos are never inlined in the deck response; each one is fetched from a photo route by student `id` and slot, so a deck of 15 cards stays small.
* No rows are ever deleted. Profile edits overwrite the Student's fields in place.

## Not stored
* Verification status of a Student: every account passed the email code before it was created (R2), so there is nothing to flag.
* Session: held in browser LocalStorage as `{"asu_matcher_student_id": "STU_9f2c41ab7d03e6b8"}`, written after the first save of Screen 2 or a successful log-in, so a returning student on the same browser skips Screen 1.
* Plain password: frontend state only, from sign-up until the first save of Screen 2; never stored (N9).
* Email codes and verification tokens: only their hashes are stored, in `email_verifications`. The Brevo key and the sender address are the server-side `.env` variables `BREVO_API_KEY` and `EMAIL_FROM`.
* Demo account password: server-side `.env` variable `SEED_DEMO_PASSWORD`, read by the seed script and stored only as `password_hash`.
* Overlap Score, `shared_blocks` and `buddy_count`: computed at query time.
* Matches: derived from Swipes.

## Fixed lists
Kept as static configuration arrays in one shared place, so new universities can add their own later (Risk 6).
* Academic Years: ['First Year', 'Second Year', 'Third Year', 'Fourth Year', 'Fifth Year+']
* Gender Options: ['Male', 'Female']
* Gender Preferences: ['Only Girls', 'Only Boys', 'Both']
* Prompts: the 20 prompts in `prompts.md`.
* ASU Spots: ['IT Faculty Lab', '360 Square', 'Main Library', 'Deanship Courtyard', 'Engineering Building Cafe']
* Interests: the 42 tags in `interests.md`.
* MBTI Types: ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP']
* Major Suggestions (frontend only, offline; suggestions, not a restriction): ['Computer Science', 'Software Engineering', 'Cybersecurity', 'Artificial Intelligence', 'Computer Information Systems', 'Civil Engineering', 'Electrical Engineering', 'Mechanical Engineering', 'Architecture', 'Pharmacy', 'Nursing', 'Accounting', 'Business Administration', 'Marketing', 'Law', 'English Language and Literature', 'Graphic Design', 'Interior Design']

## Demo seed (N2)
* 20 Student rows covering diverse ASU majors, interest tags from `interests.md`, schedule blocks, favourite spots, photos (main plus 1–3 extras, each at most 100 KB) and 1–3 prompt answers. Seed photos are illustrated avatars or photos of people who agreed to it, never pictures of strangers taken from the web. One of the 20 is the demo account, `202400000@students.asu.edu.jo`, whose `password_hash` is made from `SEED_DEMO_PASSWORD`. The other 19 get random passwords nobody needs to know. Every seeded email follows the digits-only rule.
* At least 8 of the other 19 profiles are visible to the demo account under its default same-gender preference, so the demo deck is never thin.
* Seeded Swipe rows in which at least 3 seeded profiles visible to the demo account have already sent a `like` to its `id`, so a right-swipe on one of them produces a mutual match live on Demo Night.