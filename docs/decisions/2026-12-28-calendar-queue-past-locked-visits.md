# The deceased lock lets the calendar sweep write its own columns (#stkjb t1)

## Reproduced on dev
A completed visit of a deceased animal stayed pending through two real sweeps that reported `failed: 0`. The sweep's stamp
(`calendar_synced_at`) was refused with `23001 This resident is deceased` and the returned error was ignored.

The same run showed a second fault: `clinic_visits.clinic_flag` (generated, 0564) has no value in `NEW` inside a BEFORE trigger,
so the lock saw it as changed on every update. 0310's promise that a visit's cost and notes stay editable had not held since 0564.

## Choices (0653)
- **Change the lock, not only the queue.** Filtering locked visits out in code would leave them counted as waiting for ever, and a
  deceased animal's visit that still has an event needs the sweep to write to it. The six sync columns are bookkeeping about Google,
  not the record. `calendar_changed_at` and `calendar_change_kind` stay locked.
- **Completed with no event is not queued** (the trigger), and those already queued are taken out by the migration. Only `completed`:
  a `cancelled` visit can have a create still in flight, and must stay queued so that event is removed.
- **A refused write is counted as `unsaved`**, logged, and the Worker records the run as failed.
- The backfill writes an audit row for each visit it takes out of the queue.
