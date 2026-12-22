# `#mulng` t5: the `_th` columns are dropped (migration 0600)

Brief: `drop-th-columns` (plan of 2026-12-22, batch 3). One migration, `0600_drop_th_columns.sql`, applied to dev. Production and UAT get it at the next release (apply before the deploy: the new code asks `labels` and the new `bill_visit_picker()` shape).

**Step zero (measured 2026-12-22):** the gap was there. Dev still held 26 base tables with a `_th` column, 23 views exposing them, and a two-way sync trigger (`aa_labels_sync`) on each table.

## The brief's list of readers was short

#2639 reported one reader left, `bill_visit_picker()`. The catalogue showed more, and none was in the migration files' grep:

- **Functions that read a column:** `bill_visit_picker` (`supplier_clinic_details.name_th`), `my_permissions` (`roles.name_th`, emitted as `role.name_th`; nothing reads it, `role.labels` is what the app uses), `text_review_queue` (`residents.breed_th/colour_th`, `project_folders.name_th`), `text_approval_stamp` (watched those columns to reset an approval when public text changed), `trial_seed_sample_core` (inserted `zones.name_th`).
- **A writer:** `updateSiteContent` / `proposeSiteContent` sent fifteen `<field>_th` keys to `site_content` (the draft applier, `approve_website_draft`, sets columns by key, so a draft would have carried them too).
- **23 views** with `_th` output columns, plus `public_fundraising_events`, which reads `public_projects` and had to be recreated beside it.

## What the migration does

1. `bill_visit_picker()` now returns `clinic_labels jsonb` (the clinic's `labels`) in place of `clinic_name_th`. `form-options.ts` and `vet-costs.ts` ask `labelOr(v.clinic_labels, "name", locale, v.clinic_name)`.
2. Drops the 26 `aa_labels_sync` triggers and `private.sync_labels_th()`.
3. Moves `my_permissions`, `text_approval_stamp` (it now watches `labels`, which is where the Thai lives), `text_review_queue` (same output keys, value read from `labels`) and `trial_seed_sample_core` onto `labels`.
4. Drops the 24 views and recreates them from their live definitions with only the `_th` select items removed, keeping owner, grants, `security_invoker` and comments. Generated from the catalogue, not hand-typed.
5. `alter table … drop column if exists` for every `_th` column of those 26 tables.

**Data check before dropping:** for all 39 column/labels pairs on dev, 0 rows differ between the column and `labels -> <english column> ->> 'th'` (123 non-null values). Nothing is lost.

## Kept on purpose

- `label_drafts.text_th` and its trigger: the draft's own text, not a column paired with an English one.
- `translatable_labels.th_column`: a registry value used as an output label by `label_translations()`; it names a column that no longer exists. Cosmetic, left for the language work (t7).

## The proof (run on dev after applying)

```sql
select table_name, column_name from information_schema.columns
 where table_schema = 'public' and column_name like '%\_th' order by 1, 2;
```
Result: one row, `label_drafts.text_th` (kept, above).

Functions, views, policies, triggers, constraints and indexes whose definition still contains a `_th` token: only `label_drafts_text_th_check`, `aa_label_drafts_sync`, and function bodies that match by name (`approve/propose/set_label_th`, `sync_label_draft_th`), by output name (`label_translations`' `text_th`), by a JSON output key (`text_review_queue`'s `breed_th`/`colour_th`, `trial_seed_sample_core`'s `p_content->'zone'->>'name_th'`) or a local variable (`record_label_sources`). None names a dropped column; the migration applied and `typecheck` passed against the new shapes.

## Found, not fixed

- A website-settings **draft** proposed before this change and still pending carries `_th` keys; approving it would be refused (`column … cannot be set by a draft`). The editor re-proposes in one press. Not checked on production.
- `scripts/check-*.mjs` fixtures that insert `name_th` into zones/enclosures/map_rooms (`check-lifecycle-guards`, `check-map-rooms`, `check-public-enclosures`) will fail if run (the columns they name are gone); they are not part of the gates. For the planner to file.

## Apply plan and rollback

- **Apply:** `node scripts/apply-migrations.mjs --env production` (project `dbkodyyxxhtygxcxmfcu`) **before** the deploy of this code, and UAT (`fsjagxmxjosauwmxwype`) the same way; both at the next release. Run `--status --env production` first: the runner applies every pending file, not only this one. Dry-run it first, since it replays real DDL against production's own schema.
- **Production's data was not read here.** Dev showed 0 differing pairs; the same count should be taken on production before applying (the pairs are listed in the 0506 sync triggers).
- **Rollback:** the migration is not reversible by file. The Thai text is intact in `labels`, so the columns could be re-added and refilled from it; the views would be re-created from 0512's definitions. Taking a fresh backup first is the safer step on production.

## Two-language baseline re-recorded

`check-two-languages` was re-recorded with `--write`: the schema inventory fell by the dropped columns and the one new line, in `src/app/admin/website/actions.ts`, is `foldThaiIntoLabels` turning the settings form's existing Thai boxes (`tagline_th` and kin) into `labels`. The form still has one Thai box per field; that is `#intpl`'s ground, not this change's.
