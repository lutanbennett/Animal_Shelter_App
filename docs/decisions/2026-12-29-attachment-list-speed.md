# 2026-12-29: the list of attached files asks each permission once, and the playing cards pick animals first (0664, 0665)

**Reported** (Lutan, 2026-12-29): the Playing cards page shows "This page couldn't load" on production.

**Cause, measured on production the same evening, read only, as a signed-in Admin.** The page lists every animal photo
(`attachments` where `owner_type = 'resident'`). Postgres runs a table's row policies before any test that is not leakproof, and the
comparison on `owner_type` (an enum) is not, so the policy ran on all 1,924 rows to give back 136. The policy asked
`bill_owner_can(owner_type, false)` once a row, and 1,491 rows are bill files, most loaded since 25 December. 0652 (the visiting vet's
card, released that day) added a second call a row. The read took 13.2 s, 12.8 s and 13.0 s; the limit for a signed-in login is 8 s.
The page throws when the read fails. The error behind the number on his screen was not looked up in the log.

**Built, both parts at his yes:**

1. `playing_card_photos()`: his own shape, "exclude everything else first then just look at the animals". The two permissions the page and
   the rows need are asked once; then animal files, the animals the page lists, approved for the website, not medical. Security definer,
   because only then may the `owner_type` index be used. Its query, timed on production by itself: 9 to 42 ms, 33 photos.
2. The two read policies ask each permission once a query. A sub-select naming no column of the row is worked out once; naming one, as
   `bill_owner_can(owner_type, ...)` did, makes it run for each row. Bills opened through a clinic visit come from a list
   (`openable_visit_bill_ids()`) instead of one call a bill, and the vet rule is skipped for a login with no patients.

**0665 corrects 0664 before either left dev.** 0664 took "living at the shelter" as status Resident only; the page has always listed every animal that
is not Adopted or Deceased (Unassigned, Hospitalised, Fostered, Outreach). Driving the page before and after showed one animal's photo missing. The
function now asks `public_resident_cards`, the page's own list.

**One difference, on purpose:** a photo filed as both Shelter and Medical is now left off the sheet for everyone. Before, a login that could not
read medical photos was not told of the medical copy, so it was offered.

**Who can see what is unchanged.** On dev, in one transaction rolled back: 52 logins (each permission the policies name, at each level it has,
with and without a doctor's patients, Admin, and none), over 257 files of every kind, old rules then new: 52 identical lists.

**Speed on dev** with 1,500 bill files added (rolled back): the photo list as Admin 3.7 s to 0.10 s; every file, as a login holding only
clinic visits, 5.3 s to 0.06 s; the new function 0.02 to 0.04 s. **Not yet read on production.**

**Not done:** the write policies (insert, update, delete) still ask per row; they touch one row at a time. Giving bills a table of their own was
considered and not chosen: every screen that adds or shows a file would change, and the animal list would still slow down as it grows.
