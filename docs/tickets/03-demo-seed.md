# 03 Demo seed

**Why**
With no real users, the deck and the match flow would be empty on Demo Night. The seed is what makes the demo work. (N2, Risk 3)

**Done when**
* Running the seed script inserts exactly 20 Student rows with random `STU_` ids, each with every required field: a main photo and 1–3 extra photos (WebP or JPEG data, at most 100 KB each, made from files in `/seed/photos`), 1–3 prompt answers from `prompts.md` (150 characters or fewer), 0–8 interest tags from `interests.md`, a favourite spot, gender, gender preference, buddy preference, major, academic year, a WhatsApp number (`962` plus 9 digits) and 25 schedule blocks.
* One of the 20 is the demo account, `202400000@students.asu.edu.jo`, with `password_hash` made from `SEED_DEMO_PASSWORD`; the other 19 get random passwords. All hashes come from a `crypto.scrypt` helper in `/server/helpers/password.js`, created in this ticket and reused by ticket 04. Every seeded email is digits-only before `@students.asu.edu.jo`.
* No plain password appears in the seed script or the repository (N9).
* At least 8 of the other 19 are visible to the demo account under its default same-gender preference (R15).
* At least 3 of those visible profiles have a `like` Swipe (random `SWP_` id) aimed at the demo account.
* At least one visible profile has 0 overlapping blocks with the demo account, so R8 can be shown.
* At least one visible profile has only 1 extra photo and 1 prompt, so the zig-zag placeholders can be shown.
* Seed photos are illustrated avatars or photos of people who agreed to be in the demo; none are pictures of strangers taken from the web.
* Running the seed twice still leaves exactly 20 Students and no duplicate Swipes.

**Touches**
`/seed` script, `/server/helpers/password.js` (new), dev Neon database
