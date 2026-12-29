# Blood results over time on the animal's page (#cbcch t5)

- **Newest date first.** A phone shows one date column beside the names without scrolling, and the latest result is the one wanted.
  The chart runs oldest to newest, on a true time axis.
- **A line is one value in one unit.** Units are matched on spelling only ("x10³/uL" is "10^3/µL"). **Nothing is converted**, so a
  white cell type printed as a percentage by one lab and a count by another shows as two lines. The agreed rule "chart one unit,
  converted by a fixed rule" (2026-12-28) is **not built**: converting needs the same test's total white count and belongs with the
  past reports (t6), when there are real mixed units to check it against.
- **The shaded range is the one printed on each report.** Where every report agrees it is a full-width band; where they differ the
  band follows each report and the text under the chart says so. A one-sided range is shaded only when all reports agree on it.
- **Recharts**, already a dependency, loaded only when a value is tapped. No new dependency.
- Only tests with saved values get a column. A test with just results text or an attached file stays in the list below.
