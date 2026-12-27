# Report explorer: maintenance jobs, shop orders, animal reports (#xprpt t5, 0650)

Lutan chose these three on 2026-12-27 and said the item then closes; further subjects are asked for when needed.

| Subject | Card activity (what the table's select policy asks) | Measures | Groupings |
|---|---|---|---|
| Maintenance jobs | `maintenance.jobs` read | raised, completed | status, kind of place, due date |
| Shop orders | `merch.manage` read | orders, value excluding cancelled | payment state, region, payment method |
| Animal reports | `animal_report.manage` read | reports | report type, species, status |

- **Animal reports show no free text.** Description, location, name, phone, email and photo are never selected, so no grouping or drill-down can carry them.
- **Shop orders show no buyer.** The drawer lists the order number and payment state and links to the order page, which asks the same activity.
- **Maintenance place is its kind (enclosure, zone, elsewhere), not the zone's name.** Zone names are read under `facility.enclosures`, which a maintenance card need not hold, and the typed place is free text. The job title is shown in the drawer, as the maintenance board already does.
- **No "recurring" grouping:** the `maintenance` table has no link to a recurring job.
- **Grouping values are the stored codes** (`stray`, `in_progress`, `awaiting`), as the other subjects show theirs.
- "Report type" has its own label key (`report_kind`), because `kind` already reads "Bill type" (`dimensionKey` in `spec.ts`).
