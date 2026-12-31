# Chemistry panel values (#cbcch t7)

- **The names come from printed reports.** `CHEMISTRY_ANALYTES` (`src/lib/blood-values/analytes.ts`) holds 17 lines and only the
  spellings found in the 2026-12-31 transcriptions of the shelter's own lab sheets. ALP, for example, is matched as
  "Alkaline phosphatase" and "ALKP" because those were printed. Blood gases, fructosamine, lipase and plasma protein get no
  box; "Add another value" takes them and they chart under More.
- **Which boxes show** follows the stored type name: "CBC…" shows CBC, a name containing "chemistry" shows chemistry. A type
  renamed to something else shows no boxes, as for CBC today.
- **Old rows are read, not rewritten.** Chemistry lines saved by the CBC backfill (a sheet with no separate chemistry test) are
  stored under the printed name (`alt_sgpt`). `chartAnalyte()` puts them on the panel's line at read time, so no migration or
  data change is needed. CBC keys are left alone, so a PCV kept beside an HCT stays its own line.
- **No normal range or unit is supplied**, as for CBC.
- **Lao:** the CBC strings had no Lao before this; both panels now have a machine draft.
