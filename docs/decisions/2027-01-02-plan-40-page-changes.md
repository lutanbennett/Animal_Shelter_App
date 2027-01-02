# Plan 40 page changes (#pgfx4): procedures edit and archive, compact rows, tap sizes

Date: 2027-01-02. Stream `pgfx4-build`, plan 41 batch 2. Every change was agreed with Lutan in the plan 40 page reviews
(`docs/decisions/2026-12-31-page-reviews-collect-changes.md`); none was re-opened here.

## t5: a procedure is edited and archived like a prescription

- **Migration `0688_procedure_archive.sql`** adds `archived_at`, `archived_by`, `archive_reason` to `procedures` with the
  same consistency check 0124 put on the four medical kinds. Additive; no policy or function changed. Proven by
  `supabase/harness/procedure_archive.sql` (reason without `archived_at` refused; reason round-trips; restore clears).
- **Archive and Restore** reuse the one medical archive: `procedure` was added to `MEDICAL_ARCHIVE_KINDS`, so
  `archiveMedicalRecord` / `restoreMedicalRecord` (`src/app/residents/[id]/archive-actions.ts`) do it. **They ask
  `medical.archive`**, and the button is drawn on `canArchive("procedure")`, which is `can(perms, "medical.archive")`. In
  the database the update is `procedures_update_perm`, `has_permission('medical.procedures')` (0264), exactly as
  prescriptions' archive rests on their own update policy.
- **Edit** is `/procedures/[id]/edit` with `updateProcedure` (`src/app/procedures/[id]/edit/actions.ts`). **It asks
  `medical.procedures`** (page guard `requirePermission("medical.procedures", "edit")`), and the Edit button is drawn on
  `can(perms, "medical.procedures")`. It corrects type, date, linked visit and notes (with #tags); files stay on the
  tab's row. An archived procedure is not editable (restore it first), as with prescriptions.
- **Where an archived procedure disappears:** the resident's Procedures list (with Show removed), the hub tile's count
  and latest, a clinic visit's page and its pop-up, the clinic hub's linked counts, the management dashboard and the
  medical timeline reader (`src/lib/timeline/medical.ts`, one `.is("archived_at", null)` line). Not filtered, on purpose:
  the resident record export (`src/lib/archive/resident-record.ts`, which keeps everything) and the held-file drain.
- Card context (transient): `medical_records` carries both `medical.procedures` at edit and `medical.archive`.

## The rest

- t1: the chip line is gone from Procedures (a chip is recorded on the hub's Microchip page); Clinic visits keeps its
  read-only line.
- t2/t4: `ProcedureList` is two short lines with files, attach, edit and remove beside them. The file's remove X now
  shows wherever the device has no hover (`[@media(hover:hover)]`), so an iPad can remove a file; a mouse still sees it
  on hover or keyboard focus.
- t3: prescriptions: the medicine and its buttons (edit, end today, remove) on one line; dose and dates under it.
- t6: the Weight page hides the assistant's stamp line (`src/lib/notes/assistant-stamp.ts`, all three languages'
  stamps, read from the dictionaries); typed text and #tags still show; the stored note is unchanged.
- t7: "Since first" (Thai "จากครั้งแรก"). t8: weight, date and buttons on one line.
- t9 and t11: 44 px targets keep on a touch screen; only `pointer-fine` at `md` shrinks them, so a PC is unchanged.
- t10: the return page's second line is `Since <date>` (new key `shelterReturn.since`; the two carer-naming keys it
  replaced were removed in en, th and lo).
- t12: the rehome heading is inline text with the code `whitespace-nowrap`, so the code follows the name unbroken.

## Found, not fixed

Nothing ungated: every control on the changed rows asks the activity of its own action, listed above.
