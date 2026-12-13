Campus Buddy — Future Work, V2 Roadmap & Launch Playbook

Author: Samira Sweidan

Context: Captured post-MVP (Phase 4 complete, 60/60 tests passing) ahead of Demo Night (December 12, 2026)

Purpose: A complete, uncondensed blueprint of every post-MVP engineering upgrade, safety guardrail, ASU campus utility, peer collaboration, and faceless launch strategy so nothing is forgotten when returning to Campus Buddy after a while.

1. Pre-Launch Security, Verification & Clean-Slate Rollout (V1 Public Readiness)

Before sharing Campus Buddy outside a controlled demo environment, the MVP must transition from a seeded prototype into a verified, production-safe application for Applied Science Private University (ASU) students.

1.1 Real @students.asu.edu.jo Email OTP Verification

Current MVP State: Sign-up checks the @students.asu.edu.jo email domain format and validates against a shared demo verification code (SEED_DEMO_PASSWORD / ASU2026) so the presentation walkthrough works reliably without email infrastructure.

V1 Production Upgrade:

Integrate a free transactional email API (Resend — 3,000 free emails/month, or Brevo — 300 free emails/day) to send a unique, time-limited 6-digit One-Time Password (OTP) directly to the student's @students.asu.edu.jo Microsoft 365 / Outlook inbox.

Store hashed OTPs with a 10-minute expiration timestamp and attempt rate-limiting in PostgreSQL so nobody can register using someone else's university ID.

1.2 Mandatory Community & Academic Conduct Rules Gate

Problem to Prevent: Any student-facing platform with profile cards risks being misunderstood or misused as a dating app, which undermines student trust and safety at ASU.

V1 Production Upgrade:

Present a mandatory Community & Academic Conduct Pledge screen immediately after first login before a user can enter the Deck or edit their profile.

Require explicit acknowledgment of clear rules:

Strictly Platonic & Academic: Campus Buddy is exclusively for study sessions, campus hangouts, and student community—zero tolerance for flirting, romantic solicitation, or harassment.

Real University Accountability: Every profile is tied to a verified @students.asu.edu.jo student ID.

Zero-Tolerance Enforcement: Any misuse results in immediate account suspension and permanent ban of the student's university email.

1.3 Database Clean-Slate & Rollout Sequencing

Step 1 — Wipe Demo Seed Data: Remove the 20 fictional AI-generated student profiles from the Neon PostgreSQL production database (or spin up a clean production Neon branch while keeping the demo branch intact for portfolio walkthroughs).

Step 2 — Closed Friends Beta (6–15 Students): Invite a small group of trusted friends and IT classmates first, framed strictly as a technical favor ("I built this and need honest beta testers to try to break it and find bugs before launch"). This ensures real profiles populate the Deck before wider promotion.

Step 3 — Controlled Campus Expansion: Open registration to wider ASU WhatsApp groups and student pages once at least 15–20 real profiles are active so new sign-ups never land on an empty deck.

2. Core Product Features (V2 Engineering Roadmap)

2.1 Moderated In-App Chat & 3-Strike Safety System

Why It Matters: Many students—especially first-years and female students—prefer chatting inside the app to coordinate a study session before sharing their personal WhatsApp number or social handles.

Key Capabilities:

Mutual-Match Messaging: Unlock a clean, lightweight in-app chat thread as soon as two students mutually match (Buddy found!), while keeping personal WhatsApp/social reveals optional or secondary.

Report & Block Button: Add an accessible Report / Block action on every profile card, match screen, and chat header, writing directly to a reports table in PostgreSQL with reason categories (harassment, dating/inappropriate intent, fake profile, spam).

3-Strike Warning & Auto-Ban Engine:

Strike 1: Formal warning banner + temporary cooldown.

Strike 2: Final warning + restricted visibility.

Strike 3: Permanent ban tied to the student's @students.asu.edu.jo email address so they cannot re-register. Only after they submit an appeal for me to see will I choose to let them back in or permanently remove them. There will be a problematic meter involved to keep track of each email's obediance to the rules.

2.2 Opt-In "Free Right Now" Mutual Buddy Pings (Time-Aware Notifications)

Product Intuition: Avoid annoying, generic re-engagement spam ("Come meet friends on Campus Buddy!"). Instead, deliver genuinely useful, real-time utility anchored in Jordan local time (Asia/Amman) and each student's 5×5 weekly lecture schedule (Sun–Thu, 8:30–4:00).

How It Works:

When a lecture gap begins (e.g., 11:30–1:00), Campus Buddy checks which existing mutual matches also marked 11:30–1:00 free on that day.

Sends a single, high-value notification: "You have a free break right now (11:30–1:00) — 2 of your buddies (Lina & Dana) are also free on campus!"

Privacy & User Control:

Works only between students who already have a mutual connection.

Controlled by an explicit opt-in toggle in the "me" profile section ("Notify my buddies when I'm free"), allowing students to mute availability pings in one tap whenever they want quiet solo study time or leave campus early.

Displays each free buddy's current intent (Study, Hangout, or Both) and favorite ASU spot (e.g., IT Faculty Lab, Main Library) to make saying hi effortless.

2.3 Professor Office Hours Overlap & Collaboration with Nahil (asu-support.netlify.app)

Strategic Value: Anchors Campus Buddy unmistakably as an essential academic utility rather than a social/dating app, while fostering real collaboration between two second-year student builders at ASU.

Split Architecture (Zero Duplication, Maximum Utility):

Inside Campus Buddy (Schedule-Aware Overlap Engine):

Store structured faculty office-hour blocks (Sun–Thu, 8:30–4:00), room numbers (e.g., IT Building, 2nd Floor), and one-tap Microsoft Teams contact links (since ASU students primarily message professors on Teams).

Automatically intersect each professor's office hours with the logged-in student's 5×5 free lecture grid, displaying a clear green badge (e.g., "Overlaps with your 11:30–1:00 break") so students never have to manually calculate whether they can visit a doctor between lectures.

Start with the Faculty of Information Technology (FIT) first, then expand to Pharmacy, Engineering, Design, and Allied Health.

Cross-Linking with Nahil's ASU Support Hub (asu-support.netlify.app):

Nahil built an awesome, comprehensive IT Faculty student guide featuring professor office-hour lookups, study plans (الخطط الدراسية), OneDrive question banks (بنك الأسئلة), MyASU portal guides, and Community Service Points (نقاط خدمة المجتمع) rules.

Rather than copying or competing with her work, add a dedicated "ASU Academic Hub (by Nahil)" integration card inside Campus Buddy (and beneath professor listings) that links straight to asu-support.netlify.app for full study plans, question banks, and community service forms.

Reach out to Nahil after Demo Night to propose a mutual cross-link (Campus Buddy links to her Academic Hub; her Academic Hub links to Campus Buddy for finding study partners) and potentially share a clean JSON/database feed for semester office-hour updates.

2.4 ASU Competitions, Hackathons & Event Team-Finder Board

Problem Solved: ASU hosts frequent hackathons, programming contests, and faculty competitions that require team registration. Solo students or incomplete squads currently post in massive 500-person WhatsApp groups where messages get buried within minutes.

How It Works (Starting with the IT Faculty):

A dedicated Team-Finder Board organized by upcoming campus competitions, hackathons, and tracks.

Teams or solo students post structured "Team Nudges" containing:

Event & Track: Which competition and category they are entering.

Current Roster: Who is already on the team (so browsing students can spot mutual classmates or friends).

Open Roles Needed: Clear tags for missing skill sets (e.g., Backend / Technical, Frontend / UI Designer, Presenter / Pitcher, Problem Solver).

Students looking for a team can filter by competition or role and connect directly—reinforcing Campus Buddy's core mission of platonic, academic teamwork.

2.5 Curated ASU Campus Directory & University News Hub

Problem Solved: Incoming first-year students currently walk around campus scanning random QR codes or asking upperclassmen just to find essential student clubs, lost-and-found pages, and faculty announcements, or find them too late and potentially miss out on possible opportunities, events, and benefit.

Organized Directory Structure:

Official Faculties & Campus Utilities: @fiters.asu (Faculty of IT), @asu.lostfound (ASU Lost & Found), @aspu.vibes (ASU Vibes).

Student Clubs & Tech Communities: @asucodingclub (ASU Coding Club), @gdgasu (GDG on Campus ASU), @rc.asu (ASU Robotics Club), @vision.club.asu (Entrepreneurship & Innovation Club), @cureclubasu (Allied Health Club), plus clubs from other faculties as the directory grows.

Campus Culture & Fun: @asu__cats (Asu's cats) and @a.s.u.e.m1 (ASUEM confessions & memes) categorized cleanly under Campus Culture so first-years feel plugged into the lighter side of student life too.

Smart Major-Based Suggestions: Automatically surface relevant faculty pages and clubs based on the student's profile (e.g., highlighting @fiters.asu, @asucodingclub, @gdgasu, and @rc.asu for Computer Science and Software Engineering students).

Optional ASU News Feed: Aggregate key official ASU Facebook announcements into a clean, skimmable campus news tab so students don't miss registration deadlines or campus-wide updates.

2.6 Virtual ASU Faculty Study Halls & Focus Desks

Concept: Live, faculty-specific virtual study rooms (IT Hall, Pharmacy Hall, Design Studio, Allied Health) where students study together silently with avatar-only presence (no webcams, no awkwardness), inspired by elif.codes on insta, her Setuply project, and the forest app focus pomodoro.

Mechanics:

Synchronized Pomodoro focus timers (e.g., 25 min focus / 5 min break, 15/5, 50/10 or 40/10, 75/15). 

Completing focus sessions earns study coins, which students spend to customize their virtual study desk (plants, coffee mugs, laptops, stationery, and anime desk trinkets), which they can later choose to show off if they choose to study with other ASUers in the live study halls(faculty halls or general all faculties study hall, user's choice).

allows to put a small status, size of a bio, in their studying profile. And their pfp and profile info is hidden to avoid stalking and unfocused behavior, instead of their real profile pic we create a cartoon avatar they can choose to style however they want. Accesorries can be bought with your focus coins., user's choice to show their Full name or first name only, 

2.7 Sharespot-Inspired Interactive Interest Shelves

Concept: Expand student profiles beyond static text prompts with visual, interactive shelves heavily inspired by Sharespot, will show at the end when you scroll towards the last section on someone's profile card.

Mechanics:

Students curate favorite books, games, films/anime, or music tracks on a visual shelf, each paired with a short personal mini-blurb explaining why they love it—giving matches an effortless, authentic icebreaker. 

Hobbies and interests tags will stay, for a quick overview on someone deciding if they like the person, and the in depth interests exists alongside it, not instead of it.

3. Faceless Brand, Marketing & Community Growth Strategy (@campusbuddy.asu)

3.1 Separating Personal Identity from the Product Brand

Launch and operate Campus Buddy under a dedicated official project brand (@campusbuddy.asu on Instagram and a dedicated support email) rather than a personal phone number or personal social account.

Keeps personal privacy intact while still allowing you to proudly feature "Creator & Lead Developer of Campus Buddy" on your CV, GitHub, and software engineering internship applications.

3.2 Zero-Actor, Gen-Z Native Content Formats

All promotional content can be produced without showing your face or hiring actors:

Green-Screen Cat Meme Reels: Direct relatable, funny ASU scenarios using green-screen cat meme templates—tapping directly into ASU's existing campus cat humor so students share them organically in group chats without feeling marketed to, funny and quickly shared across gen z. Use up to date memes(ex: "In this town everyone has friends during their break times except me HUZZ HUZZ HUZZ", etc).

First-Person Campus POVs (Hands/Phone Only): Film a coffee cup or laptop on an empty ASU bench with relatable captions ("POV: You have a 2-hour break between lectures at ASU and everyone you know is in another building…"), cutting into a clean screen recording of matching on 11:30–1:00 using the fictional demo profiles. Or ("POV: You're trying to find a teammate for the upcoming hackathon"), cutting into the team finder section of campus buddy. Can be used to promote an existing hackathon and them to you, reach out to them and ask.

irasutoya-Style Anime Sticker Carousels: Short, relatable Instagram carousels matching the exact sticker art style inside the app (e.g., "4 types of ASU students surviving a 500-person WhatsApp group" or "First-year survival starter pack at ASU"), relatable and silly irasutoya skits.

3.3 Mutual-Value Outreach to Student-Led ASU Accounts

Once 15–20 real beta testers are active on the app, message the student-run ASU Instagram pages featured in the ASU Campus Directory (@asu.lostfound, @aspu.vibes, @a.s.u.e.m1, and faculty clubs):

"Hey! I'm a 2nd-year CS student at ASU and built a free, student-led platform called Campus Buddy to help students find study partners during matching lecture breaks—and I featured your page in our new-student ASU Directory so incoming first-years can easily find you. Would you be open to sharing our post on your story to help spread the word?"

Because their account is already showcased inside the app, outreach becomes a genuine community win-win rather than a cold ask.

4. Phased Execution Checklist (When Returning to Campus Buddy)

[ ] Sprint 1 — Production Auth & Safety: Swap shared demo code for Resend/Brevo 6-digit @students.asu.edu.jo email OTPs, add the mandatory Conduct Rules gate, and build the Report/Block + 3-strike table.

[ ] Sprint 2 — Closed Beta & Nahil Collab: Wipe demo seeds on production DB, onboard 10–15 friends as beta testers, and reach out to Nahil (asu-support.netlify.app) to cross-link her Academic Hub with Campus Buddy's Professor Office Hours overlap tool.

[ ] Sprint 3 — In-App Chat & Free-Window Pings: Build mutual-match messaging and opt-in Jordan-time (Asia/Amman) free lecture block notifications.

[ ] Sprint 4 — Campus Hub & Team-Finder: Launch the IT Faculty Competition Team-Finder board and the categorized ASU Clubs & News Directory, alongside @campusbuddy.asu cat-meme & POV launch Reels.

[ ] Sprint 5 — Retention & Personality: Build avatar-only Faculty Study Halls (Pomodoro + desk coins) and Sharespot-inspired interactive interest shelves.