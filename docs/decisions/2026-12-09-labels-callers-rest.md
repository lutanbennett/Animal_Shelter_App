# `#mulng` code move, the last slice (`src/lib/**` and the rest of `src/app/*`): what moved, and what a VIEW still blocks

Brief: `labels-callers-rest`. Helper: `src/lib/i18n/labels.ts` (`labelIn`, `labelOr`, `withLabel`), unchanged. No migration, no column dropped.

**Step zero (measured 2026-12-09):** helper present; 72 files of the stream's list named a `_th` identifier; 0506 and 0509 applied, 0 pending.

## Moved: every read and write below now goes through `labels`

- **Enclosures and zones:** `enclosures/page.tsx`, `EnclosureGrid`, `EnclosureFilters`, `map/FacilityMap`, `enclosures/details.ts`, `[id]/EnclosureHub.tsx` (type only, a file outside the list, needed so the type stays one), `lib/facility-map/types.ts`, `lib/residents/list-view.ts` (zones and enclosures reads), `residents/page.tsx`. Search on `/enclosures` now matches the name in **every** language stored, not just Thai.
- **Clinics, blood-test types, procedure types:** `clinics/page.tsx`, `clinic-visits/new`, `blood-tests/new`, `procedures/new`, `upcoming-visits`, `lib/clinics/shelter-visits.ts`.
- **Roles and groups (reads):** `lib/auth/held-roles.ts` (+ `home/page.tsx`), `lib/home/roles.ts` `listHomeRoles` and group labels (+ `HomeSwitch`, `home/[role]/page.tsx`). `loadRolePermissions` still selects `name_th`: see the blocked list.
- **Diets:** `lib/diets/special.ts`, `lib/diets/recipes.ts` (the `diets` table only).
- **Memes:** `lib/memes/{queries,form}.ts`, `memes/{page,MemeLibrary,actions}`, `[id]/MemeView`, `[id]/edit/page`. **Writes merge:** the update reads the row's `labels` first and `withLabel`s the Thai caption into it.
- **Other writes, all merge-on-write:** `management/fixed-outgoings` (`parseFixedOutgoing(fields, existing)`; its `actions.ts` reads the row first), `residents/[id]/edit` Thai breed and colour (`readThaiBreedColour(formData, existing)`), project folder create / rename / info (`projects/actions.ts`), onboarding import zone and enclosure rows (the template's `name_th` column header is unchanged; it lands in `labels`).
- **Immunization form pickers:** `immunizations/new` zones and enclosures (the immunization-type picker is a view, below).

## NOT moved, and why: the specification for the VIEW migration (one line per view and column)

**Every one of these reads a view or an RPC that has no `labels` column.** The view migration adds `labels` (or the drop must rewrite the view) and then they move.

| View / RPC | Column(s) | Files that read it |
|---|---|---|
| `public_site_content` | `*_th` for 13 keys (`tagline_th`, `hero_*_th`, `footer_name_th`, `meta_title_th`, `share_description_th`, `visiting_hours_th`, `registration_text_th`, `contact_address_th`, `*_photo_alt_th`) | `lib/site/content.ts`, `app/page.tsx`, `adopt/PublicFooter.tsx`, `adopt/SitePageView.tsx`, `about/Registration.tsx`, `lib/site/share.ts` |
| `public_site_content_photos` | `alt_th` | `app/page.tsx` |
| `public_resident_profiles`, `public_resident_cards` | `breed_th` (and `colour_th`) | `lib/residents/public.ts`, `lib/residents/card.ts`, `adopt/ResidentCard.tsx`, `app/page.tsx` |
| `public_enclosures` | `name_th`, `zone_name_th` | `lib/enclosures/public.ts` (and `e/[id]/page.tsx`) |
| `public_projects` | `title_th` | `lib/projects/public.ts` |
| `public_impact_figures` | `label_th` | `lib/site/impact.ts` |
| `project_folder_summary` | `name_th` | `lib/projects/queries.ts`, `projects/FolderGrid.tsx`, `projects/FolderSearch.tsx` (they take its `ProjectFolder` type) |
| `picker_zones`, `picker_enclosures` | `name_th` | `lib/enclosures/options.ts`, then `maintenance/{MaintenanceBoard,MaintenanceForm}.tsx`, `maintenance/new/page.tsx` (their `ZoneOption`/`EnclosureOption`) |
| `picker_immunization_types`, `picker_medications`, `picker_diets`, `picker_diet_types`, `picker_contacts` | `name_th` | `immunizations/new/page.tsx` (types), `lib/immunizations/record.ts`, `lib/prescriptions/options.ts`, `residents/new/page.tsx`, `lib/assistant/data.ts`, `lib/diets/recipes.ts` and `feeding-list.ts` (ingredient names) |
| `stock_medications`, `stock_diet_types` | `name_th` | `deliveries/page.tsx`, `stocktake/page.tsx` |
| `medication_list_medications`, `medication_list_residents` | `name_th`, `enclosure_name_th`, `zone_name_th` | `lib/medication-list/load.ts` |
| `resident_list_view`, `resident_who_and_where`, `resident_current_state`, `resident_status`-shaped views | `enclosure_name_th`, `zone_name_th` | `lib/residents/list-view.ts` (`LIST_COLUMNS`), `lib/medical/residents.ts`, `lib/photos/pending.ts`, `assistant/lookups.ts`, `lib/assistant/data.ts`, `lib/diets/feeding-list.ts` |
| `my_permissions()` / role RPC | `role.name_th` | `lib/permissions/can.ts` (`parsePermissions`), then `AppHeader.tsx` (`role.nameTh`), `lib/home/roles.ts` `loadRolePermissions` |
| `label_translations()` | `text_th`, `draft_text_th` | `lib/translations/labels.ts` (needs a language-keyed return first) |

**Also blocked, but by a type shared with files outside this stream, not by a view:** the `{ name, nameTh }` place and item shape that `lib/medical/residents.ts`, `lib/photos/pending.ts`, `lib/diets/feeding-list.ts`, `lib/medication-list/load.ts` and `assistant/*` hand to a dozen display files (`medical/*`, `operations/*`, `photos/add/*`, `AssistantAnswers`). Each of those is a view read first (above), so the `nameTh` shape moves with the view migration, in one pass. `lib/units.ts`'s `unitTh` is read by about twenty display files (`deliveries`, `stocktake`, `UnitsPanel`, `management/*`) and moves the same way. `lib/facility-map/plan-store.ts`'s `name_th` is the shape of stored history entries that `admin/facility-map/actions.ts` also reads; it moves with that file.

**Editor fields that name Thai on purpose** (`#intpl`, not changed here): the memes Thai caption field and the fixed-outgoings, breed, colour, project-folder and import Thai boxes call `withLabel(..., "th", ...)` / `labelIn(..., "th")`, because the form has one Thai box. A third language is a new box there, nowhere else.

## A column nothing in this slice reads any more

`memes.caption_th`, `fixed_outgoings.label_th`, `project_folders.name_th` (writes only; reads still come through the view above), `residents.breed_th`/`colour_th` on the edit path. None can be dropped until the view and display readers above have moved.
