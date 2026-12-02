# 06 Swipe card screen

**Why**
This is where students spend their time; the top of the card has to show the right fields and nothing private. (R9, N4, N5, Screen 3)

**Done when**
* Screen 3 shows one card at a time from the deck route. The top of the card shows the main photo, first and last name, Overlap Score pill (or, at 0 overlapping blocks, the R8 notice "0 matching windows — schedules conflict"), buddy preference, and major · academic year. (Ticket 10 adds the rest of the scrollable card.)
* Pass (white, look-away face) and Connect (coral, happy face) float over the bottom of the card; there is no flip button.
* No contact detail, gender, birthday date or age appears anywhere on the screen.
* A main photo that fails to load shows a grey box with the first name's initial; the rest of the card still renders.
* The cap-reached and deck-exhausted signals show the Daily Cap Reached and Deck Exhausted messages from design.md.
* The bottom tab bar has Me (to Screen 2), Deck (active) and Buddies with a count badge (to Screen 5) showing `buddy_count` from the deck route (0 until a match exists; ticket 09 builds the Screen 5 list the tab opens). Tickets 09 and 11 reuse it on Screens 5 and 2.
* Colours and contrast follow the visual system in design.md; loading and error states match design.md, Screen 3.

**Touches**
Screen 3 in `/public`, deck route (read only)
