# Records without their document: what happens today (#nodoc t1, options for t2)

**Survey only. Nothing is decided here and nothing in `src/` or `supabase/` changed.** t2 is Lutan's.

## The answer in short

**No database constraint ties a record to its document.** Documents are `attachments` rows pointing at a record by
`owner_type` + `owner_id` (`0001_initial_schema.sql:420`), so a record is always saved first and the file added after.
A requirement exists only where **the record is the file** (a `drive_file_id not null` column, or a form that takes
both at once), plus one screen-only check.

- **Refuses** = it cannot be saved without the file.
- **Silent** = saves, and nothing afterwards asks for the file. An empty "no files" line on the record's own page counts as silent.
- **Looks broken or thin** = saves, and later shows a gap a reader would notice.
- **Marked** = saves, and the system says the document is outstanding.

## Records that can carry a document

| Record type | Where it is saved | Today | Evidence |
|---|---|---|---|
| Bill typed by hand | `save_bill()` | Silent. A failed upload is reported once; the bill stays | `0543_bill_discount_and_deposit.sql:204`; `bills/list/BillForm.tsx` (save, then upload) |
| Bill from a photo or email (waiting card) | `POST /api/bills/new` | **Refuses**: no file, no card; a failed upload deletes the card | `api/bills/new/route.ts`; `lib/bills/upload.ts:49` |
| Bill card made from a delivery invoice amount | `receive_invoice()` | Looks thin: the card is drawn with a blank page icon | `0530_bill_receiving.sql:156-159`; `bills/BillsInbox.tsx:197` |
| Maintenance job's "add receipt photo" | screen, then `/api/bills/new` | **Refuses**, on screen | `maintenance/[id]/MaintenanceBills.tsx:75` |
| Maintenance job's "type the amount" | `save_bill()` | Silent. The same receipt goes in with no photo | `maintenance/[id]/MaintenanceBills.tsx:100` |
| Payment slip on a bill | attachment on the bill | Silent (always optional) | `0542_payment_slip.sql` |
| Stock delivery | `deliveries/actions.ts` | Silent (invoice photo optional) | `deliveries/actions.ts:62,199-208` |
| Blood test | `blood-tests/new/actions.ts` | Silent. On a closed record no file can be added at entry | `blood-tests/new/actions.ts:57`; `BloodTestForm.tsx:228` |
| Procedure | `procedures/new/actions.ts` | Silent | `procedures/new/actions.ts:119` |
| Clinic visit report and bill | the visit, then attach | Silent ("none" on the visit page) | `clinic-visits/[id]/ReportSection.tsx:81`; `clinic-visits/[id]/page.tsx:219` |
| Maintenance job (before and after photos) | attach after | Silent | `api/maintenance/[id]/attachments/route.ts` |
| Adoption update, staff entry | `saveAdoptionUpdate()` | Silent (words and photos both optional; a public share needs words) | `residents/[id]/adoption-updates/actions.ts:55-115` |
| Adoption update, website form with no account | `lib/website-updates/form.ts` | Silent. **Words** are required, photos are not | `form.ts:51-53` |
| Community animal report | `reportAnAnimal()` | Silent if no photo; **refuses** if a chosen photo cannot be stored | `services/report-animal/actions.ts:30-38` |
| Resident (profile photo) | resident record | Looks thin: "no photo" placeholder, including on the public adopt pages | `adopt/ResidentCard.tsx:49-59` |
| Appeal, event, project | their own actions | Looks thin when public: placeholder instead of a cover | `events/EventCard.tsx:21-29`; `our-work/ProjectCard.tsx:37-47` |
| Outing | outreach | Silent | `outreach/[id]/edit/OutingPhotos.tsx:51` |
| Merch product | `management/merch-shop/actions.ts` | Looks thin: the shop draws no picture | `0369_merch_shop_schema.sql:47`; `shop/merch/page.tsx:91` |
| Shop link | `admin/shop/actions.ts` | Looks thin (photo optional, added after) | `shop/page.tsx:87` |
| Shelter friend (logo) | `management/shelter-friends/actions.ts` | Looks thin (logo optional, added after) | `0076_shelter_friends.sql:59`; `actions.ts:459` refuses only an empty logo *upload* |
| Donation way (PromptPay QR) | `admin/website/actions.ts` | Looks thin: the way shows with no QR | `donate/DonateWays.tsx:115` |
| Donation receipt (generated, not uploaded) | `issue`, then filed on Drive | **Marked**: "not on Drive" until a retry files it | `management/donations/actions.ts:59,97`; `donations/page.tsx:126` |

## Records that are the file (they already refuse)

| Record type | Evidence |
|---|---|
| Resident photo and video | `attachments.drive_file_id not null` (`0001:425`); the upload routes refuse an empty request |
| Foundation paper | `0362_foundation_document_store.sql:51`; `management/foundation-papers/actions.ts:56` |
| Website hero, logo, gallery and page photos | `admin/website/actions.ts:590,672,740,1202` |
| Reel | `0322_reels.sql:26`; `reels/ReelForm.tsx:116` |
| Meme | `memes/actions.ts:104` |
| Facility map plan | `admin/facility-map/actions.ts:337` |
| Upload-centre staged document | `0479_document_uploads.sql:13` |

Immunisations, weights and microchips have no document attached to them at all, so there is nothing to require.

## t2: the question, one line per type

Three answers: **required**, **optional** (may exist without), **marked** (may exist, shown as awaiting its evidence).

**Two things to know before answering.**
1. **Your 1,133 historic bills carry no photo on any row.** A required-photo rule would have refused the whole import.
2. **"Required" also means a shelter whose photo storage is not connected cannot record that thing at all** (your instruction
   of 2026-12-13: the form is switched off too, `#nodoc` t3). "Marked" keeps working with no storage.

| Record type | Recommended | Why |
|---|---|---|
| Bill (typed, delivery, maintenance) | marked | Money needs evidence, and paper gets lost. Imported history is exempt from the mark |
| Payment slip | optional | A cash payment has none |
| Stock delivery | optional | The bill carries the evidence |
| Blood test | marked | The lab report is the result; the typed values are a copy |
| Clinic visit report | marked (only once the visit has happened) | A booked visit has no report yet |
| Procedure | optional | Many are done on site with no paper |
| Maintenance job | optional | The photo helps, it does not prove money |
| Adoption update (both forms) | optional | News in words is still news |
| Community animal report | optional | A stranger reporting an injured animal must never be refused for a missing photo |
| Resident profile photo | marked | Intake cannot wait; a public adopt page without one is weak |
| Appeal, event, project, merch, shop link, friend, QR | optional | Publishing choices; the preview already shows the gap |
| Donation receipt | keep as is | Already marked |
| Records that are the file | keep required | There is nothing to save without it |

If you agree with the table, one word ("agreed") settles it. Under it **no new record type becomes "required"**, so
`#nodoc` t3 would have no form to switch off, and a shelter without storage can still record everything it can today
except the items that are the file.

**Also for the decision:** the maintenance job page requires a photo one way and not the other. "Marked" for bills would
make both ways the same.
