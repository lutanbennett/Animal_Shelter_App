# Turning the shelter's receipts spreadsheet into an import file (#bcats, #blimp)

`scripts/bills-import-convert.mjs` reads their spreadsheet and writes the nine-column file Bills -> Import accepts. It writes only
files beside its output and touches no database. The spreadsheet is financial data and the repository is public, so nothing below
names a supplier, an amount or a description: counts and shapes only. The real file and everything derived from it stay in `.local/`.

## The mapping, and what Lutan must add

Their category -> the kind it files under. Only the last four need anything new, and **a bill's kind no longer demands a delivery
(#bkind, 2026-12-10)**, so Food and Medicine take their bills on their own.

| Their category | Bills | Kind | New? |
|---|---|---|---|
| Food supplies | 260 | Food | no |
| Meds & medical supplies | 342 | Medicine | no |
| Bills | 156 | Electricity (79) / Water (77), under Utilities | no |
| Building & hardware | 92 | Materials and equipment | no |
| General supplies | 69 | Materials and equipment | no |
| Fuel | 159 | **Fuel** | yes |
| Vehicle | 20 | **Vehicle** | yes |
| Police protection | 16 | **Police protection** | yes |
| Unclassified | 19 | **Other** | yes |

**Four kinds to add in Bills -> Settings, each "On its own": Fuel, Vehicle, Police protection, Other.** None of the four fits an
existing kind: Maintenance is repair work, Materials and equipment is things bought, Cleaning products is cleaning. Reasons for the
judgement calls:

- *Building & hardware* and *General supplies* both go to Materials and equipment. Both are things bought for the site (cement, a
  leash, a litter tray); the description on each bill keeps the detail. Maintenance was rejected: it is a job, with labour.
- *Unclassified* goes to **Other**, the kind every new shelter is seeded with (0416) but which production's list did not show on
  2026-12-10. It is the honest home for "we do not know what this was"; inventing a kind called Unclassified would make the lack of
  a category look like a category. If Other already exists on production, only three are needed.
- *Vehicle* could be folded into Fuel (20 bills) for a list of three. Kept apart because oil, tyres and parts are not fuel; the
  converter's one constant (`KIND_FOR_CATEGORY`) changes in a line if he prefers three.

## What the converter does with each column

- **Date**: `dd/mm/yyyy` -> `yyyy-mm-dd`; month-only, year-only, "not legible" and a day-and-month with no year pass unchanged for
  `#bdate`'s `importDate` to read. An impossible day (31 April) is reported, never repaired. No day is invented.
- **Amount**: thousands commas removed (`1,040.00` -> `1040.00`), because the importer takes a plain number only.
- **TOTAL** row dropped: 1,134 rows in, 1,133 out.
- **Description** goes to the ninth column unchanged.
- **Location** is split by category, as Lutan confirmed it means two things:
  - on a utility bill it is the shelter's own property -> `place`;
  - on any other bill it is the supplier's branch -> `account`.
- **Utility type** comes from Description first, then Location (the supplier alone types 36 of 156): 79 Electricity, 77 Water, none
  left untyped.
- **Month covered** (utility bills need one): read from the words on the bill (English month and year, Thai month and Buddhist
  year, `07/2567`), else from the first meter-read date, else from the bill's own date. 78 written, 8 from a read date, 70 from the
  bill's own date. The last is a stated guess for a bill that names no month, kept apart in the report.

## What cannot be placed, and is said so rather than guessed

- **11 of 156 utility bills have no property** (the supplier's office is named, not the shelter's address, or the address is too
  loose to choose between two properties on one street). Their place is blank, which the importer allows. The planner counted 8;
  the other three name only a village, or a supplier office in a different place.
- **Suppliers and property names do not exist yet.** The importer matches an `account` or a `place` exactly and refuses an unknown
  one, so emitting their raw Location text there would reject nearly every row. The converter instead:
  - keeps the unmatched text **in the bill's note** ("... · Supplier: ...", "... · Property: ...") so nothing is lost;
  - writes `<out>.suppliers.csv` (270 distinct supplier texts with counts) and `<out>.places.csv` (the six properties found), each
    with a last column to fill with the name to use; re-running with `--suppliers` / `--places` puts the name in `account` / `place`
    and takes the text out of the note. The six property names are the Director's; until she names them, the address is the name.
  - Two properties share a street (`125/9` and `125/30` Moo 12) and are kept apart; a loose match would merge 39 bills.

## Dry run

`scripts/bills-import-dryrun.mjs` runs the converted file through the real `parseBillImport`, offline, with a catalogue holding the
four new kinds and the places the file names: **1,133 rows, 1,133 accepted, 0 rejected**; the file is about 267 KB against the 512,000
byte cap, and 1,133 rows against 2,000. Precision: 1,016 days, 33 months, 6 years, 78 without a date (77 "not legible" and one
day-and-month with no year, kept in its note). It was **not** pressed through the dev server's preview page: the dev database does
not hold the four kinds or the places, so that page would refuse rows for want of names, which says nothing about the file.

## Left alone

`src/lib/bills/import.ts` accepted their shape unchanged. Nothing was written to any database.
