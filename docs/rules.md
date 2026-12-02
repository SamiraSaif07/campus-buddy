# Coding Rules

This framework governs all development processes, file structure configurations, naming rules, and script generation tasks performed inside this repository over our 8-week cycle.

## 1. Golden AI Collaboration Rule
* **If any functional parameter, edge case, layout condition, or requirement is ambiguous, you must stop immediately and ask me for clarification in chat instead of deciding it yourself.**

## 2. Directory & Repository File Layout Architecture
All code files must live strictly within the following clean decoupled layout map:
* `/public/` — Frontend client viewport assets (`index.html`, `styles.css`, `app.js`).
* `/server/` — only the server entry file (`index.js`) and `/server/helpers/`, which holds small shared helpers such as the `crypto.scrypt` password helper (`password.js`), used by the sign-up and profile routes and by the seed script.
* `/server/db/` — Native database driver setup, the `pg` connection pool configuration and the table script.
* `/server/routes/` — Express route handler scripts, one route file per functional screen (Screen 1 sign-up and log-in, Screen 2 profile, Screen 3 deck, Screen 4 match, Screen 5 buddies). A screen's file may hold several related routes: the Screen 3 file holds the deck, photo and swipe routes, and the Screen 4 file holds the match-details and student-card routes. Do not add a route file that is not tied to a screen.
* `/seed/` — Persistent database initial static profile pre-seeding scripts.
* `/tests/` — Automated test files: R7 and N3 (mandatory, see section 5) plus every `node --test` item listed in a ticket's "Done when".

## 3. Strict Naming & Casing Conventions
* File and Folder Names: Lowercase kebab-case format only (`user-profile-cards.js`).
* Frontend and Backend Script Variables/Functions: Lowercase camelCase format only (`calculateOverlapScore`).
* Database Tables and Column Attributes: Lowercase snake_case format only (`whatsapp_number`, `viewed_profile_id`).

## 4. Code Construction, Comments, & Error Handling
* **Code Style:** Write clean, vanilla, asynchronous ES6 JavaScript for both frontend elements and Express routes. Framework builders, compilers, or packers are banned.
* **Comment Policy:** Comments must explain *why* a particular piece of logic or architecture constraint exists, *never what* the script is line-by-line doing. Avoid redundant code commentary.
* **Error Handling Mandate:** Never swallow, catch-and-ignore, or silently pass an error. Every catch block must log the failure to the console and return a clear, structured JSON error response status payload to the client browser view.

## 5. Testing Scope & Constraints
* Automated tests driven natively via `node --test` must execute locally to validate database script behavior before Pull Request reviews.
* Mandatory Automated Test Coverage:
  * Requirement R7: The hierarchical database sorting query routine (overlap score descending, then random tie-breaker).
  * Requirement N3: The 15-card daily cap log query calculation.
  * Plus every test a ticket's "Done when" lists, for example the cap-over-exhausted rule and `shared_blocks` in ticket 05, N7 in ticket 07, the card and match-details routes in ticket 08, R3 and N6 in ticket 12, and R10 in ticket 13.
* Frontend layout validations, forms, and views are verified by hand at a mobile screen layout width; they do not use automated browser scripts.

## 6. Absolute System Directives ("The Never List")
* **Never** install any third-party npm package, library, or dependency without explicitly asking for permission in chat first.
* **Never** modify, alter, or touch code files outside the boundary of the specific feature ticket you are actively assigned to.
* **Never** push source code changes directly to the stable `main` branch or merge your own Pull Requests.
* **Never** commit, upload, or stage an environment variable `.env` file containing database passwords, ports, or secrets into the repository history.
* **Never** build SQL by joining strings with user input.

## 7. Data Handling Rules
* Every query uses `pg` parameterized placeholders (`$1`, `$2`, …) through the connection pool. Never build SQL by joining strings with user input.
* All operational timestamp properties must be generated and stored natively in UTC format, converting to Asia/Amman timezone constraints only when counting the daily cap and checking birthdays.