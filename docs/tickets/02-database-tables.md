# 02 Database tables

**Why**
The deck, swipes, matches and daily cap all read and write these three tables; they must exist exactly as data-model.md describes. (data-model.md, N3, N7)

**Done when**
* Running the table script against the dev database creates `students`, `daily_view_logs` and `swipes` with every column and Postgres type listed in data-model.md, "Column types" (including `schedule_blocks` as `BOOLEAN[]`, `extra_photos` as `TEXT[]`, `prompts` as `JSONB` and `interest_tags` as `TEXT[]`).
* `students.email` is unique, and `students.password_hash` is a required text column.
* `swipes` rejects a second row with the same (`swiper_id`, `target_id`) pair at the database level, and accepts only `like` or `pass` as `direction`.
* A `students` row whose `schedule_blocks` does not have exactly 25 elements is rejected by the database.
* All timestamp columns are `TIMESTAMPTZ` (stored in UTC).
* Running the script twice does not fail or duplicate anything.

**Touches**
`/server/db` table script, dev Neon database
