# The clinics switch, built (`#orgcl` t3 and t4, migration 0564)

Built to the "Specification for the switch" in `2026-12-12-one-organisation-clinic-flagged-design.md`.

## The pairing file

`node scripts/load-clinic-pairing.mjs [--env uat|production] [--dry-run]` reads the gitignored
`.local/orgcl-pairing.<env>.json` (`test` for dev):

```json
{ "clinics": [ { "clinic": "<name or id>", "supplier": "<name or id>",
                 "phone": "…", "map_url": "https://…", "address": "…" } ] }
```

`supplier: null` means a new organisation with the clinic's own id. The last three keys are optional: they are the
clinic's free-text contact line split by hand. Names go only in that file (the repo is public). Every clinic must be
listed or the loader and the migration both refuse. **Order at release: load, then apply 0564, together with the app.**
A release over a database with clinics and no loaded pairing stops at the migration.

## What differs from the specification

- **`supplier_clinic_details.name`** is new: a trigger-kept copy of `suppliers.name`. `label_translations()` reads
  `name` and `labels` from the registered table, and the Thai name lives on the sub table.
- **The column guard also covers `email_domains`** (added after the design, `0550`): it decides which bill emails
  arrive with this supplier filled in.
- **The suppliers policies are built from the live ones**, so `contacts.directory` is not on them.
- **The old table is moved to `private.clinics_pre_0564`**, not dropped; `public.clinics` is a read-only view that
  also exposes `is_clinic`. Dropping both is step 5, a release later.
- **A free-text contact line not split onto the organisation is kept in the clinic notes** ("Contact: …").
- **Adding a clinic whose name is already a supplier** ticks that supplier when the login holds
  `suppliers.directory`, and otherwise says who can.
- **`translation_queue` is a view**, so it has nothing to re-key.

## Found, not fixed (for the planner to file)

- The manual dev harnesses `check-clinics-readonly.mjs` and `check-doctor*.mjs` (and `probe-role-surface.mjs`,
  `measure-permission-baseline.mjs`) still write or probe the old `clinics` table. None runs in CI; writes to the
  view now fail. `check-clinics-readonly` tests policies that no longer exist and can be retired.
- `clinic_flag`: `shelter-export.mjs` dumps generated columns, so any future
  restore-from-export must leave `clinic_flag` out.
- The trial wipe used to keep clinics. They are now supplier rows: a sampled supplier is wiped, and
  `--all-but-sample` (a script, retired for sandpits) would take clinics with the suppliers.
