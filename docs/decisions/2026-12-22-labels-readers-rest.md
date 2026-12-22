# `#mulng` t4: the last readers move onto `labels`

Brief: `labels-readers-rest` (plan of 2026-12-22, batch 2). No migration. Helper: `src/lib/i18n/labels.ts`, plus one new function, `labelsAs(labels, from, to = "name")`, which re-keys a view's `enclosure_name` / `zone_name` entry to `name` so a screen can ask for "its name".

**Step zero (measured 2026-12-22):** `git grep` for `name_th|nameTh|unitTh` in `src` found about 150 files; none of the views' `labels` columns was read by the display code, and every select still named a `_th` column.

## What moved

- **Places** (`ZoneOption`, `EnclosureOption`, the medical, medication-list, feeding-list, special-diet, photo, maintenance and housing shapes): `{ name, nameTh }` is now `{ name, labels }`; loaders from a view call `labelsAs(row.labels, "enclosure_name")`, loaders from a table pass `labels` through. Screens ask `placeName(locale, x.name, labelIn(x.labels, "name", locale))`. `placeName()` itself is unchanged.
- **Units:** `UnitConversion.unitTh` and `UnitRow.nameTh` are now `labels`; screens use `labelOr(c.labels, "unit", locale, c.unit)`.
- **Diets, ingredients, prescriptions, clinics, blood-test, procedure and immunization types, rounds, role names (`Permissions.role.labels`), project folders, impact figures, gallery alts, public projects:** selects name `labels`, not `name_th`.
- **Residents:** `breed_th` / `colour_th` selects (edit page, hub, public profiles and cards) read `labels`. The edit page used to *write* Thai into `labels` and *read* the old column, so a saved Thai breed would have shown blank once the column went.
- **Site content:** `public_site_content` is read with `labels`; `withThaiFields()` fills the `<key>_th` fields of `SiteContent` from it, so the dozen public screens that call `pairedText()` are untouched.

## Left on purpose (none is a `_th` column read)

- **Editor fields** that say Thai (`nameTh` form inputs, `{ name, nameTh }` action payloads, `unitTh` in `UnitsPanel` fields): one Thai box per form, `#intpl`'s ground.
- **Assistant parser input** (`ParserEnclosure.nameTh` and kin, `lib/assistant/*`, `AssistantAnswers`): matching text typed in either language; filled from `labelIn(…, "th")`.
- **`SiteContent.*_th` fields** (above) and `ImpactFigure`, `PublicProject`: now derived or read from `labels`.
- **Stored JSON**: `facility-map/plan-store.ts` `name_th` in history entries, the onboarding template's `name_th` column header.
- **`label_translations()` output** (`text_th`, `draft_text_th`, `TranslationQueue`): those are the RPC's output names, read from `labels` inside it. `label_translations_for(lang)` (0512) is the language-keyed form for when a second language exists.

## STILL BLOCKS t5 (needs a migration, so not done here)

`public.bill_visit_picker()` (0564) returns `clinic_name_th` selected from `supplier_clinic_details.name_th`; `lib/bills/form-options.ts` and `lib/bills/vet-costs.ts` read it. It needs a new function body (return `labels`, or `clinic_name_th` computed from it) before that column drops. Also `loadRolePermissions` still hard-codes `is_admin: role.key === "admin"`, unrelated to this task, noted only.
