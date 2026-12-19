# Design

Five screens, mobile-first. Every field named below exists in `data-model.md`. Example data uses realistic ASU students. Layout, states and wording here are the reference for every screen ticket in `tickets/`.

## Visual system

**Layout**
* Designed for a 390–420px phone width, one column.
* On a laptop or projector, the app sits in a centered phone-width column on the cream page background; it never stretches into wide multi-column layouts.

**Colour** (4 colours plus charcoal text)

| Role | Colour | Used for |
| :--- | :--- | :--- |
| Page background | Warm Cream `#F7F3EE` | Every screen's background |
| Surfaces | White `#FFFFFF` | Cards, inputs, list rows, modal sheet |
| Primary accent | Terracotta Coral `#E57C5A` | Connect, Save, Continue, Verify, active tab, badges, progress bar, "Main photo" badge, the logo's coral circle |
| WhatsApp | Deep Sage `#3E8E76` | Every Open WhatsApp button and WhatsApp icon button (Screens 4 and 5) |
| Secondary accent | Sage Mint `#BCE0D3` (pills) and `#4BA38A` (icons) | Overlap Score pill (with a clock icon), Favourite ASU spot pill, picked interest pills, free cells in the grids, verified tick. The card's buddy preference pill uses the lighter mint `#E8F3EE` (Figma, Screen 3). |
| Text | Charcoal `#1E1E1E` | All body text and headings |
| Placeholder | Warm neutral `#EFE9E0` | Empty photo or prompt places in the card's zig-zag, loading placeholders |

**Typography** (decided 2026-12-12)
* **Plus Jakarta Sans**, loaded from Google Fonts in `/public/index.html` with weights 400, 500, 600 and 700 only, and set in `/public/styles.css` with the system sans-serif stack as the fallback (`system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`).
* Body text 400; secondary labels 500; buttons, pills and field labels 600–700; headings and names 700. Nothing is set heavier than 700.

**Contrast rules** (checked against WCAG AA)
* Charcoal on cream (15:1), white (17:1) or sage pills (11.7:1): fine for all text.
* **Every label and icon on coral is charcoal** (5.8:1). White on `#E57C5A` is only 2.85:1, under even the 3:1 large-text minimum, so white is never used on coral.
* White on deep sage `#3E8E76` is 3.9:1: only for **bold labels of 19px or larger** and icons (the WhatsApp buttons).
* Never use coral, `#3E8E76` or `#4BA38A` for body text on cream or white. They are for buttons, icons and accents only; coral-coloured text uses the darker `#B4441C` (5.5:1).
* Disabled coral buttons use `#F6B79F` with a charcoal label; disabled WhatsApp buttons use `#A9CFC2` with a charcoal label.

**Personality**
Friendly, cozy and campus-oriented. Three spot illustrations sit centred on cream with no border: the Prompts card, the Interests card and the Interests picker header (Screen 2). They are the project owner's sticker picks, kept for Demo Night (decided 2026-12-12) as static files in `public/assets/stickers/` (`prompts-jump.png`, `interests-wink.png`, `picker-sparkle.png`), so each can be swapped by replacing one file. Empty states leave room for more doodles later. Colour inspiration came from Tantan; only the palette mood is borrowed, never its logo, mascot or screens.

**Motion**
* A swiped card slides off in about 0.3s; with reduced motion enabled the next card simply replaces it.
* Every gesture also has a visible button (swipe left = Pass, swipe right = Connect).
* A new match plays a one-time confetti burst (`canvas-confetti`, coral `#E57C5A`, sage `#BCE0D3` / `#3E8E76` and gold `#E8B54A`) for about 1.5s when Screen 4 opens, then clears; reopening a buddy from Screen 5 plays no confetti. With reduced motion enabled there is no burst.

## Navigation

* **Bottom tab bar** on Screens 2, 3 and 5: **Me** (Screen 2) · **Deck** (Screen 3) · **Buddies** (Screen 5, with a count badge). The active tab has a coral icon, a bold charcoal label and a short coral bar above it. Screens 1 and 4 have no tab bar, and neither does Screen 2 while a new student fills it in for the first time (there is no deck or buddy list to visit yet).
* No session in LocalStorage → Screen 1, welcome view.
* Screen 1 welcome, **Sign up with university email** → sign-up view → code view → Verified → Screen 2.
* Screen 1 welcome, **Log in** → log-in view → correct email and password → Screen 3. Returning students never see the code view.
* Sign-up with an email that already has an account → error with a link to the log-in view.
* Saved session the server accepts → Screen 3; a session it rejects → Screen 1.
* Screen 2, Save Profile succeeds → Screen 3.
* Screen 3, scrolling the card shows the zig-zag, interests and free blocks; the Pass and Connect buttons stay visible.
* Screen 3, a right-swipe that completes a mutual match → Screen 4 modal over Screen 3; "Continue matching" closes it and shows the next card.
* Screen 5, tap a buddy → Screen 4 modal over Screen 5; "Back to Buddies" closes it.
* The Me, Deck and Buddies tabs work in every Screen 3 state, including Daily Cap Reached and Deck Exhausted.

## Screen 1 — Welcome, Sign Up & Log In

**Serves:** R1, R2, R12, N9

**Layout, five views**
1. **Welcome view:** the Campus Buddy logo (two overlapping circles, coral and sage, with small smiles), the name "Campus Buddy", the line "Find a study or hangout buddy at ASU.", the pledge in a sage pill ("Strictly for platonic study buddies and campus friends at ASU."), a coral **Sign up with university email** button, a white **Log in** button with a charcoal outline, and the small line "ASU students only · @students.asu.edu.jo".
2. **Sign-up view:** back arrow; heading "Sign up with your university email"; the line "We use it to check you're an ASU student. Nobody else sees it."; **University email** (`email`), placeholder `202XXXXXX@students.asu.edu.jo`; **Create a Campus Buddy password** with a show/hide eye button and the hint "Your Campus Buddy password, not your ASU portal password."; the pledge pill; the error banner slot; a coral **Continue** button.
3. **Code view:** back arrow; lock icon in a sage circle; heading "Enter your 6-digit campus code"; "We emailed it to `<email>`" with a **Change email** link; six digit boxes (one real input underneath, so pasting and screen readers work); the note "It works for 10 minutes. Can't see it? Check your junk folder." in a dashed box; the error banner slot; a coral **Verify** button; "No code yet? **Resend code**", which counts down ("Resend code in 45s") until a new one may be sent.
4. **Verified view:** sage tick, "Verified", "You're in, ASUer. Let's set up your profile." and a coral **Set up my profile** button to Screen 2. The app does not know the student's name yet; ASU emails are student numbers.
5. **Log-in view:** back arrow; heading "Welcome back, ASUer"; the line "Log in with your university email and your Campus Buddy password."; **University email**; **Campus Buddy password** with the eye button; the error banner slot; a coral **Log in** button; "New here? **Sign up**". A correct email and password go straight to Screen 3, with no code step.

No Student row is created on this screen. After sign-up, the email and the password are carried to Screen 2 in frontend state and stored (the password only as `password_hash`) on the first Save Profile.

**Empty state**
* Sign-up view: both fields blank, Continue disabled until both have text.
* Code view: six empty boxes, the first outlined in charcoal, Verify disabled, Resend code counting down from 60 seconds.
* Log-in view: both fields blank, Log in disabled until both have text.

**Loading state**
* Sign-up: Continue shows a spinner and "Sending your code…" while the server checks the email is free and sends the code; both fields are locked.
* Code: Verify shows a spinner and "Verifying…"; the boxes are locked; Resend is hidden.
* Log in: Log in shows a spinner and "Logging in…"; both fields are locked.

**Error state**
* Email not in the student format (R1): banner "Use your ASU student email, e.g. 202400000@students.asu.edu.jo." The field keeps the text and is outlined.
* Email already registered (R12): banner "This email already has an account." with a **Log in** link.
* Password under 8 characters: the password field is outlined with "At least 8 characters" under it.
* Wrong code (R2): banner "That code is not correct. 4 tries left." The boxes clear and are outlined. After the fifth: "Too many wrong tries. Send a new code to carry on."
* Expired or used code (R2): banner "That code has run out. Send a new one."
* Email could not be sent (R2): banner "We couldn't send your code. Try again in a moment." with **Retry**.
* Resend code: a sage note "New code sent. Only the newest one works."
* Wrong log-in (R12): banner "Incorrect email or password." for both an unknown email and a wrong password, so the screen never reveals who has an account. The email is kept; the password clears.
* Network failure: banner "Can't reach Campus Buddy right now. Check your connection and try again." with **Retry**; input is kept.

**Full state**
* Sign-up: `202410587@students.asu.edu.jo` and a 10-character password, Continue enabled.
* Code: six digits typed, Verify enabled; on success the Verified view shows, then Screen 2.
* Log in: the demo account `202400000@students.asu.edu.jo` with its password goes straight to Screen 3.

## Screen 2 — The 'Me' Profile

**Serves:** R3, R5, R6, R14, R15, N5, N6, N8

**Header:** the logo, the title ("Set up your profile" the first time, "My profile" after), and a coral **Save** button top-right (charcoal label). Under it, **Edit | Preview** tabs; the active tab has a charcoal bold label and a coral underline.

**Edit tab, top to bottom** (rounded white cards on cream; required items marked *)
1. **Progress card:** "8 of 11 required things done" with a coral bar and the percentage; "All set! Your card is ready." at 11 of 11.
2. **Your photos:** a photo wall of four slightly tilted frames, like photos hung on a wall. "Main photo" (coral badge, large, 20:21, required) and "Photo 2" (sage badge, small square, required); a circle and a square that are optional, dashed, with a + and no labels. Each frame has the shape its photo has on the card. Tapping an empty frame opens the phone's gallery (`<input type="file" accept="image/*">`); tapping a photo opens it to be framed again. The "Frame your photo" screen shows the photo inside the frame's shape with the rest veiled, a Zoom slider, **Choose another** and **Use photo**; the framed part is shrunk in the browser before it is saved (R3). A filled frame shows a small × to remove it.
3. **Basics:** First name* and Last name*; Gender* (Female / Male pills; read-only after the first save, with the note "Gender can't be changed once your profile is saved.", decided 2026-12-12); **Who you'd like to meet*** appears once Gender is chosen and reacts to it: Female shows **Only Girls** (selected by default) / **Both**, Male shows **Only Boys** (default) / **Both**. Then Birthday (month and day) and MBTI rows that open a picker.
4. **Campus & schedule:** Major*, Academic year* and **Favourite ASU spot** rows; **Looking for a buddy to…*** pills (Study / Hangout / Both); the 5×5 free-block grid with "6 free blocks selected".
5. **Prompts:** a spot illustration, then up to 3 prompt cards. A filled prompt shows the question, the answer and an edit button; an empty one is a dashed "Add a prompt" box (the first is required and tinted). The picker offers the 20 prompts in `prompts.md`, already-used ones greyed out, with a live "0/150" counter.
6. **Interests:** a spot illustration, the picked tags as sage emoji pills with "5/8", and **Edit interests**, which opens the Interests picker.
7. **Contact & socials** ("Shared with a buddy only after you both swipe right."): WhatsApp number* with a fixed **+962** box, then optional Instagram, Discord and X / Twitter, each with its icon.
8. The tab bar (Me active), except during first-time setup.

**Interests picker** (full screen): close ×, "Your interests" and a "5/8" counter; a spot illustration; "Pick up to 8. They help you find your kind of people."; "Your picks"; then the five categories from `interests.md` as pills with + (picked pills turn sage with ✓). At 8 picks the rest dim and a note says "That's 8! Remove one to pick another." A coral **Done** returns to the Edit tab.

**Preview tab:** the student's own card exactly as others see it in the deck (Screen 3 layout), scrollable, with no Pass or Connect buttons. A buddy preference of `Both` shows as "Study & Hangout" here, as on every card; the selector in the Edit tab keeps the label **Both**. The overlap pill reads "Matching windows show here", since overlap depends on who is looking.

**Empty state** (new student)
Empty frames, blank fields, gender preference hidden until Gender is chosen, three dashed prompt boxes, three dashed interest boxes, empty grid ("0 free blocks selected"), progress "0 of 11 required things done", Save disabled. No tab bar.

**Loading state**
* Preparing a photo: the frame shows a spinner and "Preparing photo…"; Save is disabled until it finishes.
* Opening for edit: grey `#EFE9E0` bars in place of each card until data arrives.
* Saving: Save shows a spinner and "Saving…"; the form is locked.

**Error state**
* Not an image, or still over 100 KB after shrinking (R3): banner "That file isn't a photo. Pick a JPG, PNG or WebP image." and the frame is outlined in red.
* Missing required item (R5): each problem is outlined with one line, e.g. "Add a second photo. Two photos are required.", "Answer at least one prompt", "Enter the 9 digits after +962, e.g. 791234567"; the page scrolls to the first.
* Prompt answer over 150 characters: the counter turns coral-text at 150 and typing stops.
* Network failure on save: banner "Couldn't save your profile. Your changes are still here." with **Retry**.

**Full state**
Lina Haddad, Female, Only Girls, birthday 03-14, INFJ; Computer Science, Second Year, Favourite ASU spot 360 Square, Study, 6 free blocks. Main photo, Photo 2 and the circle filled. Prompts: "My go-to spot on campus is… because…" → "360 Square between lectures, because the shade and the falafel stand win every time." and "The class I'd happily explain to anyone is…" → "Structured Programming. I tutor it, so bring your loops!" Interests (7/8): 💻 Coding, 🥇 Competitive programming, ♟️ Chess player, 🎌 Anime, 📚 Big bookworm, 🎧 Creating playlists, 🧩 Puzzles. WhatsApp +962 791234567, Instagram `@lina.codes`. Progress 11 of 11, Save enabled.

## Screen 3 — The Main Swipe Deck

**Serves:** R7, R8, R9, R10, R14, R15, N3, N4, N5, N7

**Layout**
1. **Header and tab bar:** the logo and "Campus Buddy" at the top; the tab bar at the bottom with Deck active (see Navigation).
2. **One card at a time** (white, rounded), which **scrolls vertically inside itself** (R14). There is no flip.
   * **Top:** the main photo; **First Last** name in large charcoal text, with the "🍰 B-DAY TODAY!!" tag on the photo when it applies (R10); the Overlap Score pill ("3 matching windows", or the R8 notice); the buddy preference pill (`Study` and `Hangout` read as stored; a stored `Both` reads **"Study & Hangout"**, decided 2026-12-12); Major · Academic year.
   * **Middle, a zig-zag of photos and prompts:** row 1, extra photo 1 (rounded square) left and prompt 1 right; row 2, prompt 2 left and extra photo 2 (circle) right; row 3, extra photo 3 (rounded square) left and prompt 3 right. A missing photo or prompt shows a plain `#EFE9E0` block so the zig-zag stays balanced.
   * **Bottom:** "Into" with the interest tags (up to 8 emoji pills), the MBTI pill and the Favourite ASU spot pill; then "When Rania is free to meet": a read-only 5×5 grid with free blocks in sage and a ✓ where the viewer is free too (from the card's `shared_blocks`), with a small legend.
   * The prompts sit straight on the white card (bold question, regular answer) with no box around them; an empty prompt is a short `#EFE9E0` rounded block.
   * Scrolled down, a slim sticky strip keeps the student in view at the top of the card: a small circular photo, the bold full name and "· Major · Academic year" on one line.
3. **Pass** (white, charcoal outline, look-away face) and **Connect** (coral, happy face) are icon-only circular buttons, about 66px, labelled for screen readers as "Pass" and "Connect". They float over the bottom of the card while it scrolls. Swiping the card left or right does the same.

Never on any card: WhatsApp, Instagram, Discord or X (N4), birthday date or age (N5), or gender (R9).

**Empty state**
* **Deck Exhausted** (R7, only when the daily cap is not reached): the card area shows a doodle space and "You've seen everyone for now. New students join all the time — check back later." The Buddies tab still works.
* **Daily Cap Reached** (N3, checked first: it wins even when no candidates remain): "That's your 15 for today. Come back tomorrow for a fresh deck." The Buddies tab still works.
* **A card with 1 extra photo and 1 prompt:** the zig-zag keeps its three rows, with `#EFE9E0` blocks in the empty places.

**Loading state**
* Deck loading: a card-shaped `#EFE9E0` placeholder with pulsing bars; Pass and Connect disabled.
* After a swipe: the card animates off; the buttons stay disabled until the server confirms; then the next card appears scrolled to the top.
* Photos load one by one from the photo route; each shows `#EFE9E0` until it arrives.

**Error state**
* Deck fails to load: "Couldn't load your deck." with **Retry**.
* Swipe fails to save: the card slides back; banner "Your swipe didn't go through. Try again."
* Duplicate swipe rejected (N7): the card is skipped silently and the next one loads.
* Session rejected: route to Screen 1.
* A main photo that won't load: grey area with the first-name initial; the rest of the card renders. An extra photo that won't load shows a `#EFE9E0` block with a small broken-image line icon.

**Full state**
Every example below is what Lina (Only Girls) sees, so every card and buddy is a girl (R15).
* Top: Rania Odeh, 🍰 B-DAY TODAY!!, "3 matching windows", Study, Computer Science · Second Year. Buddies badge shows 2.
* Zig-zag: three extra photos. Prompt 1 "Outside of class, you'll find me…" → "At the gym or losing at FIFA to my roommate."; prompt 2 empty (placeholder); prompt 3 "A study habit I swear by is…" → "Pomodoro and a good playlist."
* Bottom: 💻 Coding, 📝 Study groups, 🎮 Gaming fan, ⚽ Football, 💪 Gym lover; INTP; Favourite ASU spot "Main Library"; free-blocks grid with ✓ on the 3 blocks Lina shares.
* R8 example: Dana, Software Engineering, Third Year, Study, with the notice "0 matching windows — schedules conflict" in place of the pill.

## Screen 4 — The 'Match Revealed' Modal

**Serves:** R11, N1, N4

**Layout** (full-screen modal over Screen 3 or Screen 5, on the plain cream background; no coloured backdrop)
1. A circular white **✕ Close** button in the top-right corner.
2. Heading in bold charcoal, centred, never overlapping the photos: **"Buddy found!"** with "You both said yes. Say hi!" underneath. Opened from Screen 5, the heading is **"You & <first name>"** (e.g. "You & Huda").
3. **High-five hero:** the viewer's circular photo higher on the left (labelled "You") and the buddy's lower on the right (labelled with their first name), with a high-five illustration between them: two palms meeting in the centre with the wrists tilted outward into a V, one sage cuff and one coral cuff, and small motion lines. The illustration is an inline SVG drawn for the mockup; it can be swapped for the project owner's own drawing later without changing the layout.
4. A white rounded sheet below holds everything from here down: the buddy's **First and Last name** and **Major · Academic year**, centred.
5. Social rows, only if present, each a cream `#F7F3EE` rounded row with the platform icon in a white circular badge, the platform name in muted text, the bold handle, and on the right a box-arrow icon (Instagram, X) or a **Copy** pill with a copy icon (Discord): **Instagram** and **X** open the profile (`https://instagram.com/<handle>`, `https://x.com/<handle>`); **Discord** has a **Copy** button, because Discord has no public profile link that works from a username alone. Each row has its platform icon; in the build, use the official marks from each platform's brand kit (the mockups use the Discord mark from Simple Icons and generic Instagram and X icons).
6. **Open WhatsApp**: full-width deep sage `#3E8E76` pill with a WhatsApp icon and a bold white label, opening `https://wa.me/<whatsapp_number>`.
7. **See their card**: outlined pill with a card icon; shows their full scrollable card (R14) inside the modal, with "Back" to return. It is the same card component, so a `Both` buddy preference reads "Study & Hangout".
8. **Continue matching** (from Screen 3) or **Back to Buddies** (from Screen 5) as a bold underlined link at the bottom of the sheet. ✕ does the same.

When the modal first opens from a new match, a one-time **confetti burst** (coral, sage and gold pieces) plays and fades out on its own (see Motion). Nothing decorative stays on the background. No message box, chat field or inbox (N1).

**Empty state** (WhatsApp only)
No Instagram, Discord or X: a cream note "No extra socials added. WhatsApp is the way to say hi." replaces the rows. Name, Major, Year and the WhatsApp button always appear (required fields). Example: "You & Huda", opened from Buddies, with Back to Buddies.

**Loading state**
The heading, the viewer's photo and the high-five appear immediately; the buddy's photo circle, name and social rows show `#EFE9E0` placeholders; Open WhatsApp is disabled (light sage) until the number arrives.

**Error state**
Details fail to load: "We couldn't load their details right now. Your match is saved. You'll find them on your Buddies screen." with a coral **Go to Buddies** button (charcoal label) and an outlined **Close**. The match is already stored, so it appears on Screen 5.

**Full state**
"Buddy found!", the viewer and Rania high-fiving. "Rania Odeh", Computer Science · Second Year. Instagram `@rania.o`, Discord `rania#2048` with Copy, X `@raniaodeh`. Open WhatsApp active, See their card, Continue matching.

## Screen 5 — History Buddies

**Serves:** R13, R11, N4

**Layout**
1. Header: the logo and the title "Your buddies" on the left, and the number of buddies as plain text flush right (no pill); the tab bar at the bottom with Buddies active.
2. Scrollable list on cream, one white row per buddy, newest match first:
   * Left: main photo thumbnail (circle), full name on one line, and major under it.
   * Right: WhatsApp icon button (deep sage, white icon), Instagram, Discord and X icon buttons (charcoal outline), shown only if present.
   * Tapping anywhere outside the icon buttons opens Screen 4 for that buddy.
3. Under the list, a muted caption: "Newest match first. Tap a buddy to see their match card."

**Empty state**
Doodle space and "No buddies yet. When someone you liked likes you back, they'll appear here." with a coral **Back to the deck** button.

**Loading state**
Three `#EFE9E0` placeholder rows with a circle and two bars each.

**Error state**
* List fails to load: "Couldn't load your buddies." with **Retry**.
* A buddy's photo won't load: circle with their first-name initial.
* Session rejected: route to Screen 1.

**Full state**
* Rania Odeh, Computer Science: WhatsApp, Instagram, Discord.
* Yara Nasser, Pharmacy: WhatsApp, Instagram.
* Huda Saleh, Civil Engineering: WhatsApp only.

## Schema Updates Needed

None. The fields this design needs (`gender_preference`, `prompts`, `extra_photos`, `x_handle`, `favourite_spot`, `password_hash`, curated `interest_tags`) are in `data-model.md` as of 2026-11-19.
