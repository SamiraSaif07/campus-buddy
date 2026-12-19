# How to work on Campus Buddy

Read this first in every new chat. Then do what `docs/handover.md` says is next.

## Read first, in this order
1. `docs/handover.md`: where the project stands right now and what is next.
2. `docs/plan.md`: the one-paragraph product and the map of every doc.
3. `docs/tickets/README.md`: the four phases, then the ticket files of the current phase.
4. Whatever the current ticket points to: `requirements.md`, `design.md` (layout, wording and all four states of each screen), `data-model.md`, `architecture.md`.

## The product
`docs/brief.md`. If a question is about what the app should do, the answer is in the docs or it is Samira's to make. Do not decide it. Stop, ask, and once she answers, she records it in `docs/decisions.md`. A question about how to build something already decided is technical: answer it in the code, or propose numbered tickets.

## Rules (follow both files, every time)
* `docs/rules.md`: plain HTML, CSS and JS in `/public`; one route file per screen in `/server/routes/`; small shared helpers in `/server/helpers/`; `node --test` tests in `/tests/`; `pg` placeholders (`$1`) only; comments say why, never what; every catch logs and returns a JSON error.
* `docs/workflow.md`: `feature/*` branches from `main`, commits as `type(scope): lowercase imperative`, squash-merged pull requests that Samira reviews.
* `docs/design.md`: colours, contrast rules (labels on coral are always charcoal), motion, and the exact on-screen wording.

## Run it
```
npm install
cp .env.example .env        # fill DATABASE_URL, SEED_DEMO_PASSWORD, BREVO_API_KEY, EMAIL_FROM
node --env-file=.env server/db/create-tables.js
node --env-file=.env seed/seed.js
npm start                   # http://localhost:3000
```
Before each Demo Night rehearsal, reset the demo account (its swipes, view logs and profile; nothing else):
```
node --env-file=.env seed/seed.js --reset-demo
```
Log in as `202400000@students.asu.edu.jo` with the `SEED_DEMO_PASSWORD` value. Test at a phone width (Chrome DevTools, 390 px).

## Test it
```
node --test
```
Needs `DATABASE_URL` in `.env` and the tables from the table script. The database tests build temporary copies of the tables inside a transaction and roll back, so they never write to the real tables.

## Each phase
Build the phase's tickets on its branch, then Samira reviews, runs `node --test` and clicks through. When she says **wrap up**, overwrite `docs/handover.md` (current state only, not a diary). Then she clears the chat and the next one starts here.

## Never
* Install an npm package, or add any outside script or font, without asking first.
* Change `docs/` without being asked, or decide a product question yourself.
* Touch files outside the current ticket's "Touches" list without saying so.
* Commit `.env`, push to `main`, or merge a pull request.
* Send a password, `password_hash`, a WhatsApp number or a social handle anywhere the docs do not allow.
