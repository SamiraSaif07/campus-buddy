# 14 Demo reset script

**Why**
The seed keeps the demo account's own swipes, so after one rehearsal its deck is exhausted and the pre-liked profiles can no longer produce a live match. Demo Night needs a fresh demo account on demand, without the web app ever deleting rows. (N2, Risk 3, decisions.md 2026-12-12)

**Done when**
* `node --env-file=.env seed/seed.js --reset-demo` deletes every `swipes` row whose `swiper_id` is the demo account (`202400000@students.asu.edu.jo`) and every `daily_view_logs` row whose `user_id` is the demo account, then re-inserts the seed's pre-liked `like` swipes aimed at the demo account (one per profile marked `likesDemo`).
* The demo account's own profile fields go back to their seeded values (gender preference `Only Girls` included) in the same transaction, keeping its `id` (decided 2026-12-12).
* No other student's `swipes` or `daily_view_logs` rows change, no other `students` row changes, and no `students` row is deleted by the flag.
* The delete and the re-insert run in one transaction; if any step fails, nothing changes and the script logs the error and exits with a non-zero code.
* The script prints how many swipe and view log rows it removed and how many pre-liked swipes it re-inserted (a pre-like still in place is counted as already there).
* Running the seed without the flag behaves exactly as in ticket 03.
* After a reset, logging in as the demo account shows a full deck again, and Connect on a pre-liking profile opens Screen 4.
* The web app has no route, button or code path that deletes rows (`architecture.md`, `data-model.md`).

**Touches**
`/seed/seed.js`, `swipes` and `daily_view_logs` (demo account's rows only), `docs/skill.md` (the run command)
