# The kennel tag offer: two routes

For one shelter: **in the app, Enclosures → Kennel tags** (`/enclosures/tags`) downloads the sheet, or a zip of everything below. No developer needed.
The developer fallback, `node scripts/kennel-tags.mjs --shelter <key> --out <folder> [--env production] [--width 65] [--font file.ttf]`
writes, for every enclosure, one SVG, plus `sheet.svg`, `tags.csv` and `typing-list.txt`. The fallback only reads (no write path, no service-role
key) and the files hold enclosure names and codes, no people. No price is quoted here: that is `#pcost`.

The link on every tag is `https://<that shelter's public host>/e/<short code>`, for example `/e/E12`. The host carries the shelter, so two
shelters' `E12` tags point at different places. The code is generated here with the repo's own encoder, so no outside QR service ever learns
which kennel a tag points at.

## Route 1: the project prints and posts (two-colour, ASA)

Use `typing-list.txt` with the MakerWorld customiser model: type each full URL in, one tag at a time, with the enclosure name beside it so a
mistyped link is caught by the name not matching. White base, then the AMS swaps to black at the layer the code starts (one swap per plate,
however many tags share it). ASA because it is UV and weather stable. Posting plastic abroad can cost more than the tags and takes weeks.

## Route 2: the shelter prints from our file

The SVG is made to be extruded. Give the shelter the SVG (and, once designed, the 3MF built from it).

- **True millimetres.** The viewBox is the 100 mm plate, so it imports at real size.
- **Two separable colour groups.** `#base` (the plate, one closed path with its 6 mm corner radius) and `#black` (the name, the rule and the
  code). Assign the filament change to `#black` at the layer the code starts. One file with two ids, not two files, because both colours stay in
  one coordinate frame and cannot drift apart; split in the slicer if an importer flattens groups.
- **The code is merged outlines**, one closed loop per connected region, so there are no coincident edges between neighbouring squares.
- **The name is outlined to paths.** No font is needed to open the file. Pass `--font` to choose the face; the app and the script both use
  Noto Sans Thai Regular (Latin and Thai), so every shelter gets the same artwork.

### No two-colour printer: the single-colour fallback

1. Print the plate in one colour with the code recessed 0.6 to 1.0 mm (cut the `#black` group into the plate instead of adding it).
2. Fill the recess flush with black paint or resin, and let it cure. The contrast then comes from the fill, not from relief.
3. Module size at the default 65 mm code: 29 modules, 2.24 mm each (a UUID link would be 37 modules, 1.76 mm). The plate is 100 mm.

**Caution:** a raised single-colour code reads at one time of day and not another, because the shadows move. Do not print one that way.
