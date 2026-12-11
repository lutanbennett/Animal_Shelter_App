# Bills import: the preview over the real spreadsheet, and where the image join stands (#blimp)

2026-12-11. Counts only: the spreadsheet is financial data and this repo is public.

## The converter's kind labels did not match production, and were not amended on `main`

`KIND_FOR_CATEGORY` still said `Vehicle` and `Police protection`. The importer matches kind names by exact string, so those 36 rows
would have been rejected as `kindUnknown`. Amended here to the labels on his own Bills -> Settings screen: `Vehicle costs` (parent of `Fuel`
and `Vehicle Repairs`) and `Police Protection`. `bills-import-dryrun.mjs`'s stand-in catalogue now models the same tree. `Fuel` matches
by label, so a child kind resolves exactly as a top-level one does.

## The preview (converter -> the real `parseBillImport`, offline, nothing written)

- 1,134 rows read, 1 dropped (the TOTAL row), 1,133 emitted (156 utility, 977 general).
- **1,133 accepted, 0 rejected, so there is no rejection reason to group.** Against a catalogue that already holds every place and account name the file uses (the dry run builds one); on production those must exist first, which is `#bbase`.
- Date precision in the converted file: 1,016 full, 33 month only, 6 year only, 78 none (117 without a full date in all, which is the by-hand pile).
- **Reconciling the counts:** 78 rows have no usable date (77 not legible + 1 with no year), which is the brief's and `#blimp`'s 78; 117 rows lack a FULL date (78 + 33 month-only + 6 year-only), which is the by-hand pile main's grooming settled on. Both are right for what they count.
- 748 general bills carry a supplier name, 229 are untagged (supplier not yet named), 0 flagged no-name-on-receipt. 11 utility bills have no property.

## The image join: not run, and why

No image set is available to this stream. `.local/bills-journey-PERSONAL-DATA/` holds 7 sample photographs, not the ~1,133, and the
image Drive's file names are not established (`#blimp`'s own note). So **how many images match, fail or match twice is not measured here.**
What was measured is whether the join is *feasible*, from the spreadsheet alone, on the 1,016 full-date rows:

| date + amount key shared by | keys | rows |
|---|---|---|
| 1 row | 998 | 998 (98.2%) |
| 2 rows | 4 | 8 |
| 3 rows | 2 | 6 |
| 4 rows | 1 | 4 |

So 998 rows would match unambiguously if every image yielded its date and amount; 18 rows would have more than one candidate and need a person.
The 78 no-date rows cannot match by date at all. This agrees with the earlier measurement on `#blimp`.

**Recommendation for when the file names are known:** if they carry a date or bill number, the join is mechanical and a script should write
`photo_filename` into the import file (the importer already joins by that column and handles none / many / already-claimed). If they are
camera names, the date and amount must be read off each picture first, which is a separate, larger job.

## By-hand path for the 78 (design only, not built)

The importer already imports a row with no date (it records the precision), and a photo is attached by `photo_filename`. So the by-hand path is
a **worklist, not a screen**: the converter (or a small follow-up script) writes a sheet of the 78 rows beside the unmatched images, a person
pairs them, and the pairing is written into `photo_filename` in the import file before the run. No invented date is ever written. Anything
inside Bills -> Inbox is `#bedit`'s correction screens, which are another stream's work.

## Is the importer ready to run?

The file side is: 1,133 of 1,133 pass the real checker. **Three things are still missing before a real run, none of them code in this PR:**
1. `#bedit`'s correction path (a recorded bill cannot be corrected or deleted today); this is why nothing was written.
2. The base data on production, `#bbase`: places, supplier names and branches, utility accounts. Until they exist the real preview will reject rows that name them.
3. The images in the Bills inbox and their file names, for the join.

## Correction to the join key

Main's grooming (2026-12-11) found the filename shape is `YYMMDD-Supplier Name-bill number` and carries no amount, so the join is by date, supplier
and bill number, not date + amount. The date + amount tally above is therefore a weaker proxy; the real feasibility needs the file names.
