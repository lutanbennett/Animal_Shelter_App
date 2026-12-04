# 2026-12-04 — The upload centre, phase 1 (no model): schema and specification for the app half (#updct)

**Lutan, 2026-12-04:** build phase 1 now, without a model: one door, the person says what the document is, the right
form opens with the file already on it; a model comes later to remove that question. **This PR is the schema
(`0479_document_uploads.sql` the table, `0480_document_uploads_policies_by_card.sql` its policies and, in 0479, `definer_all` with its registry line) and this specification. It builds no screen, route or action.** Phase 2 (a model reading the
document) is out of scope: production has no model configured (planner's Pi read, 2026-12-04).

**Step zero, 2026-12-04, against `origin/main` at `7a371b3c0`:** `ls src/app | grep -i upload` is empty; `grep -rn "from an upload" src supabase`
is empty; no column records an upload's chosen type; the only upload-centre decision on `main` is
`2026-12-04-upload-centre-read-the-model-first.md`, which is **superseded for phase 1** and not edited here. The gap is real.

## The one table: `document_uploads` (one table was enough; no second was needed)

| Column | Meaning |
|---|---|
| `id`, `shelter_id` | Row id; the shelter (default `current_shelter_id()`, plus the usual restrictive per-shelter policies of 0392). |
| `uploaded_by`, `uploaded_at` | Who and when. Insert is refused unless `uploaded_by = auth.uid()`. |
| `drive_file_id`, `file_name`, `mime_type` | **The file, uploaded once to the shelter's own Drive and referenced.** Unique per shelter, so one file cannot be filed twice. |
| `chosen_type` | **What the PERSON said it was.** Required, one of the eight types below. This is the only baseline a model's guesses can be judged against, and nothing a model does may overwrite it. |
| `suggested_type`, `suggestion_confidence`, `suggested_by` | **The seam. Null in phase 1.** A model writes its guess, a 0–1 confidence and its own name (`suggested_by` is required whenever a suggestion exists). Comparing `suggested_type` with `chosen_type` is the measurement. |
| `resident_id` | The resident the button was pressed from, if any. Known from where the person was, never read from the document. Null from a neutral screen. |
| `record_kind`, `record_id`, `recorded_at` | **What it became.** Set by the activity's own action after that action saves (both or neither; unique, so a record has at most one upload). This is how every record "says it came from an upload": `select … from document_uploads where record_kind = 'blood_tests' and record_id = <id>`. No column was added to any existing table. |
| `discarded_at` | A wrong or abandoned upload is discarded, never deleted (no delete policy), so the record of the mistake survives. |

**Correctable in one press:** the app half offers "this was the wrong type" on a recorded row. It uses the activity's own undo/delete
where one exists, then clears the link and discards or re-types the upload. It does not invent a write path for this.

## Access: no card of its own

`document_uploads` has one select, insert and update policy, each a `case chosen_type` naming `has_permission(...)` for **the activity the type's own action asks** (written out in each policy because CI reads policy text; there is no helper function).
Nothing is granted by the table; a login holding none of the eight activities sees and writes nothing. Admin is untouched (the SQL
function defers to `has_permission()`, which already short-circuits Admin). **There is no "upload centre" card and none may be added.**
No role is read by key or name anywhere. Select is checked at read level for `medical.visits`; every write at the level the action asks.

## The screens this replaces (for Lutan to agree or not; his own test is that it must REMOVE screens)

Each is a place where a person today must already know the document type before they can upload. The app half deletes the upload control
from these and leaves the screen's other content alone:

1. Bills inbox "Add bills" (`/bills`, posting to `src/app/api/bills/new/route.ts`).
2. Utility-bill file picker (`/bills/utilities`).
3. Stock receipt / delivery bill photo (`BillPhotoField` on the stock receipt screens).
4. Maintenance job bill photo (`BillPhotosSection`).
5. Blood-test report attachment (`src/app/blood-tests/new`, `src/app/api/blood-tests/[id]/attachments/route.ts`).
6. Clinic-visit report attachment (`src/app/api/clinic-visits/[id]/report/route.ts`).
7. Resident photo upload (`src/app/residents/[id]/photos`, `src/app/api/residents/[id]/photos/route.ts`).
8. Shelter photo upload (`/photos/add`, `src/app/api/photos/shelter/[id]/route.ts`).

**Not replaced, and said plainly:** the *forms* themselves stay (the door opens them); video upload (`api/residents/[id]/videos`, a direct-to-Drive
path with its own size rules), website photo/logo/merch uploads, adoption-update photos, CSV bill import, and facility-map plans are
**not** part of phase 1. Items 1–4 and 5–8 are listed from reading the routes named; **the app half must confirm each screen's current
location before deleting its control**, and report any this list missed. Net effect if all eight go: eight upload controls become one.

## Each type offered, and the activity its action actually asks

Read from the code, not from labels. The 0480 policies repeat the same activity so the table and the action cannot disagree.

| `chosen_type` | Activity | Where the action asks it | Existing action that writes the record |
|---|---|---|---|
| `general_bill` | `bills.general` | `src/app/bills/actions.ts:204` | `recordGeneralBill` (card from `bills_inbox` → general bill) |
| `utility_bill` | `bills.utilities` | `src/app/bills/utilities/actions.ts:43` | `recordUtilityBill` / `fileCardAsUtilityBill` |
| `maintenance_bill` | `maintenance.bills` | `src/app/bills/actions.ts:153` | `matchBillToJob` |
| `stock_receipt` | `stock.delivery` | `src/app/bills/actions.ts:50` (`mayMatch`), `src/lib/bills/upload.ts` `mayFileBill` | `matchBill` |
| `blood_work` | `medical.blood_tests` | `src/app/blood-tests/new/actions.ts:40`; attachment route `:40` | `createBloodTest` (+ attach the file) |
| `clinic_visit_report` | `medical.visits` at **edit** | `src/app/api/clinic-visits/[id]/report/route.ts:30` | the report route's `record_attachment(…, 'report')` |
| `resident_photo` | `photos.resident_add` | `src/app/api/residents/[id]/photos/route.ts:99` | that route's `record_attachment` (0152 folder guards stay in force) |
| `shelter_photo` | `photos.shelter_add` (plus `photoCategoriesFor`, as the route does) | `src/app/api/photos/shelter/[id]/route.ts:40` | that route (lands WAITING; nothing here publishes a photo) |

**The door lists only the types for which the login passes the activity above** (`can(perms, <activity>)`, level as in the table). A login
allowed none is shown nothing: **the floating control is not drawn at all.** Two cautions for the app half: `resident_photo` and
`shelter_photo` have extra guards beyond the bare activity (category and folder rules), so offer them only when the same helper the route
uses passes; and several types ask the activity at `edit` while a "may see the form" check would pass at `read`, so ask the level the action asks.

## Where the file lands in Drive

**The shelter's own Drive, as everything else does** (per-shelter credentials, 0404 / 0467; the same `getDriveClient()` the routes use).
Phase 1 uploads once to a staging folder, **`Uploads/<yyyy-mm>`** under the shelter's root, and records `drive_file_id`. When the form saves,
the activity's action **moves** the file (`drive.moveFile`, `src/lib/google/drive.ts:305`; the file id does not change) into the folder that
activity already uses (`ensureBillsFolder`, `ensureResidentBloodTestFolder`, `ensureResidentPhotosFolder`, …) and passes the **same id** to
`record_attachment` (which already takes `p_drive_file_id`). The routes today upload inside themselves; the app half splits that into
"upload once" and "attach by reference". **Open for the app half to establish, not assumed:** whether `Uploads/` needs a new `ensure…Folder`
helper (almost certainly yes), and what clears a staged file nobody filed (discarded rows older than N days; N is the app half's to propose).

## The entry point — the one open question, settled: a floating control, not a page

**Chosen: a single floating "Add a file" control mounted once in the root layout (`src/app/layout.tsx`, beside the other app-wide pieces such as
`OfflineBanner`), for signed-in logins only.** Reasons: (1) it needs no navigation, which is the cost this item exists to remove; (2) the layout
is the one place that renders on every screen, so nothing has to be hung on eight screens; (3) pressed from a resident's screen it passes that
resident (`resident_id`), answering "who is this about" for free. **No separate upload page.** The sheet it opens is the only surface; the
type's form opens inside it or in-place beside it with the file already attached. Two doors is the opposite of one door.

**Not established, and the app half must decide by looking at a phone-width screen** (this one is settled by looking, not reasoning): where it
sits so as not to cover reading content or an existing action, and whether any existing fixed bottom control collides. I did not try
it, since this PR draws nothing. If it cannot be placed without collisions, the fallback the item allows is a page with that stated reason.

## "Ask if unsure" and the order of steps

In phase 1 the question *what have you got?* is always asked, so the "ask" path **is** the path. Order: (1) upload once (a route that checks
bytes with `checkFileSignature` and the size cap as the existing routes do, and refuses cross-site); (2) the row is inserted with `chosen_type`
from the picker; (3) the form opens with the file reference; (4) the form's own action saves the record and sets `record_kind/record_id/recorded_at`.
Steps 2 and 4 are separate writes on purpose: step 1 gives a model something to read before step 2, and step 2's `chosen_type` is the baseline.

## The seam a model will be inserted into (one paragraph, for a reviewer to check)

The document type is a **value**, `chosen_type`, carried in the `document_uploads` row and passed to the type-to-form dispatch; it is never
implied by which button was pressed. A phase 2 model slots in **between steps 1 and 2**: one function, `suggestDocumentType(uploadId)` in
the app half's upload module, reads the stored file by `drive_file_id` (the file already exists in Drive before any type is known) and writes
`suggested_type`, `suggestion_confidence` and `suggested_by` on the same row; the picker then pre-selects `suggested_type` when confidence is high
and asks otherwise, and what the person finally picks still lands in `chosen_type`. Nothing else changes: the dispatch, the forms and the records are
untouched, and `suggested_type` against `chosen_type` is the evaluation. **If the app half cannot name a function that takes the upload id and
returns a type with a confidence, the seam has not been built, and this paragraph is the test.**

## What it must never become

Not a permission: no card, no role, no new write path for any record. Not a guess: nothing infers a resident or a type in phase 1. Not a
seventh way to upload a photo: it ships only by removing the eight controls above.

## Not built, said plainly

Every route, page, component, action, the layout mount, the staging folder helper, the screen removals and the manual/i18n text. All of `src/`.

## Proof

`supabase/harness/0479_document_uploads_harness.sql` on dev (`node scripts/run-harness.mjs`), rolled back, printed `HARNESS-OK`: an unknown
type, half a record link, an unattributed suggestion, a confidence above 1 and a duplicate file are all refused, and `anon` cannot read. **It
does not prove the per-activity card policy for a login holding some cards**, nor shelter scoping as anon (no JWT claims are set); the app half's
test must use `dev-signin.mjs --cards <one card>` for each type, and a login with none must see no door.
