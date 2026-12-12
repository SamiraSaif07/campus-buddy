# Tickets

Fourteen tickets, numbered in build order and grouped into four phases. Each ticket assumes the ones before it exist. Every screen ticket includes its empty, loading and error states from `design.md`.

One phase is one chat and one branch (`feature/phase-N-<slug>`, one commit per ticket), merged through one pull request (`workflow.md`, decided 2026-12-12): build the phase, review it, run the tests, click through it, then wrap up into `docs/handover.md` and start the next phase in a fresh chat (see `docs/skill.md`).

## Phase 1 — The spine (done)

Skeleton, database and demo data.

1. **01 Project skeleton:** the server runs, the database connects, tests run.
2. **02 Database tables:** the three tables from `data-model.md`.
3. **03 Demo seed:** 20 profiles, including `202400000@students.asu.edu.jo`, and the pre-liked swipes; it also creates the `crypto.scrypt` password helper that ticket 04 reuses.

## Phase 2 — The main swipe loop (done)

Log in as the demo account, see the deck, swipe, and have every swipe count.

4. **04 Sign-up and log-in:** sign up with the code, or log in as the demo account.
5. **05 Deck query:** the sorted, gender-filtered deck with `shared_blocks` and `buddy_count`, and the cap (checked first) and exhausted signals.
6. **06 Swipe card screen:** see the top of each card, with Pass and Connect.
7. **07 Swipe recording:** swipe, count toward the cap, no duplicates.

## Phase 3 — Matches, buddies and the card scroll

A mutual like opens the match, every match stays reachable, and the card shows everything below the top.

8. **08 Match revealed modal:** a mutual like opens Screen 4; also the student card route behind "See their card".
9. **09 History Buddies screen:** every match in one place.
10. **10 Scrollable card details:** the zig-zag of photos and prompts, interests and free blocks.

After ticket 08, the demo works end to end with seeded data: sign in, swipe, match, open WhatsApp.

## Phase 4 — Profile editor, photos and birthday

New students can create a profile and everyone can edit theirs.

11. **11 Profile form and save:** new students create a profile; everyone can edit.
12. **12 Photo wall and upload check:** gallery picker, shrinking in the browser, and the server-side size and format check.
13. **13 Birthday tag trigger** (would be sad to cut, but could).
14. **14 Demo reset script:** a `--reset-demo` flag on the seed script that clears only the demo account's swipes and view logs and re-inserts its pre-liked swipes, for Demo Night rehearsals (decided 2026-12-12).

Until Phase 4 is merged, the sign-up path ends at the Verified view: "Set up my profile" and the Me tab open a placeholder, because Screen 2 does not exist yet. Log-in as the demo account is the path to test.

## When is a phase done

A phase is done only when all four are true:

1. Every ticket in it is merged into `main` through the phase's one pull request, which was read before approving.
2. `node --test` passes, all tests, not only this phase's.
3. The phase has been clicked through by hand at a phone width in Chrome.
4. A wrap-up has overwritten `docs/handover.md`.

## If time runs short

Cut in this order: ticket 13, then the free-blocks grid in ticket 10 (the overlap pill already shows the count).
