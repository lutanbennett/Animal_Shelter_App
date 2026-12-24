# 2026-12-24: the loader follows 0619 for procedures on deceased animals

**Context.** `2026-12-24-loader-procedures.md` skipped every procedure for a deceased animal (`animalIsDeceased`) because the lock refused them. 0619 (`2026-12-24-procedure-on-or-before-death.md`) now accepts a procedure dated on or before the day of death.

**Decision.** `planProcedures` takes a map of resident id to day of death and leaves alone only a procedure dated AFTER it (`afterDeath`), so one refused insert cannot roll back a load. The 5 CT scans and vision tests it used to skip are dated months before the animals died and now load.
