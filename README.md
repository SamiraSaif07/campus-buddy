<div align="center">
  <img src="docs/banner.svg" alt="Campus Buddy — Platonic ASU Student Matcher" width="100%" />

  <br /><br />

  ![Status](https://img.shields.io/badge/Status-MVP%20Complete%20(60%20Tests%20Passing)-2E7D32?style=for-the-badge)
  ![University](https://img.shields.io/badge/Campus-ASU%20Jordan-E07A5F?style=for-the-badge)
  ![Track](https://img.shields.io/badge/IEEE%20WIE%20JS-Mentorship%202026-4A5568?style=for-the-badge)

  <p>
    <strong>Turn awkward lecture gaps into genuine campus friendships and study sessions.</strong><br />
    Built exclusively for undergraduates at <strong>Applied Science Private University (ASU)</strong>.
  </p>
</div>

---

## 📱 Mobile MVP Walkthrough

| 1. Verified Campus Gate | 2. 5×5 Break Schedule | 3. Schedule-First Deck | 4. Mutual-Consent Reveal |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/welcome.png" alt="ASU Email Verification Gate" width="210"/> | <img src="docs/screenshots/schedule.png" alt="Weekly Lecture Break Grid" width="210"/> | <img src="docs/screenshots/deck.png" alt="Campus Buddy Discovery Deck" width="210"/> | <img src="docs/screenshots/match.png" alt="Buddy Found WhatsApp Reveal" width="210"/> |

---

## ✨ Core Features & Safety Guardrails

Campus Buddy is engineered from the ground up to feel warm, safe, and strictly platonic—avoiding the noise of crowded university WhatsApp groups and the ambiguity of open social apps.

* **🎓 `@students.asu.edu.jo` Verification Gate:** Every account is tied to an official ASU student email address so you always know you are connecting with a real peer on campus.
* **🗓️ 5×5 Weekly Lecture Break Grid:** Map your free gaps across `Sun–Thu` (`8:30 AM – 4:00 PM`). The matching engine ranks students by overlapping campus availability and shared favorite study spots (e.g., *IT Faculty Lab*).
* **🛡️ Comfort-First Discovery Filters:** Choose between **`Only Girls`**, **`Only Boys`**, or **`Both`**—enforced bidirectionally so two students only see each other when both preferences align.
* **🤝 Zero Cold DMs (Mutual Reveal):** Instagram handles and WhatsApp numbers stay completely hidden until **both** students say yes, unlocking a one-tap **`Open WhatsApp`** hand-off.
* **⏱️ Intentional Daily Pace:** A **15-card daily swipe cap** keeps discovery thoughtful and prevents mindless scrolling, backed by a **3-strike moderation policy** (automatic ban on a fourth violation).

---

## 🚀 Deployment & Closed-Beta Status

Unlike single-user AI utilities that can be opened immediately to the public internet, **Campus Buddy is a two-sided verified university network**:

| Milestone | Status | Details |
| :--- | :--- | :--- |
| **Full-Stack MVP (Phases 1–4)** | ✅ Complete | Auth, profile & photo editor, `5×5` schedule matcher, swipe deck, and WhatsApp reveal. |
| **Automated Test Suite** | ✅ Complete | **60 passing tests** covering auth rules, bidirectional gender filters, swipe caps, and match reveals. |
| **Closed ASU Student Beta** | 🔜 Next | Clearing local demo seed data and enabling live `@students.asu.edu.jo` OTP email delivery prior to public URL rollout. |

> **Interested in joining the ASU closed beta or testing the next release?**  
> Follow our student rollout updates on Instagram at **`@campusbuddy.asu`** or check out our full V2 product roadmap in [`docs/future-work.md`](docs/future-work.md).

---

## 🛠️ Tech Stack & Local Setup

* **Frontend:** Vanilla HTML5, CSS3 (custom mobile-first design system), JavaScript
* **Backend:** Node.js, Express
* **Database:** PostgreSQL (Neon DB)

### Run Locally in 3 Steps
```bash
# 1. Clone and install dependencies
git clone [https://github.com/SamiraSaif07/campus-buddy.git](https://github.com/SamiraSaif07/campus-buddy.git)
cd campus-buddy
npm install

# 2. Configure your .env file (DATABASE_URL) and seed demo profiles
node --env-file=.env seed/seed.js --reset-demo

# 3. Start the local server (recommended viewport: 390px mobile view)
npm start