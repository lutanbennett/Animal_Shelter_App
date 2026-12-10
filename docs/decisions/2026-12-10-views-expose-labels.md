# 0512: the views and two RPCs expose `labels` (#mulng, migration 3)

Date: 2026-12-10. Schema only; nothing under `src/` or `worker/` changed. Specification: the table in `2026-12-09-labels-callers-rest.md`.

**Step zero:** `check-migration-numbers.mjs` said `0512` free (highest on `origin/main` was `0511`); `--status` was 512 applied, 0 pending, so `0506` and `0509` are in. The gap was still there: no view had a `labels` column.

## The rule for the key (every view, no guessing)

`labels` is `{ "<this view's own English output column>": { "<language>": text } }`. The key is the name of the English column **as the view outputs it**, not the source table's column. A reader asks `labelIn(row.labels, "enclosure_name", locale)` for the same name it reads `row.enclosure_name` under. This matters because `enclosure_name` and `zone_name` both come from a column called `name`.

| View | Keys in `labels` (source) |
|---|---|
| picker_zones, picker_enclosures, picker_diets, picker_diet_types, picker_medications, picker_immunization_types, stock_medications, stock_diet_types, medication_list_medications, project_folder_summary | `name` |
| public_enclosures | `name` (enclosure), `zone_name` (zone's `name`) |
| resident_list_view, resident_who_and_where, medication_list_residents | `enclosure_name`, `zone_name` |
| special_diet_list | `enclosure_name`, `zone_name`, `diet_name` (diet), `ingredient_name` (diet type) |
| vaccination_due, immunization_next_due | `immunization_type_name` |
| public_projects | `title` (the folder's `name`) |
| public_impact_figures | `label` |
| public_resident_profiles, public_resident_cards | `breed`, `colour` |
| public_site_content | the 15 `*_th` keys, under their English names (`hero_alt`, `tagline`, `visiting_hours`, `donate_photo_alt` … `share_description`) |
| public_site_content_photos | `alt` |

- `labels` is the last column of each view; every `*_th` output stays. It is null, not `{}`, when no language has text (`private.labels_keep`).
- Only columns a view already exposed are carried, so a public view shows no label it did not show before.
- Three views are not in the spec but carried a `_th` output and would have blocked the drop: `vaccination_due`, `immunization_next_due`, `special_diet_list`. Added.
- **`picker_contacts` has no `_th` column and is not changed**; the spec row was wrong about it.
- `public_enclosures.residents` embeds `to_jsonb(public_resident_cards.*)`, so each embedded resident now also carries `labels` (breed, colour). Additive; readers ignore it.
- `private.labels_keep` needed an explicit grant (`private` functions get no execute by default here, see `approved_translations`): without it the first harness run failed in `my_permissions()` with permission denied. Granted to anon, authenticated, service_role and `rls_definer`. I added that to 0512 and ran the same two grant statements on dev by hand; 0512 was unmerged and my own, so no applied file was edited in anyone else's database.

## `my_permissions()`

Returns `role.labels` (`{name:{th:…}}`) in addition to `role.name_th`. **Only the returned object changed.** The Admin flag, the `mine`/`main`/`wide` selection and the permissions arm are character-for-character as before. `parsePermissions` can move onto `role.labels` in the app stream.

## `label_translations()`

Left as it is (two Thai columns, so nothing reading it breaks). New `label_translations_for(p_lang text)` returns one row per label **for one language**: `lang`, `text`, `draft_text` instead of `text_th` / `draft_text_th`, and no `th_column`. Same gate (`translations.view` or `translations.manage` read), same sources (`labels`, `label_drafts.labels`). A third language is another argument, not two more columns; the queue asks once per language it shows. Execute: authenticated and service_role only.

## Proof

`supabase/harness/0512_views_expose_labels.sql` (begin … rollback) on dev: joined keys present and equal to `_th`, a row with no Thai is null, no empty object anywhere in the checked views, no public view carries a key it did not already expose, `my_permissions()` and `label_translations_for('th'/'vi')` answer. **It proves the data shape and nothing about who may read it:** it sends no `request.jwt.claims`. A separate run under `set local role anon` / `authenticated` read `labels` from the public and invoker views without a permission error.

## Not done

Readers do not move here (a view with `labels` and a reader on `_th` is the intended state). Dropping `_th` still waits on them.
