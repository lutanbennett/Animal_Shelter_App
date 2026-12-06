# Kennel tag artwork: a script, not a screen (#qr3dp)

**What it emits.** `node scripts/kennel-tags.mjs --shelter <key|number|uuid> --out <folder> [--env] [--width 65] [--origin] [--columns 4]`
reads one shelter's enclosures (not Lifecycle) through the Management API, a SELECT only, and writes `tags.csv` (code, name, URL),
one SVG per enclosure (100 mm plate, rounded corners, name on top, rule, code beneath) and `sheet.svg` laying every plate out together.
It prints the database, the resolved shelter, the module arithmetic and any name that does not fit. Code width is a parameter, default 65 mm.
No service-role key, so nothing to record under `serviceRoleSites`; no card, no page.

**Link form.** `<PUBLIC_HOST>/e/<short code>` (`E12`), the short code from 0470, because `/e/` is served from the public website.

**A fault found and fixed: `/e/E12` did not resolve.** `src/lib/tags/links.ts` had `E_CODE = /^E(d{1,6})$/i`, a missing backslash, so
`enclosureCodeFrom("E12")` returned null and the public page and `loadPublicEnclosure` treated a short code as not-a-code (a 404).
Fixed to `\d`, with `src/lib/tags/links.test.mjs`. This file is outside the brief's list; the deliverable needed it, since a printed tag
would otherwise have scanned to a 404. Tags printed before this reaches production would not resolve by code either.

**Module figures, re-derived with the repo's encoder (M, byte mode), measured not assumed.** Short code `https://test.lannacare.org/e/E75`:
29x29 modules, 2.24 mm each at 65 mm. A UUID link: 37x37, 1.76 mm. Both match the recorded figures. Rule-of-thumb read distance at ten
times the code width is 0.65 m: UNVERIFIED, to be checked on a real phone. Quiet zone: the plate leaves 5.5 mm above and below the
code and 17.5 mm each side, under the standard 4 modules (about 9 mm) vertically; the rule above is black. Worth a test print.

**Dev run (database: dev project qxkmhwybjggxvsfxsxbd, shelter 15 key `lanna`).** 64 tags. Longest name "Blue Enclosure 3 (Hallway Small Dogs Only)"
(42 characters). Eight names do not fit at the 6 mm minimum font (E9, E19, E30, E42, E45, E48, E51, E60): the script lists them, and the
layout shrinks them to 6 mm anyway. They need a shorter printed name or a two-line layout, which is his call. Text is live SVG text, not
outlines, so the font is the viewer's; convert to paths in the slicer step if the fonts differ.

**Open question 1: what does his parametric model take?** Unknown. The list (`tags.csv`) serves a model that builds the code from a
typed URL; the SVGs serve one that accepts artwork. Both are emitted. Asked in the PR body.

**Open question 2: file instead of post.** A plain STL cannot carry per-layer filament assignment, so no STL or 3MF was attempted.
"Send the file" survives only as (a) a 3MF for a shelter with the same kind of printer (AMS), or (b) a documented single-colour
fallback. Which one the offer states is his to decide.

**Not done / found.** LINE QR helper not factored (nothing gained; LINE output is untouched). Resident name cards untouched (NFC).
`#qr3dp` left open and reworded; nothing printed, nothing scanned outdoors.
