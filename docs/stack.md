# Technology Stack

## 1. Core Tooling Manifest
* Frontend Viewport: HTML5 / CSS3 / Vanilla JavaScript (Designed mobile-first, zero build-step compilation overhead); photos are shrunk in the browser with the built-in Canvas API
* Typeface: Plus Jakarta Sans (weights 400, 500, 600, 700) from Google Fonts, linked in `/public/index.html`, with the system sans-serif stack as the fallback (decided 2026-12-12). It is the only outside resource the page loads.
* Backend Runtime: Node.js with Express framework (Single-language script execution environment)
* Database Layer: Managed PostgreSQL via Neon Free Plan (Compute sleeps after 5 minutes idle; data is safely kept persistently)
* App Hosting Tier: Render Hobby Workspace (Static frontend asset hosting and server route management from a single instance)
* Deployment: Render automatic repository deployment tracking is disabled. Production builds are triggered manually via Render incoming webhooks only when a Git release tag is verified.
* Code Testing Runner: Node.js Built-In Test Runner (`node --test` executed locally for automated query string validation)
* Core Utilities: `pg` library connection pool (native database driver), `dotenv` (local environment variables coordinator), Node's built-in `crypto.scrypt` for password hashing (no extra package), `canvas-confetti` (one small ISC-licensed browser script, version 1.9.4, saved in `/public/vendor/` and loaded with a plain `<script>` tag, no build step) for the one-time burst on Screen 4
* Workspace Sandbox: GitHub Repository, VS Code Editor, Claude Pro Extension Tutor

## 2. Documented Stack Rejections & Trade-offs
* Rejected Frontend Frameworks (React/Vue): Avoided because the application requires only 5 responsive screens; vanilla code removes compilation overhead and web-pack debugging hours.
* Rejected Heavy Database ORMs (Prisma/Sequelize): Avoided to eliminate abstraction latency. Writing raw SQL strings with the native `pg` pool driver keeps queries clear, predictable, and simple to debug.
* Rejected Document Stores (MongoDB/Firebase): PostgreSQL chosen to execute relational inner joins natively at query time to derive mutual match states.
* Rejected Render Postgres Free Tier: Explicitly REJECTED because Render free databases expire after 30 days and are permanently deleted 14 days later, whereas Neon preserves data with no structural expiration date.
* Rejected Heavier Celebration Effects (Lottie, GIF or video confetti): bigger files and an extra player for a 1.5-second moment; a static confetti background was also rejected because it made the modal look busy.
* Rejected Image Hosting (Cloudinary, S3, Firebase Storage): free tiers need a card or expire, and they add a second service; small compressed photos fit in the Neon database instead.
* Rejected Typed Photo URLs: nobody on a phone has a public image link ready; the gallery picker replaced them on 2026-11-19.
* Rejected `bcrypt` / `argon2` packages: `bcrypt` needs native compilation and `argon2` adds a dependency; Node's built-in `crypto.scrypt` is a strong password hash with nothing to install.
* Rejected WebSockets: fully supported by Render free tiers, but in-app text messaging is out of scope per N1.
* Rejected our own SMTP server: sign-up codes (R2) go through Brevo's REST API with Node's built-in `fetch`, so there is no mail server to run and no package to install. The free plan sends 300 emails a day.