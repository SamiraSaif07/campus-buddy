# 10 Scrollable card details

**Why**
The top of the card alone is too little to decide on; scrolling down gives shy students photos, prompt answers, interests and free blocks to start a conversation with. (R14, N4, Screen 3)

**Done when**
* The card from ticket 06 scrolls vertically inside itself; there is no flip anywhere.
* Below the top section comes the zig-zag: extra photo 1 (rounded square) left / prompt 1 right; prompt 2 left / extra photo 2 (circle) right; extra photo 3 (rounded square) left / prompt 3 right. A missing photo or prompt shows a `#EFE9E0` block, so a profile with 1 extra photo and 1 prompt keeps all three rows.
* Then "Into" with the interest tags as emoji pills, the MBTI pill and the Favourite ASU spot pill.
* Then "When <first name> is free to meet": a read-only 5×5 grid with free blocks in sage and a ✓ wherever the card's `shared_blocks` is `true`; the browser compares nothing itself.
* Scrolled down, a slim sticky strip keeps the name visible; Pass and Connect work at any scroll position.
* No contact detail or gender appears anywhere on the card.
* The same card component is used by the Screen 2 Preview tab (no buttons) and Screen 4 "See their card".

**Touches**
Card component on Screen 3 in `/public`, Screen 4 modal, deck route, student card route and photo route (read only)
