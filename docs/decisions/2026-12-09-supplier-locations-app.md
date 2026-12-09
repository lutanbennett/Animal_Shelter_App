# Supplier locations: app half (#slocn)

Built on 0510 (`docs/decisions/2026-12-09-supplier-locations-schema.md`). Step zero found no `supplier_location` in `src/` beyond the audit label.

- **Branches screen:** `/management/suppliers/[id]/branches`, reached from a Branches link on each supplier row. Lists, adds, archives and restores. Every control and the page ask `suppliers.directory` at edit, the activity 0510's insert and update policies ask. No delete (a bill account can point at a branch). A duplicate branch code is refused by the database's unique index (23505) and shown as a readable message.
- **Inheriting:** a branch's blank address, map link and phone are shown as "Uses the supplier's"; nothing is copied.
- **Bill accounts:** the settings form gains an optional branch picker beside the free-text supplier. Picking a branch fills the supplier text only when it was empty; the typed text is always kept and still required (as the schema decision says).
- **Labels:** the bills inbox, general and utilities pages and the history import label an account "Supplier, branch (code) · reference" when matched, else exactly as before (`accountSupplierText`, `src/lib/suppliers/locations.ts`). Read access is whatever 0510's read policy already gives each bills activity.
- **Detail:** the app half is `claude/supplier-locations-app`; the text column stays until nothing is unmatched.
- **Found, not fixed:** the history import still matches rows by the account's label text, not by `supplier_location_id`; and the ~303 existing strings are not matched to branches. Both stay on `#slocn`.
- **No new card, activity or coded rule.** The new page is registered in `scripts/check-permission-catalogue.mjs` (PINNED) with its guard.
