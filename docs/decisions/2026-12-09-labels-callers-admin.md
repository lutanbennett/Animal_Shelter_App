# Admin label callers move onto `labels` (`#mulng`, admin slice)

- Reads select `labels` and take `labels.<column>.th`. Inserts write `labels: { <column>: { th } }`.
- **Updates merge.** The row's `labels` is read, its `th` key under that column replaced (removed when empty) and the whole object written back, so other languages' keys are never lost. Inlined per site because `src/lib/i18n/labels.ts` had not landed on `main`; `labels-callers-management` can consolidate: the sites are the `Merge the Thai key into labels` comments under `src/app/admin`.
- Facility-map history snapshots keep their stored `name_th` key (old entries use it); it is translated at the boundary in `facility-map/actions.ts`.
- `project_folder_summary` has no `labels` column and no migration is allowed here, so published project names are fetched from `project_folders` by id.
- `scripts/check-roles-columns.mjs` now sees the `labels` column 0506 adds inside a DO loop.
- **Not moved:** the `site_content` draft patch (shared with `propose_website_draft`, which writes column keys), loader-fed `website/` reads, impact baselines (`lib/site/impact`) and `parsePermissions`' `name_th: null`. The form field names `alt_th`, `contact_address_th` are request keys, not column reads.
- **Found unused:** nothing in `src/app/admin` reads `roles.name_th` once `role-options.ts` moves, but other directories still do.
