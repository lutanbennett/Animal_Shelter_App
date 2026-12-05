# Removing a shelter becomes a console press (`#noscr`)

Lutan, 2026-12-02: *"So the goal is no scripts for a developer which would longer term remove the hazard."* This is the
`remove-shelter.mjs` piece of `#noscr`. Migration `0488`. Same shape as the sample wipe (`2026-12-05-trial-sample-wipe-press.md`).

- **Two presses.** `product_admin_count_shelter_removal` runs the whole clear-and-delete, measures it and rolls it back;
  `product_admin_remove_shelter(shelter, expected)` runs the same routine and commits only if exactly that many rows went (`RS003`
  otherwise). Both call one routine, so count and removal cannot differ.
- **Gate:** product administrator at aal2, as its neighbours. No card was added and no role is named (the console has no card for
  its presses; see `2026-12-05-shelter-export-job.md`). The four functions are recorded under `outsideTheCardSystem.productAdmin`.
- **Every guard of the script is restated in SQL:** `lanna` never; the shelter must exist and be CLOSED (the script allowed an open
  inert one; the press is stricter on purpose: it is drawn on closed cards only); tables read from the catalogue on every call;
  one transaction; audit history survives unless `audit_scaffold_shelter()` (0463) says scaffolding, and a shelter with history or
  rows in an audited table is refused by name (`RS002`). `audit_log`'s trigger is untouched.
- **The one thing the script never had to handle:** the caller is a login. The deletes write audit rows whose actor is the
  signed-in administrator, which would turn a scaffold shelter into "real history" halfway through and make 0463 refuse the final
  `audit_log` delete. Found by running it. The routine blanks the request's login claims for the clear and restores them after, so
  the audit rows are automatic exactly as under the script. First harness run failed on this; the fix was proved by re-running it.
- **Confirmation:** press two asks for the shelter key typed (as `convertTrial`), then a confirm dialog, and a counted number is good
  for one press.
- **Not proved:** the buttons in a browser (needs aal2). **Production:** the migration must be applied there; that is Lutan's.
- `scripts/remove-shelter.mjs` stays as the fallback and the way to read production from a terminal; only a header line changed.
