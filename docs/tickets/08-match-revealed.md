# 08 Match revealed modal

**Why**
The match is the moment the app exists for: two students who both said yes get each other's contact details. (R11, N1, N4, Screen 4)

**Done when**
* A right-swipe that completes a mutual match opens the Screen 4 modal over Screen 3 on the cream background with "Buddy found!", both students' photos and the high-five, a one-time confetti burst, first and last name, major, academic year, Instagram, Discord and X (only if present), and an Open WhatsApp button linking to `https://wa.me/<whatsapp_number>`.
* A one-sided right-swipe opens nothing and reveals no contact details.
* Right-swiping a seeded profile that already liked the demo account opens the modal.
* Instagram and X rows open the profile; the Discord row has a Copy button that copies the username.
* The confetti burst plays once per new match, never when reopened from Buddies, and not at all with reduced motion enabled.
* There is no message box or chat anywhere in the modal.
* "Continue matching" closes the modal and shows the next card.
* The match-details route returns contact details only for a mutual match and answers 404 otherwise.
* `GET /api/students/:id/card` returns that student's card (the same fields as a deck card, with `shared_blocks` computed for the viewer, and no contact details, gender or gender preference) only when `:id` is the viewer's own id or the viewer and `:id` have two opposite `like` swipes; for any other `:id`, including an unknown one, it answers 404 with the same body. For the viewer's own id, `shared_blocks` is all `false`.
* "See their card" loads the buddy's card from that route, and "Back" returns to the modal.
* `node --test` covers: the card route answers for the viewer's own id and for a mutual match, and answers 404 for a student with no mutual match and for an unknown id.
* Loading and error states match design.md, Screen 4.

**Touches**
Screen 4 modal in `/public`, match details route and student card route (`GET /api/students/:id/card`) in `/server/routes`, `/tests`, `students`, `swipes` (read only)
