# 2026-12-24: the bills loader makes procedures from the sheet's Procedure column

**Context.** The sheet has a Procedure column (26 entries on 22 bills in the 2026-12-24 sheet). Nothing read it, so a CT scan was only words in a line description.

**Decision.** `--procedures` (needs `--visits`, like `--blood-tests`) makes ONE procedure record per bill, animal, day and type, for the animal the line names, dated the bill's day and linked to that animal's visit (`scripts/lib/bills-procedures.mjs`, SQL in `visitSql`). The converter writes the sheet's word as a procedure type's own name (`--procedure-types <names>`; the sheet's own spellings are mapped in `PROCEDURE_ALIASES`, for example Dental Xray is an X-ray, Lutan 2026-12-24); a word that is no type is a finding, never a guess. A procedure the animal already has for that day and type is matched, not added. The line's description goes in the notes as "From the bill: ...". No cost: the bill line is the money.

**Found, not fixed: a deceased animal's procedure is left alone and counted (`animalIsDeceased`).** The deceased lock (0603) allows a new visit on or before the day of death but no new procedure, so one such insert would roll back the whole load. A euthanasia procedure on the day of death is the obvious case. Extending 0603 to procedures is a rule and a migration for Lutan to decide, not something the loader works round.

**Proved by:** unit tests. The SQL is run for the first time by the UAT load, which is one transaction, so a fault rolls back whole.
