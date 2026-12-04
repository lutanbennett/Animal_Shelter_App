# 2026-12-04 — The upload centre, phase 1 app half: what was built, what was not, and the seam (#updct)

Built from `2026-12-04-upload-centre-schema.md` (not edited). A floating **Add a file** control, mounted once in the root layout
(`src/app/UploadCentre.tsx`, `src/app/UploadCentreSheet.tsx`), for a signed-in login whose cards let it file something. No page.

## What it does

The person picks a file, says what it is (a value held in the sheet, `chosen_type`), and the type's **own existing route** saves the
file and its record; the sheet then writes the `document_uploads` row (`recordDocumentUpload`, wrapped in `runWriteAction`) with
`chosen_type`, `record_kind`, `record_id`, `recorded_at` and, from a resident's screen, `resident_id`. `suggested_*` stay null.
A wrong upload is discarded (`discardDocumentUpload` sets `discarded_at`); nothing is deleted.

- **Bills** (general, utility, maintenance, stock delivery): `POST /api/bills/new` (unchanged) makes a Bills inbox card with the photo;
  the sheet links to `/bills`, where the card's existing form files it. `record_kind = bills_inbox`.
- **Resident photo / shelter photo:** the unchanged `/api/residents/[id]/photos` and `/api/photos/shelter/[id]` routes. Offered only on a
  resident's own screen (`/residents/<id>`), where the resident is known from where the person is. `record_kind = attachments`.
- **Gating:** `offeredTypes()` in `src/lib/uploads/document-types.ts` asks, per type, the activity the schema decision's table names
  (`bills.general`, `bills.utilities`, `maintenance.bills`, `stock.delivery`, `photos.resident_add` plus `photoCategoriesFor`,
  `photos.shelter_add` plus the Shelter folder). A login offered nothing gets no control at all. The sheet's props default to offering
  nothing. Hiding is the courtesy: the route and the table's policies still decide.

## Not done in this PR, said plainly (the item stays open)

1. **`blood_work` and `clinic_visit_report` are not offered.** Both need a record to attach to (a new blood test form; a chosen visit),
   which is more than a sheet field. They stay in the type list and are not drawn.
2. **The eight old upload controls were NOT removed.** The spec says phase 1 ships only by removing them; this PR adds the door and
   removes none, so by Lutan's own test it has not yet simplified anything. Removal is the next step, once the door is agreed.
3. **File is not staged before the type is picked.** The spec's order was upload once to `Uploads/<yyyy-mm>`, insert the row, then
   attach by reference. That needs each route split into "upload" and "attach by id" (`moveFile`). Here the type's own route uploads
   (to the folder that activity already uses) *after* the pick, and the row is written after the route succeeds. Consequence: no
   stored file exists before the type is known, so a model has nothing to read at that point yet. No `Uploads/` folder helper or
   staged-file sweep was built either.
4. **From a neutral screen only bills are offered.** The photo types need a resident, and a resident picker in the layout would load the
   whole resident list on every page. Photos are therefore offered from a resident's screen only.
5. **"Wrong type" only discards the upload row**; it does not undo the bill card or photo (the inbox card and gallery have their own
   delete). The sheet says so.
6. The sheet uses a plain row insert in one step (record fields set together with the insert, after the route's save), not "the activity's
   own action sets them": the activities here are routes, not server actions.

## The seam a model will be inserted into

The document type is the value `chosen_type`/`DocumentType` carried through the sheet's state into `recordDocumentUpload` and the choice of
route; it is never implied by a button. A model slots in with `suggestDocumentType(uploadId)` (`src/app/upload-centre-actions.ts`, a stub
returning null): it takes the upload id, reads the stored file by `drive_file_id`, and would write `suggested_type`, `suggestion_confidence`
and `suggested_by` on the same row; the picker would then pre-select a confident suggestion and otherwise ask, and the person's final pick
still lands in `chosen_type`. **The one thing missing is item 3 above:** until the file is staged before the pick, there is no stored file for
that call to read, so phase 2 needs the upload-once split first.

## Proof

Driven headless Chrome (`scripts/lib/driven-session.mjs`) on dev, phone width (390px): a login holding only `view_residents` shows no
control; Admin on a resident's screen filed a bill (inbox card made, `document_uploads` row read back: `chosen_type = general_bill`,
`record_kind = bills_inbox`, `suggested_type` null) and a resident photo (row read back with `resident_id`), and the discard set
`discarded_at`. Not yet driven: each type under `dev-signin.mjs --cards <one card>` (the schema decision asks for it), the
utility/maintenance/stock bill types (they share the bill route), and the shelter-photo type.
