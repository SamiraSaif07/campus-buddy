# Handover

**Phase**      4 of 4 — profile editor, photos, birthday tag and the demo reset. Code is written on `feature/phase-4-profile-and-demo`; not yet reviewed or merged.
**Done**       Phases 1–3 (tickets 01–10), merged into `main`.
**Built**      Tickets 11, 12, 13 and 14, plus the owner's three stickers on Screen 2 and docs commits for the 2026-12-12 decisions (gender locked after the first save; the demo reset restores the demo profile; the stickers kept for Demo Night). `node --test`: 60 tests pass against a local Postgres 16 with the seed loaded (30 from Phases 1–3, 30 new).
**Next**       Samira reviews the pull request, runs `node --test` against the dev Neon database, clicks through at 390 px in Chrome, then squash-merges and says "wrap up". After that: deploy, and rehearse Demo Night with `--reset-demo` before each run.

## How to check Phase 4
1. `npm install`, `node --env-file=.env seed/seed.js --reset-demo`, `npm start`.
2. **Edit an existing profile.** Log in as `202400000@students.asu.edu.jo`, tap **Me**: "My profile", Save top right, Edit | Preview, progress "All set! Your card is ready.", the photo wall with the demo photos, Female locked with its note, Only Girls selected. Change something and Save: you land on the Deck.
3. **R15 live switch.** Me → "Who you'd like to meet" → **Both** → Save. The Deck now includes the seeded boys whose preference is Both (Yazan, Rakan, Zaid). Switch back to Only Girls and Save: they are gone.
4. **Preview.** Me → Preview: your own card, "Matching windows show here", a stored `Both` reads "Study & Hangout", no Pass or Connect, no "You're free too" in the grid legend.
5. **Interests picker.** Edit interests: the five categories, sage ✓ pills, "Your picks" (tap one to remove it); at 8 the rest dim and "That's 8! Remove one to pick another." shows. Done keeps the picks; ✕ throws them away.
6. **First-time setup.** Log out (clear LocalStorage), sign up with a new digits-only email and the code: "Set up my profile" opens "Set up your profile" with no tab bar, 0 of 11, empty frames, Save disabled. Pick a text file for the main photo: "That file isn't a photo. Pick a JPG, PNG or WebP image." and a red frame. Pick a big phone photo: "Preparing photo…", then it fills (it is about 60 KB as WebP). Fill both required photos, press Save with the rest empty: every missing item is outlined with its line and the page scrolls to the first. Fill the rest and Save: the Deck opens with the tab bar.
7. **Birthday tag.** Set your birthday to today in Me, open Preview: "🍰 B-DAY TODAY!!" on the main photo. The tag also shows on deck cards and "See their card" whenever a stored `MM-DD` equals today in Asia/Amman. No screen shows the date.
8. **Reset.** Swipe a few cards, switch to Both, then `node --env-file=.env seed/seed.js --reset-demo`: it prints the removed swipes and view logs and the re-inserted pre-likes; the deck is full again, the preference is Only Girls, and Connect on Lina, Rama, Tala or Dana opens Screen 4.
9. Reduced motion on: the progress bar does not animate, skeletons do not pulse.

## Decided (technical, in the code)
* `server/routes/profile.js` (Screen 2) holds `GET /api/profile/options` (the lists Screen 2 offers), `GET /api/profile` (own profile, session), `POST /api/profile` (first save: email, password and profile in one body, no session yet) and `PUT /api/profile` (edits, session). `/api/profile` gets a 1 MB JSON limit, since four photos are about 540 KB as base64; every other route keeps the 100 KB default.
* The fixed lists live in `server/helpers/profile-lists.js`. Prompts and interests are read from `docs/prompts.md` and `docs/interests.md` at start-up, as the seed already does, so those two files must ship with the deploy.
* **Photos travel with Save, not through separate photo routes.** Each of the four frames is sent as a new data URL, a `{ keep }` pointer to a photo already stored, or null. A first-time student has no row to attach a photo to, and the × must not change the saved card before Save, so there is no `POST`/`DELETE` photo endpoint. Extra photos are stored packed, so an empty circle with a filled rectangle puts that photo in the card's circle slot (the Preview shows the same).
* The server photo check needs a `webp` or `jpeg` data URL, at most 100 KB decoded, whose first bytes match the label (a renamed PNG is refused).
* Browser shrinking: longest side 800 px (then 640, 480 if needed), WebP with a JPEG fallback, quality stepping down until it is 60 KB or less; white behind transparent PNGs; rotation flags honoured through `createImageBitmap`.
* `birthday_today` is computed in SQL from the Asia/Amman date (`to_char(now AT TIME ZONE 'Asia/Amman', 'MM-DD')`) for deck cards and the card route; the `MM-DD` itself is never sent (N5). The Preview, which may not be saved yet, works it out in the browser from the form's own value.
* `seed/seed.js` seeds only when run as a command, so the tests can import `resetDemo`. The reset runs in one transaction and exits non-zero on any failure.
* The editor loads your own photos with a `?v=` on the link. Other screens use the photo route's one-hour cache, so after you change a photo, the Screen 4 "You" circle and other students' decks can show the old one for up to an hour.

## Check these (wording or behaviour design.md does not spell out)
1. **Error lines I wrote:** "Add your main photo.", "Add your first name.", "Add your last name.", "Pick your gender.", "Pick who you'd like to meet.", "Add your major.", "Pick your academic year.", "Pick what you're looking for.", "Keep each answer to 150 characters.", "Pick a different prompt from the list for each answer.", "Use 2 to 32 letters, numbers, dots or underscores." and the gender note "Gender can't be changed once your profile is saved." The three from design.md are used as written.
2. **Length caps** of 40 characters for names and 60 for Major are mine, only to stop a hand-made request filling a card. The docs set none.
3. **Social handle rule:** 2–32 letters, numbers, dots or underscores, `@` dropped (the seed's rule). X allows 1–15 characters, so a one-letter X handle is refused.
4. **Save after an edit goes to the Deck**, as the Navigation list says for every Save. Staying on Me with a "Saved" note is the other option.
5. **Interests picker ✕ discards** changes; Done keeps them.
6. **Category headings** read "Study and campus", "Film and TV" and so on, as in the Figma; `interests.md` writes "&". The stored tags are unchanged.
7. **The spot pill on every card now shows a pin icon** instead of the small "Favourite ASU spot" label, to match `Full · Preview tab.png`; the label stays for screen readers. This changes Screens 3 and 4 too.
8. **The +962 box uses a chat-bubble icon** as in the Figma, not the WhatsApp mark the Screen 4 and 5 buttons use.
9. **Prompts card:** the empty state shows three dashed "Add a prompt" boxes (the first tinted and marked *); once one is answered, only the next empty box shows, as in the Figma.

## Watch out
* **No seeded profile has a birthday**, so the tag only appears on Demo Night if someone adds one (Me tab, or a seed change). Feb 29 birthdays show the tag only in leap years.
* **Seed photos:** `data-model.md` says seed photos must be illustrated avatars or photos of people who agreed. Several `seed/photos/*.jpg` look like photographs of real people; confirm where they came from before the public demo.
* **The Screen 2 stickers show characters from existing anime** and the repository is public. Kept for Demo Night by decision (2026-12-12); to swap one, replace the file in `public/assets/stickers/` and its width and height in the `stickers` list in `app.js`.
* Phase 3 reached `main` as a merge commit (#5), not a squash merge as `workflow.md` asks.
* `data-model.md` still says "No rows are ever deleted" with no exception; the only deletion is the `--reset-demo` command run by hand.
* The stickers sit on the design.md cream `#F7F3EE`; `#F6F1EA` is not in the palette, and with transparent PNGs the difference does not show.
* The headless check ran with Google Fonts blocked, so its screenshots show the fallback font.
* `server/db/create-tables.js` and `seed/seed.js` do not load `.env` themselves; run them with `node --env-file=.env …`.
