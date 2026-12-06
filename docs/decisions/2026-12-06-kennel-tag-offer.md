# Kennel tag offer: typed URL list, SVG fit to extrude, both routes (#qr3dp)

**Answers (Lutan, 2026-12-06).** His MakerWorld model takes a **typed URL**, so the list is what he prints from. He offers **both** routes and
will design his own 3MF from our SVG, so the licence question is gone and the SVG is load-bearing. Neither output replaces the other.

**Step zero:** `kennel-tags.mjs` and `#ecode` were in place; the typed list and the extrusion fixes were not.

## Typed list
`typing-list.txt`: numbered, code, name, then the FULL URL, in code order. `tags.csv` is unchanged. **Consumers:** grepped the repo; only
`scripts/kennel-tag.test.mjs` (library functions) and docs mention these files, nothing reads `tags.csv`, so nothing could break.
**Alphabet:** short codes are `E` plus digits (`0470`, `'E' || nextval`). No I, O, 1/I or 0/O mix-up is possible.

## The five SVG findings
1. **Units: right, left alone.** True mm viewBox.
2. **QR as a fill: right, kept**, and made better by finding 6.
3. **Name was live text: fixed.** Outlined with `fontkit` (added as an exact-pinned devDependency; it was already in the lockfile 2.0.4,
   transitively). Font is `--font`, else Georgia Italic if present, else Geist from Next. Georgia is not redistributed.
4. **Plate was a stroked rect: fixed.** One closed path with arcs; no stroke. Only `sheet.svg` (paper) keeps a hairline.
5. **Colours interleaved: fixed.** One file, groups `#base` and `#black`. (In `sheet.svg` they are classes, since ids repeat.)
6. **Abutting modules (the unsettled risk): merged by construction.** Not imported into a CAD tool from here. The code is now one closed
   loop per connected region; tests prove signed area equals the dark module count and no two loops share an edge, and corner-only
   touches stay separate loops. A render in Chrome shows the finder patterns intact. His first import is still the real test.

## Where the offer lives
`docs/kennel-tag-offer.md`, not a site page: nothing is measured on a printed tag yet, no price may be quoted (`#pcost`), and a public
page needs a release note that must not promise it works before his print test. Revisit once that is done.

## Still his (hands)
Print one plate; scan it on a phone outdoors at two times of day; weather a sample; and the two measurements, the plate size and the
printed code width. The item stays open for these.
