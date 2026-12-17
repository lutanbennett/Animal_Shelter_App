# Prescription capture: the form, no model (#rxcap t5)

2026-12-17. Built from `2026-12-17-prescription-capture-schema.md`. One form, one write path (`writePrescription`).

- **Running course:** same resident, same medicine, overlapping dates. Refused on the server unless each one is named in
  `replaceId`; the form shows a required tick. The check is in the shared write, so the assistant's card gets the same
  refusal. A course starting on the same day ("already recorded") or later cannot be replaced; edit it.
- **Replace** ends the old course the day before, then inserts. If the insert fails the old end date is put back. It is not
  one transaction (no migration in this stream).
- **The report link** is checked by the action through the user's session (`loadReportSource`): a report, on a visit of this
  resident. Edit never writes it.
- **mg/kg** is a helper that fills the dose box; it is not saved. Two decimals (two significant figures under 0.1). A login
  without `medical.weight` read is told it cannot see weights, not that there is none.
- **Add new medication** is drawn only with `stock.medications` (0291), on add and edit.

## Found, not fixed
- The forecast leaving out owner-supplied courses is #rxcap t8 (migration 0560, its own stream).
- The check for a running course is on create only: editing a course onto another one's dates is not refused.
