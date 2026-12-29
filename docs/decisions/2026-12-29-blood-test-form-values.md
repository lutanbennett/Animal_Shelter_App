# CBC value boxes on the blood test form (#cbcch t3)

- **Shown only for a CBC type** (stored name starting "CBC", the rule the form already used to preselect it). Other panels are t7.
- **No unit or range is prefilled.** Both are the ones printed on that report (labs, dogs and cats differ), so a default would
  be a guess saved as fact. The unit box offers a list.
- **Analyte keys** are the loader's (`src/lib/blood-values/analytes.ts`), including its printed-name aliases. "Add another value" covers
  everything else the report prints, including the second unit of a cell type (percentage and count are two rows).
- **A line with no result is not saved**, whatever was typed beside it. "<0.1" is a limit, "negative" is text.
- **Two inserts, no transaction.** Values are checked before anything is written. If the values insert still fails, the test is
  already saved (only an Admin can delete it), so the form says the values were not saved and does not offer Save again.
  An RPC would need a migration.
- **No editing of values after saving** yet: there is no edit screen for a blood test. Not built here.
