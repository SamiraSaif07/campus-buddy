# Handover

**Phase**      2 of 4 — the main swipe loop. Code is written on `feature/phase-2-main-path`; not yet reviewed or merged.
**Done**       Phase 1 (tickets 01, 02, 03), merged into `main`.
**Built**      Tickets 04, 05, 06, 07. `node --test`: 21 tests pass against a local Postgres 16 with the seed loaded.
**Next**       Samira reviews the diff, runs `node --test` against the dev Neon database, clicks through Login and the deck in Chrome at 390 px, then says "wrap up". After that, Phase 3 starts with ticket 08.

## How to check Phase 2
1. `npm install`, then `npm start`.
2. Log in as `202400000@students.asu.edu.jo` with `SEED_DEMO_PASSWORD`. The deck should show 11 cards, highest overlap first, with Salma last carrying "0 matching windows — schedules conflict".
3. Connect on Lina, Tala or Dana (they already liked the demo account): the Buddies badge goes up by one. The Screen 4 modal is ticket 08, so nothing opens yet.
4. Sign-up: the code from `MOCK_VERIFICATION_CODE` reaches the Verified view; "Set up my profile" opens a placeholder until ticket 11.
5. The demo account's swipes are now stored. To demo again, the seed does not remove them; see "Watch out".

## Decided (technical, in the code)
* The session id travels in an `X-Student-Id` header; any route answers 401 `session_rejected` for an unknown id, and the app clears LocalStorage and shows Screen 1.
* The deck serves at most `15 − swipes today` cards, so no day can show more than 15.
* A swipe locks the swiper's row for its transaction, so two swipes sent at once cannot both slip under the cap. The swipe route also refuses the student's own id and anyone outside the mutual gender filter (404).
* The photo route (`/api/students/:id/photos/main|1|2|3`) needs no session, because an `<img>` tag cannot send a header. Ids are random, and a photo is not a contact detail.
* Database tests make temporary copies of the three tables inside a transaction and roll back, so they never write to the real tables.

## Open product questions (Samira decides, then records in decisions.md)
1. **Typography.** `design.md` names no typeface. Built with the phone's system font so nothing is downloaded. Keep it, or choose one?
2. **The "Both" buddy-preference pill.** A card shows the stored value, so a viewer sees a pill reading just "Both". Keep it, or word it differently (for example "Study & Hangout")?
3. **Phase branch vs one PR per ticket.** `workflow.md` and the Session 7 deck say one branch and one PR per ticket; this phase was built on one branch with one commit per layer. Merge it as one PR, or split it?

## Watch out
* `server/db/create-tables.js` and `seed/seed.js` do not load `.env` themselves; run them with `node --env-file=.env …` (as in `skill.md`).
* Re-running the seed keeps the demo account's own swipes, so after one rehearsal the demo deck is exhausted. Demo Night needs a way to reset the demo account's swipes and view logs; that is a product decision (no rows are ever deleted) and a ticket.
* `README.md` still says "Week 5 … building starts with ticket 01" and "Applied Science University"; `plan.md` and `brief.md` say "Applied Science Private University". `progress.md` is still Week 5.
* The spot illustrations on Screen 2 are anime stickers that must be replaced before anything is shown publicly (decisions.md, 2026-12-02). They matter from ticket 11.
* A one-sided like reveals nothing. A mutual like returns `matched: true` from `POST /api/swipes`; ticket 08 opens Screen 4 from that.
