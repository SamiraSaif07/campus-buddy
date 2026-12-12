# Handover

**Phase**      3 of 4 — matches, buddies and the card scroll. Code is written on `feature/phase-3-matches-and-card`; not yet reviewed or merged.
**Done**       Phase 1 (tickets 01–03) and Phase 2 (tickets 04–07), merged into `main`.
**Built**      Tickets 08, 09, 10, one commit each, plus a docs commit for the 2026-12-12 decisions, a commit for the font and the "Study & Hangout" label, seed social handles, and a polish pass matching the Figma PNGs for Screens 3–5. `node --test`: 30 tests pass against a local Postgres 16 with the seed loaded.
**Next**       Samira reviews the pull request, runs `node --test` against the dev Neon database, clicks through at 390 px in Chrome, then squash-merges and says "wrap up". After that, Phase 4 starts with ticket 11.

## How to check Phase 3
1. `npm install`, `npm start`, log in as `202400000@students.asu.edu.jo`.
2. The demo account must have swipes left. If an earlier rehearsal used them up, reset its swipes and view logs by hand in the dev database until ticket 14 exists.
3. Re-run the seed first so the handles land. Connect on Dana (Instagram, Discord, X), Lina (Instagram, Discord), Tala (Instagram) or Rama (none: "No extra socials" note): Screen 4 opens with "Buddy found!", one confetti burst, the high-five, Open WhatsApp and See their card. Continue matching shows the next card.
4. Buddies tab: the match is listed, newest first. Tap the row (not an icon): "You & Lina", no confetti, Back to Buddies.
5. Scroll any card: zig-zag, Into, the free-blocks grid with ✓ on shared blocks, and the sticky name strip. Jana and Dana show the `#EFE9E0` placeholders. Dana's pill reads "Study & Hangout".
6. Reduced motion on (DevTools → Rendering → prefers-reduced-motion): no burst, no slide.
7. Laptop width: the app stays in a 420 px column on cream.

## Decided (technical, in the code)
* `server/routes/match-revealed.js` (Screen 4) holds `GET /api/matches/:id` and `GET /api/students/:id/card`; `server/routes/buddies.js` (Screen 5) holds `GET /api/buddies`. All need the session header.
* Both Screen 4 routes answer 404 with one fixed body for a non-match, the viewer's own id (match details only) and an unknown id, so a 404 never reveals which ids exist.
* The card route marks the viewer's own card with `own_card: true`; its overlap pill reads "Matching windows show here" (as the Screen 2 Preview does) instead of the R8 notice, and the grid legend drops "You're free too".
* `GET /api/buddies` returns `buddy_count` equal to the number of rows, so the badge and the list cannot disagree. Ties in match time are ordered by id so the list never reshuffles.
* The modal redraws itself when details arrive; focus is put back on ✕ so Escape and the Tab trap keep working.
* `canvas-confetti` 1.9.4 is vendored at `public/vendor/canvas-confetti.js` with its ISC licence header; it is not in `package.json`. `stack.md` said MIT; it is ISC and now says so.
* Platform icons are the Simple Icons paths (CC0 data that traces each brand's official mark), inlined in the `index.html` sprite. Swap in brand-kit files if you prefer.
* The headless check ran with Google Fonts blocked, so its screenshots show the fallback font. Confirm Plus Jakarta Sans loads in your own Chrome.

## Check these (wording or behaviour design.md does not spell out)
1. **Discord on Screen 5.** The row's Discord icon copies the username (the icon turns into a ✓ for a moment), matching Screen 4's Copy button, because Discord has no profile link.
2. **"See their card" failing to load.** It reuses the Screen 4 error sentence with a Retry button; design.md has no wording for this case.
3. **Copy feedback.** The Copy button reads "Copied" (or "Copy failed") for about 2 seconds.

## Watch out
* **Seed social handles are placeholders** ending in `.cb` / `_cb` so they are unlikely to be a real stranger's account. Still, tapping Instagram or X on Demo Night opens a live site; check each link once before the demo.
* **The Figma PNGs use generic icons** (a chat bubble for WhatsApp, a plain "X" letter). `design.md` says the build uses each platform's official mark, so the build keeps the WhatsApp, Instagram, Discord and X marks. Swapping is one `<use href>` per icon if you prefer the generic ones.
* **The Figma PNGs' type looks like a rounded face (Nunito-like), not Plus Jakarta Sans.** Compare "Your buddies" in `Full.png` with the build. If the mockups were meant to be the reference, the 2026-12-12 typeface decision may need another look.
* `data-model.md` still says "No rows are ever deleted" with no exception. The 2026-12-12 decision scopes that to the web app and puts the only deletion in the ticket 14 seed flag; the sentence was left as it is, as asked.
* `server/db/create-tables.js` and `seed/seed.js` do not load `.env` themselves; run them with `node --env-file=.env …`.
* The Screen 2 spot illustrations are anime stickers that must be replaced before anything is shown publicly (decisions.md, 2026-12-02). They matter from ticket 11.
* Ticket 13 (birthday tag) will add the "🍰 B-DAY TODAY!!" tag to the card photo; the card component has room for it at the top of `cardMainPhoto`.
