# Bill categories on the label path (#thpol t2)

`bill_kinds.label` is a short name, so it is a **label**, not prose: migration 0627 adds `bill_kinds.labels jsonb`, registers
`('bill_kinds','label')` in `translatable_labels` (group `money`, not optional, so a missing Thai is counted), and attaches
`record_label_sources()`. `th_column` is nominal (`label_th`): the `_th` columns were dropped in 0600 and nothing reads it.

- `expense_kinds()` now also returns `labels`, because the Expenses card cannot read `bill_kinds` directly (0536).
- Readers changed: Expenses page (the type tree) and the bill form / list options (`form-options.ts`). Both use `labelOr()`, so the
  typed English is the fallback and what a shelter typed is never overridden.
- **Found, not changed:** the Expenses CSV and the tax pack (`expense-lines.ts`) stay in English: they are filing documents with no
  reader language. Bills settings, the CSV import and the bills export still show the typed name (staff-facing setup/import).
- The Translations page's "money" section was titled "Fixed outgoings"; it now holds two lists, so it is titled "Money" (en and th).
