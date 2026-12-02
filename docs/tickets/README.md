# Tickets

Thirteen tickets, numbered in build order. Each one assumes the ones before it exist. Every screen ticket includes its empty, loading and error states from `design.md`.

## Build first

1. **01 Project skeleton:** the server runs, the database connects, tests run.
2. **02 Database tables:** the three tables from `data-model.md`.
3. **03 Demo seed:** 20 profiles, including `202400000@students.asu.edu.jo`, and the pre-liked swipes; it also creates the `crypto.scrypt` password helper that ticket 04 reuses.

## The spine (one path all the way through)

4. **04 Sign-up and log-in:** sign up with the code, or log in as the demo account.
5. **05 Deck query:** the sorted, gender-filtered deck with `shared_blocks` and `buddy_count`, and the cap (checked first) and exhausted signals.
6. **06 Swipe card screen:** see the top of each card, with Pass and Connect.
7. **07 Swipe recording:** swipe, count toward the cap, no duplicates.
8. **08 Match revealed modal:** a mutual like opens Screen 4; also the student card route behind "See their card".

After ticket 08, the demo works end to end with seeded data: sign in, swipe, match, open WhatsApp.

## Then

9. **09 History Buddies screen:** every match in one place.
10. **10 Scrollable card details:** the zig-zag of photos and prompts, interests and free blocks.
11. **11 Profile form and save:** new students create a profile; everyone can edit.
12. **12 Photo wall and upload check:** gallery picker, shrinking in the browser, and the server-side size and format check.

## Last (would be sad to cut, but could)

13. **13 Birthday tag trigger.**

If time runs short, cut in this order: ticket 13, then the free-blocks grid in ticket 10 (the overlap pill already shows the count).
