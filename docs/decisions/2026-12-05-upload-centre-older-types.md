# Upload centre: the six older types onto the staged path (#updct, part)

**Wired.** `STAGED_TYPES` now holds all eight types. `/api/uploads/[id]/attach` sends the six older ones to `src/lib/uploads/attach-older.ts`, which moves the staged file (same Drive id) out of `Uploads/<yyyy-mm>` and hands it to `record_attachment()`, the RPC the old routes already call:
- the four bill types make a Bills inbox card (as `/api/bills/new` does) and file onto it as owner `bill_inbox`; the card asked is `mayFileBill` for the type, as before;
- `resident_photo` asks `photos.resident_add` and the folder rules from `photoCategoriesFor`, as `/api/residents/[id]/photos`; `shelter_photo` asks `photos.shelter_add` plus the Shelter category and uses the same two narrow functions (0219) as `/api/photos/shelter/[id]`;
- a photo type refuses a PDF (the old photo routes do), a refused record puts the file back in `Uploads/`, `chosen_type` is never touched.
`registerStagedUpload` now accepts a null resident (bills belong to none). The sheet stages on every screen, not only a resident's.

**Nothing removed.** Every old route and control is untouched; the diff holds no deletion of one. Migration: none. 0480's four `case chosen_type` policies already name all eight types with the same activities, so no `0482`.

**Open question 1, adding a page to an existing bill.** Built the first page only. The staged path always makes a new inbox card; the `/bills/general` "add a page" control is unchanged and still works. The staged path is for the first file, which is what the door is for. For the planner to file: let the sheet add a page to an existing bill if the shelter asks for it.

**Open question 2, `shelter_photo` in `RESIDENT_TYPES`.** Right as built. A shelter photo is filed against a resident (the Shelter folder of that resident, `/api/photos/shelter/[id]`), so it needs the resident whose screen the person is on. Not changed.

**Found, not fixed.** A person who stages a file and then closes the sheet leaves an unreferenced file in `Uploads/` (already noted by the previous PR). The staged path creates the bill card only at filing, so a refused record deletes it again.
