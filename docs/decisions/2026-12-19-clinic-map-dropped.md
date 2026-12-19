# clinic_id_map dropped (0581, #shrec t4)

The one-off clinic-to-supplier pairing table (phone, map link, address per old clinic) did its job in 0564 and was read by nothing after. 0581 drops it, with no cascade.

**Nothing read it, measured on dev (2026-12-19):** `pg_depend` held only its own type and toast table; no foreign key points at it; no function body in `public` or `private` and no view mentions it. The dry-run (a plain drop, no cascade) passed, which also proves no unknown dependant.

**Removed with it:** `scripts/load-clinic-pairing.mjs`, the keep-own entry in `worker/uat-refresh-plan.mjs`, its `tenancy-shared-tables-registry.json` records. `docs/release-procedure.md` keeps its rule; only the example's loader is marked gone.

**Kept on purpose:** the `hard-coded-security-registry.json` record for 0564's `definer_all` policy. That check reads migration text as history and 0564 still creates the policy, so removing the record turns it red (tried). Its reason now says the table is dropped.

**Fresh replay:** 0564 creates the table (and finds no clinics, so does not refuse), 0581 drops it. Sound.

**UAT refresh order:** the plan entry only says UAT keeps its own copy of a table. With no entry, a table present on UAT but not in the plan is flagged by the coverage test only for tables that exist in the checked catalogue; the test passes. Order of UAT/production drop does not matter: the drop is `if exists`, and the refresh never copies this table.

**Red until the release:** the nightly tenancy "every unscoped table is recorded" check on UAT and production will name `clinic_id_map` as UNRECORDED until 0581 is applied there (dev is clean). Nothing else goes red. No release note.
