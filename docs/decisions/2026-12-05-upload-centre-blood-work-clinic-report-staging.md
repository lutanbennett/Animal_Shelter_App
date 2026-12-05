# 2026-12-05 — Upload centre: blood work, clinic report, and staging before the pick (#updct)

Built on `2026-12-04-upload-centre-schema.md` and `2026-12-04-upload-centre-app-phase-1.md`, neither edited.

**Step zero (against `main` at `5ac52fdf0`):** #2082 shipped the floating door for bills and photos (`src/app/UploadCentre*.tsx`, `src/lib/uploads/document-types.ts`). Blood work and clinic report were in the type list but not offered; nothing stored a file before the pick. The gap was real.

**Lutan, 2026-12-05: nothing existing is removed.** Both paths are live. Every old upload control stays; removing them is a later change after the shelter has used the new path for weeks. If this makes one redundant, that is a finding, not an action.

## What was built

- **Staging:** `POST /api/uploads/stage` stores the file once, in `Uploads/<yyyy-mm>` in the shelter's own Drive (`ensureUploadsFolder`), the moment the person chooses it on a resident's screen, before any type is picked. Same byte check, size cap and cross-site refusal as the other routes.
- **Blood work and clinic report** are now types in the pick list, offered on a resident's screen only (they need a resident) and only when the login passes the activity the type's own action asks: `medical.blood_tests` (`createBloodTest`, attachments route) and `medical.visits` at edit (the report route).
- **Filing is by reference, with the activity's own write path.** `registerStagedUpload` writes the `document_uploads` row with `chosen_type`; `POST /api/uploads/[id]/attach` then moves the file (`moveFile`, id unchanged) into the folder that activity already uses and calls the same `record_attachment()` RPC with the same parameters, with the same deceased lock. It then sets `record_kind/record_id/recorded_at` (both or neither). If the RPC refuses, the file is moved back to staging. The two original routes are untouched.
- **Blood work** opens `/blood-tests/new?residentId=…&upload=<id>`; the form shows "File already attached" and Save files the file after `createBloodTest`. **Clinic report** asks which open visit and files straight away.
- `chosen_type` is written once at registration and never updated; `suggested_*` stay null.

## The seam (checkable)

`suggestDocumentType(driveFileId)` in `src/app/upload-centre-actions.ts` is the function: it takes the Drive id of the already-stored file (`/api/uploads/stage` made it exist before the pick) and would return `{ type, confidence, by }`. The sheet would pass those into `registerStagedUpload`, which would write `suggested_type`, `suggestion_confidence` and `suggested_by` beside `chosen_type`, and the picker would pre-select a confident suggestion. It returns null today. **It takes the Drive id, not the upload id as the schema decision said, because `chosen_type` is NOT NULL (0479): a row cannot exist before the pick without a migration, which this stream may not carry.** The stored-file-before-the-pick requirement is met; the row-before-the-pick wording is not, and that is the one place this departs from the brief.

## Not done, said plainly

- **The six older types are not staged.** Bills and photos still upload through their own unchanged routes after the pick. Staging them needs each route split into upload and attach-by-id. A consequence: when a file was staged on choose and the person then picks an older type, the staged copy stays in `Uploads/` unreferenced. No sweep exists yet; proposed: delete staged files with no `document_uploads` row, or a discarded one, older than 14 days.
- Neutral screens (no resident) still offer bills only.
- Discarding a wrong-type row does not undo the record; the record's own delete does.

## Proof (driven, headless Chrome, `scripts/lib/driven-session.mjs`, dev)

Admin on a resident's screen: pick list shows all eight types; blood work staged, registered, form opened with the file attached, saved, `document_uploads` read back with `chosen_type=blood_work`, `record_kind=attachments`, `suggested_type=null`. Clinic report filed on a visit, read back the same. A deceased resident was refused by the deceased lock, leaving the row unlinked and the file staged. `--cards medical_records` was offered exactly blood work and clinic report; `--cards view_medical` got no button.
