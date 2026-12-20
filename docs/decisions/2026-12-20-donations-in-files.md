# Donation receipts on the Files page (#dnfil)

Lutan, 2026-12-19, asked to reach donations from Files. This supersedes the "Donation receipts: No" line of `2026-12-08-files-page-kinds.md` in place: its other rows and reasons stand.

## t1: records holding a Drive file id of their own

The test is the one from 2026-12-08: would someone looking for this file go to Files, or to the record or library it belongs to? Read from the migrations, not from `drive-map.mjs` (which is not a list of tables).

| Table | On Files? | Reason |
|---|---|---|
| `project_photos`, `maintenance_photos`, `community_outing_photos` | Already (0494/0568) | Photos hanging off a record. |
| `donation_receipts` | **Yes, now (0584)** | Lutan's ask; a filed document under Finances > Donations > year. |
| `foundation_documents` | No | Same Finances area in Drive, but a filed store with its own card and its own page. The donation rule (a register entry read by an existing card, listed by number) does not plainly cover it; adding it would need a decision about its card and names. Left off, named in the panel. |
| `blood_tests` (own file id) | No here | Reached through its resident's folder via `attachments`; the column is a legacy pointer. |
| `pending_photos`, `document_uploads`, `medical_inbox`, `lab_report_reads`, `adoption_update_submission_files` | No | Not yet attached to a record; listed once they are. |
| `memes`, `reels` | No | Own libraries. |
| `site_content`, `site_content_photos`, `platform_content`, `shop_links`, `merch_products`, `donation_channels`, `shelter_friends` | No | Website and shop pictures, chosen on their own pages. |
| `medication`, `diet_types`, residents' profile-photo and deceased-summary columns | No | Settings or pointers on a record, not files hanging off it. |

Not checked against the live column catalogue table by table; the list is from migrations.

## t2: the shape

`file_index` is widened to read `donation_receipts` (as 0568 did for three photo tables). Nothing is copied, no attachments rows are made, and the receipt's own select policy (`donation.receipt`, or `reports.finance` read) plus shelter rules keep deciding every row; Files still needs `files.browse`. Giving receipts attachments rows would duplicate a register that is never rewritten and would need keeping in step.

## What a row shows

Only receipts already filed to Drive (`drive_file_id` not null). Name: the receipt number plus `.pdf`; never the donor. Date: the day issued; year from it. Void receipts use `owner_type = donation_receipt_void` so the page labels them in either language. Area `donations`, parent `finances`.

## Proof and limits

`node scripts/prove-donations-in-files.mjs` (rolled back): files.browse alone sees none; the receipts card alone cannot read the index; both see filed receipts and a void one, never an unfiled one; another shelter's header sees none. Dev holds 3 filed receipts, so timing (about 100 ms as run in the harness, role switching included) says nothing about production-sized data; the new branch is one indexed-by-nothing scan of a small register table.

## The panel

Now says only receipts not yet filed to Drive are elsewhere (Management > Donations). Foundation papers remain named as not listed.

Found, not fixed: the "Taken" wording on a receipt's date reads oddly (it is the issue date).
