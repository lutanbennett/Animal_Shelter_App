# Blood test values get their own table (#cbcch t2, migration 0657)

**Shape:** `blood_test_values`, one row per printed value per `blood_tests` row. It is not tied to CBC: the panel is the parent
test's type, so kidney, liver and urine values need no new table.

Choices that are not obvious from the file:

- **One row per analyte and unit**, not per analyte. A report often prints a white cell as both a percentage and a count; both are
  kept, and the chart (t5) picks or converts one.
- **`analyte` is the charting name, `printed_name` the report's.** The list of analyte names is the writer's (t3, t4), not a
  database list, because "More" holds whatever a lab prints.
- **`qualifier` and `value_text`** hold "<0.1" and "negative" without forcing them into a number. A blank is null.
- **`value_source` has no default.** A writer must say `typed` or `extracted`. A trigger keeps a typed row when an extraction
  tries to update it. It does not stop a re-run that deletes and re-inserts, so the loader (t4) must update, not replace.
- **Access is `medical.blood_tests`**, read at read level and written at write level, as on `blood_tests`. No new card.
- **Delete is allowed at write level**, unlike `blood_tests` (Admin only), so a line entered under the wrong name can be removed by
  whoever may correct the test.
- **A deceased resident's values** can be added and corrected, as a late result can (0320), and cannot be deleted.
- **Audited**, and listed in `AUDIT_TABLES_NOT_LISTED` until the form (t3) gives it a screen and labels.

**For t3 and after:** the resident record archive (`src/lib/archive/resident-record.ts`) lists blood tests and will need these values
once something writes them.

**Production needs 0657** (`node scripts/apply-migrations.mjs --env production`). Nothing reads it yet.
