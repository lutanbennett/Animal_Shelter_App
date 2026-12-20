# What is waiting: each line leads to exactly what it counted (#rvhub t3, t5, t6)

Builds on `2026-12-20-review-hub-shape.md`. No migration.

## What was built

- **`/uploads/waiting`** (new): documents uploaded and stored but not yet filed (`document_uploads` with no `recorded_at` and no `discarded_at`, the same filter the hub's count uses). Each row says what it is, when, by whom, and which resident. The two ways to finish already existed and are reused: `POST /api/uploads/[id]/attach` (bills: date; photos: folder and date; clinic report: the visit; blood work opens `/blood-tests/new?...&upload=`) and `discardDocumentUpload`. No second way to file.
- **Who sees which upload.** `document_uploads` has no card of its own: its read policy (0551) asks the type's own activity, so a login sees only the types its cards read. The hub counts the whole shelter. The route entry opens for any of `bills.record`, `bills.all`, `stock.delivery`, `medical.blood_tests`, `medical.visits` (read), `photos.resident_add`, `photos.shelter_add`; the hub's padlock reads that same entry (`routeRule` on the part). Where the list shows fewer than the hub counted, the page says "You can see N of the M documents waiting" and shows nothing of the rest. No database change was needed. Each button asks what its own action asks: `mayChange()` mirrors the update policy, `offeredTypes()`/`mayFileBill()` mirror the attach route.
- **Receipts not on Drive**: `/management/donations?show=notondrive` lists every live receipt with no Drive file, all dates (exactly what the hub counts), with `retryDriveFiling` on each (asks `donation.receipt`, as does the page). The donor name was already on that page for the same card.
- **Bills without a supplier** links to `/bills/list?queue=1` (the filter already existed). **Payment slips** link to `/bills#slips` (the slips section got an `id`).
- **Approval tabs have an address**: `?tab=residents|who|events|projects|website`. The page passes the requested tab; an unknown tab or one this login may not use falls back to the first busy tab, with no error. Choosing a tab uses `history.replaceState`, so refresh keeps it and Back leaves the page rather than stepping through tabs.

## Measured on dev (headless Chrome, by card)

Hub card alone: numbers and padlocks, and `/uploads/waiting` and `?show=notondrive` by address went to no-access. Hub + `record_bill`: uploads link opens, list shows only the bill uploads (the one kind that card reads) with the plain-words notice. Hub + `donations_receipts`: receipts 1 on the hub, 1 row on arrival. Hub + `approve_photos`: each photo line opened its own tab; `?tab=website` (not usable) fell back to Residents; refresh kept the tab. Hub + `bills`: no-supplier 29 on the hub, 29 rows on arrival.

## Found, not fixed

- The uploader's name shows as a dash for a login that may not read `app_users`; the list says who only where it can.
- Stock, utility and maintenance bill uploads can be discarded here but the sheet no longer offers them, so only bill types filed through `mayFileBill` get a File it button.
- `files.held` and `#rvhub` t4 are not this stream's (photos-no-resident; the hub's database function).
