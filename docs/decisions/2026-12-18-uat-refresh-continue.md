# Continue a failed UAT refresh (#uatrf t6)

Lutan agreed 2026-12-15. Migration 0569 adds `product_admin_continue_uat_refresh()`: same gate as Start (product admin + aal2), refuses unless the newest run failed, starts a new run and seeds the failed run's `done` tables into it. The Worker's `nextWork()` already skips done tables, so no Worker change. The table that failed is not carried over and restarts from page one (deletes and rewrites in one transaction, per `writeSql`). Start still copies everything. No card: the platform console is outside the card system. Runbook: `docs/uat-refresh-runbook.md`.
Not driven: the press itself needs a product-admin aal2 login on production's console; the function was applied to dev only.
