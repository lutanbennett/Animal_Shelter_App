# Kennel tags are a press, not a script (#qr3dp, #noscr)

**Enclosures → Kennel tags** (`/enclosures/tags`) downloads the sheet, or a zip: sheet, one SVG per enclosure, `tags.csv`, `typing-list.txt`.

- **Card:** none new. The page asks `facility.enclosures` at read, which the `enclosures` card grants; the same links are already copyable
  from the enclosure list. The link to it asks the same.
- **Drawn in the browser, not by a download route.** The server only reads the enclosures. Measured in Node: 600 tags plus the sheet took 9.8 s
  of CPU (sheet 7.2 MB), far beyond what a Worker request should spend; 64 tags in headless Chrome took 1.1 s (sheet) and 1.7 s (zip).
  The tab is busy while it draws. So there is no route to refuse: the refusal is the page's own `requirePermission`, which sends the data nowhere.
- **Zip:** a small stored (uncompressed) writer in `src/lib/tags/zip.ts`; no new dependency.
- **Font:** Noto Sans Thai Regular, already embedded for the PDFs, Latin and Thai. **This changes the look:** the script preferred Georgia
  Italic (not redistributable) and fell back to Geist, so artwork depended on the machine. The script now uses the same bytes; `--font` still overrides.
- **One library** for both: `src/lib/tags/kennel-tag.ts`. For the same dev shelter and origin, sheet, CSV and all 64 tags were byte-identical.
- `fontkit` moves from devDependencies to dependencies (the brief had it as already a runtime dependency; it was not declared as one).
- Plate size, code width and module arithmetic are unchanged.
