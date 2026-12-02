# 12 Photo wall and upload check

**Why**
Students pick photos from their phone, not links; the browser has to keep them small and the server has to refuse anything else, so the free database never fills up. (R3, N6, Screen 2)

**Done when**
* Screen 2 shows the photo wall from design.md: four tilted frames, "Main photo" and "Photo 2" required, a circle and a rectangle optional.
* Tapping a frame opens the phone gallery (`<input type="file" accept="image/*">`); the browser shrinks the picture with the Canvas API (longest side about 800 px, WebP or JPEG, aiming for 40–60 KB) and shows it in the frame, with "Preparing photo…" while it works.
* A filled frame can be removed with its ×; Save stays blocked while either required frame is empty or a photo is still being prepared.
* The server accepts a photo only as a WebP or JPEG data URL of at most 100 KB; anything else is rejected and Screen 2 shows "That file isn't a photo. Pick a JPG, PNG or WebP image."
* `node --test` covers: a 101 KB photo and a non-image data URL are both rejected; a valid 60 KB WebP is accepted.
* There is no text field for a photo link anywhere in the app.

**Touches**
Photo wall on Screen 2 in `/public`, profile route in `/server/routes`, `students`, `/tests`
