# A taken supplier name names its holder (#supdp)

0521's unique index refuses a second supplier of a name per shelter, archived rows included. The app now catches it in
`createSupplier` (via `insertSupplier`, so the Shelter Friend wizard gets it too) and `updateSupplier`.

- Detected by Postgres code `23505` plus the index name `suppliers_name_per_shelter_idx`, never by message wording.
  `src/lib/db-refusal.ts` was read first: it converts SQL-raised dictionary KEYS, and a constraint violation raises none,
  so it does not fit; this follows `databaseFailure()` in matching on the code, and adds the index name so another
  unique index is not misreported as this one.
- The holder is looked up (case/space folded in the app, as the index folds them) so the message can name it. Archived
  holder gets its own sentence pointing at restoring it, because that row is not in the default list.
- A rename onto an archived name takes the same path (`updateSupplier` passes its own id so it never names itself).
- No permission changed; no card added.
- Found, not fixed: a login holding only the `suppliers` card got "new row violates row-level security policy" on creating a
  supplier on dev, while Admin could. Not caused by this change (the error comes before any of this code). For the planner to file.
