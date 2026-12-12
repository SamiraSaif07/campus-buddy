# 11 Profile form and save

**Why**
New students need a profile before anyone can see them, and existing students need to edit it as their timetable changes. (R5, R6, R14, R15, N5, N6, N8, Screen 2)

**Done when**
* Screen 2 shows the Edit tab from design.md, Screen 2: the progress card, the grouped white cards (Basics, Campus & schedule, Prompts, Interests, Contact & socials), doodle spots, and the 5×5 grid with its counter. (Ticket 12 builds the photo wall.)
* Gender preference appears after Gender is chosen and reacts to it: Female shows Only Girls / Both, Male shows Only Boys / Both, defaulting to their own gender.
* The Interests picker shows the 42 tags in `interests.md` by category, allows up to 8, and dims the rest at 8.
* WhatsApp is typed after a fixed +962: exactly 9 digits, saved as `962` plus those 9 digits (12 digits in total); Instagram, Discord and X are optional.
* The Preview tab shows the student's own card using the Screen 3 card component, with no Pass or Connect, built from the form's current values so it also works before the first save.
* The prompt picker offers the 20 prompts in `prompts.md` and greys out prompts already used; answers stop at 150 characters.
* Save is rejected, with each problem field marked, if any of the 11 required inputs is missing, the WhatsApp number is not `962` plus exactly 9 digits, any answer is over 150 characters, an interest tag is not in `interests.md` or there are more than 8, or `gender_preference` is neither the student's own gender's option nor `Both`; the server enforces the same rules.
* The first successful save creates the Student row with a random `STU_` id, the email from Screen 1 and `password_hash` made from the password held since sign-up, stores the id in LocalStorage, drops the plain password from memory, and routes to Screen 3.
* The 5×5 grid saves as the 25-element `schedule_blocks` array (index = day × 5 + block, Sunday first) and reloads with the same cells selected.
* Birthday, if picked, is saved as `MM-DD` with no year; MBTI, if picked, is one of the 16 types in data-model.md; the server rejects any other value.
* Opening Screen 2 from "Me" loads the saved values; saving overwrites them in place.
* Gender is read-only after the first save, and the server refuses a save that changes it (decided 2026-12-12).
* There is no free-text "About me" field.
* Empty, loading and error states match design.md, Screen 2.

**Touches**
Screen 2 in `/public`, profile route in `/server/routes`, `students`
