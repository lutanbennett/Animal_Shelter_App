# Files page: which kinds are not listed, and the dates in the category column (#d2cua, #catdt)

## Per kind

The test: would someone looking for this file go to Files, or to the record or library it belongs to?

| Kind | On Files? | Reason |
|---|---|---|
| "Pointer pictures" (the `0494` header: pointer columns such as profile photo, logos, labels, covers) | No | They are settings on a record, not files hanging off it. A profile photo is normally an attachment, which is listed anyway. |
| Website, shop and merchandise pictures | No | Chosen and changed on their own pages. |
| Memes, reels | No | Each has its own library page. |
| Donation receipts (`donation_receipts`) | No | A receipt is found by its donor and number, on Donations. |
| Supplier receipts and bills (`stock_receipt`, bills) | **Already listed** | They are `attachments`, in the Bills folder. "Receipts" in the item meant only donation receipts. |
| Foundation papers | No | A filed store of its own with its own card. |
| Pending and unsorted uploads | No | Not yet attached to anything; listed once they are. |

No source is added to `file_index`, so no view change follows from `#d2cua`.

## The notice

A closed one-line panel ("Looking for something that is not here?") on every view, open by itself when the listing is empty. A
permanent list is clutter; a notice only on empty folders is missed by someone whose folder has other files but not theirs. It is fixed
text: nothing is read or counted, so it can leak nothing. It names pages and does not link them, so it offers no control a login's cards
would refuse. The cost: it names pages a login may not be able to open.

## `#catdt`: the date is real, and deliberate

A resident attachment's `sub_folder` is the folder it sits in under the animal: a photo category, or, for an adoption update, the day
the news arrived (`YYYYMMDD`). Written by `api/residents/[id]/photos`, `api/residents/[id]/videos`, `website-updates/actions.ts` and the
adopter's own upload (`lib/adopter/media.ts`). `record_attachment` requires it to match the update (`0365`) and the resident archive
uses it as a path. Dev on 2026-12-08: 21 resident attachments, 9 with a date, **all 9** tagged `adoption_update_id`, none dated without
one. Not litter, not an old convention, not a faulty write. Production was not read.

So the write end stays, the filter is not widened, and the page shows "Adoption update" in place of the digits.

**Not built, for a schema stream if "Adoption update" should be filterable:** in `file_index`'s `attachments` branch replace
`case when a.owner_type::text = 'resident' then a.sub_folder end as category` with
`case when a.owner_type::text = 'resident' then case when a.adoption_update_id is not null then 'Adoption update' else a.sub_folder end end as category`
(drop and recreate both views as `0494` does), then add `Adoption update` to `CATEGORIES` in `src/lib/files/flat-filter.ts` and to the
select on the page. The medical test in that branch reads `sub_folder` itself, so it is unaffected.

## Speed (not settled)

The per-row `has_permission()` cost is still unmeasured at real size. Dev holds a few dozen files, so any timing there says nothing about
production. No claim is made that it scales.
