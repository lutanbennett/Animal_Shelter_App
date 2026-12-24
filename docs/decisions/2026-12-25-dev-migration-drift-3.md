# Dev against three more migrations edited after they were applied (#mdrf3 t1)

2026-12-25. Dev (`qxkmhwybjggxvsfxsxbd`) was compared with 0598, 0602 and 0607, following the method in
`2026-12-24-dev-migration-drift.md` including its repair lesson: list every object a file defines, find the latest migration that
defines each, and only then re-run. No file under `supabase/migrations/` was edited and no migration was added. Production and UAT were not touched.

Step zero: `--status` on dev listed exactly these three as edited after apply (631 applied, 0 pending).

## Latest owner of every object

| File | Object | Latest owner | Later migration redefines it? |
|---|---|---|---|
| 0598 | `login_pins`, `login_recent_visits` (tables, indexes, policies, grants), `login_pins_cap()`, `login_recent_visits_cap()` and their triggers | 0598 | No (`grep` finds the names in no later file) |
| 0602 | `learned_name_key()`, `resident_names`, `stock_item_names` (tables, indexes, policies, audit triggers), view `remembered_names` | 0602 | No |
| 0607 | table `countries` with its two policies, `shelter_region()`, `product_admin_countries()`, `product_admin_set_country()`, `product_admin_set_shelter_country()` | 0607 | No. 0629 adds `countries.fy_start_month` and a separate function and only names `shelter_region()` in a comment; 0623 (`save_bill`) only reads `countries` |

None of the three files defines an explorer function.

## What dev held, and what was done

Method: snapshot (body hash, owner and grants, policies, view definition, table grants, columns, constraints, indexes, triggers) of every object above,
re-run the committed file, snapshot again, diff.

| File | Dev matched? | What was done |
|---|---|---|
| 0598 | No: `login_pins_cap()` and `login_recent_visits_cap()` bodies differed. Tables, columns, policies, indexes, triggers and grants were identical | Re-ran the whole file; dev now matches |
| 0602 | No: `learned_name_key()` body differed. Everything else identical | Re-ran the whole file; dev now matches |
| 0607 | No: `shelter_region()`, `product_admin_countries()`, `product_admin_set_country()` and `product_admin_set_shelter_country()` differed. Table, policies, grants identical | Re-ran the whole file; dev now matches |

Whole-file re-runs were safe here only because step 2 found no later owner for any object. After the re-runs the snapshot showed exactly
those seven function bodies changed and nothing else. I did not keep the old bodies, so what they differed by is not recorded.

## Re-check against the latest owner

After the fixes each touched object was re-read: `login_pins_cap` and `learned_name_key` were printed with `pg_get_functiondef` and equal their file; the
seven function hashes are the ones the re-run produced from the owning file, which is also the latest. Then `--rerecord-checksum` for each file, and `--status`
reads: *Checksums: every applied file with a recorded checksum still matches.* (631 applied, 0 pending).
