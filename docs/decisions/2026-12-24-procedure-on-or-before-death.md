# 2026-12-24: a procedure may be recorded for a deceased animal on or before the day of death (0619)

**Context.** The deceased lock (`enforce_deceased_lock()`) made a deceased animal's record read-only. 0603 let a clinic visit through when it is dated on or before the day of death, but nothing else. The bills upload made 18 procedures from the sheet's Procedure column and had to skip 5 (CT scans and vision tests dated months before the animal died), because the lock refuses every new procedure on a deceased animal whatever its date. Lutan, 2026-12-24: the same rule as the visit should apply.

**Decision.** 0619 restates the 0603 function body with one change: a new procedure is accepted when its own date is on or before the day of death, the same test the visit uses. A procedure dated after the death, an update that moves a procedure's date, every other new record type and every other update stay refused. The date is read through `to_jsonb(new)` so the one trigger body names no column only one table has.

**Not changed.** Blood tests (0320 already lets a late result arrive), weights, immunisations and the rest are exactly as they were.
