# 2026-12-09: spreadsheet uploads in the setup wizard (#bulku)

Lutan, 2026-12-08: *"upload feature and excel templates for base Data including residents, enclosures, medication, contacts etc etc. these should be part of the wizard and available in sequence to allow for validation for example zones must be set up first, then enclosures as they reference zones"*.

## What shipped

Five sheets at `/admin/setup/import/<sheet>` in the order the foreign keys fix: **zones, enclosures, residents, contacts, placements**. Each has a generated template (`/admin/setup/import-template/<sheet>`), a check step that lists every refused row with its line and a reason, and an import step. Three wizard steps were added (residents, contacts, placements) in a new "Your animals and people" group; their progress is derived in `facts.ts` and stored nowhere.

## Choices, and why

- **Generated, not static, templates**, as `bills/import/template/route.ts` already does: the file lists the shelter's own zones, enclosures, diets and carers in comment rows. A row whose first cell starts with `#` is skipped on import, so the worked examples are never loaded by accident (the bills template's examples are real rows and only fail because their photo does not exist).
- **A file with one bad row applies nothing.** The bills importer applies the good rows and reports the rest; here the sheets depend on each other, so a half-loaded zones sheet would make the enclosures sheet fail for reasons the person cannot see. The import button is not offered until every row is good.
- **Each sheet is one transaction.** Zones, enclosures, contacts and placements go in as one `insert` of all rows. Residents go through `import_residents(jsonb)` (migration 0507, `security invoker`, calls `record_intake()` per row), because `record_intake` is one transaction per animal and a file of 200 would otherwise stop half way.
- **No new card.** Each sheet asks the activity its own table's insert policy asks (`facility.enclosures`, `resident.register`, `contacts.add`, `placement.move`, `placement.rehome`), through one function `canImportSheet` that the page, the template and the actions all call. Placements are asked per row: a Move row needs `placement.move`, Foster and Adopt need `placement.rehome`. Reads for validation run under the login's own session; a login that cannot read a table sees its names as unknown, which is a refusal, not a leak.
- **Dates** read as `2026-03-14` or `14/03/2569` (a year of 2400 or more is Buddhist). Names match exactly; fixed choices (size, contact type, placement kind) ignore capitals. The diet column is optional and defaults to the standard diet, because the form preselects it.
- **Placements** follow the animal's open placement: they record where it was (`previous_enclosure_id`), start after it, and Foster and Adopt go to the shelter's own Fostered / Adopted place, as the foster and adopt forms do. Dates for one animal must be in order.
- **Re-uploading the same file** is refused row by row ("already in the app"), so it cannot double-load.

## Not done (the planner decides)

The other twelve wizard steps (units, medicines, vaccination, procedure and blood-test types, diets); a column-mapping screen; fuzzy matching; undo. Microchip numbers and group origins are not columns on the residents sheet.

## Two-language baseline re-recorded

`check-two-languages.mjs --write` was run: `src/lib/onboarding/import/sheets.ts` now has 9 lines naming the existing `name_th` and `thai_name` columns, because the zones, enclosures and residents sheets write those columns that already exist. No new `_th` column and no new language assumption beyond the schema's; the sheets will need a column added the day a third language gets one (`labels`, 0506).
