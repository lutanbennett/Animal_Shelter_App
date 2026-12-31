# The rest of the pages: what was loaded and not shown (#pgown t1), 2026-12-31

Three read-only sweeps went through the pages not already examined. Small, plain cases are fixed. Sizes below come from reading the code; no page was timed (the PC was at 91% and 18% load while measuring, with other streams running, so a timing would not be a reading).

## Fixed

| Page | What was loaded and not shown | Change |
|---|---|---|
| Resident blood tests, procedures | one `record_files_waiting` call per record, although held files only exist while storage is not working | asked only then (`heldPagesByBill`, as clinic visits does) |
| Resident photos, clinic visits, blood tests | all the resident's note tag links | not asked |
| `/bills` | held-file counts for the folded rejected cards, which never draw them | waiting cards only |
| `/my` | every job ever assigned, with attachments | open jobs, no attachments |
| `/enclosures/[id]`, map panel | maintenance attachments | not read (finished jobs stay: "view all (N)" counts them) |
| `/memes/make?resident=` | every resident, to print one name | one resident |
| `/website-updates` | every adopted animal when nothing is waiting | only when there is a card |
| Medicines, blood test types, procedure types, origins settings | every prescription, test, procedure or resident row, to count them | the database counts (also not cut off at 1000 rows) |
| `/stock-buying` | forecasts for every window; only the stock-rate one is used | that one |
| `/bills/import` | every waiting photo's name, to show how many | a count |
| `/bills/vet-costs` | every visit's clinic and date, used only by the CSV | not on the page |
| `/deliveries` | every stock count ever, for a tag on 50 lines | counts of the listed items |

## Found, not fixed

Larger (a new query or view, or load on open):

- `app/NavPane.tsx` recurring-job badge (`lib/my-tasks/recurring.ts`): up to two years of cover and occurrence rows for one number, on every menu page, and repeated on `/home` and `/my` (`lib/my-tasks/urgent.ts`).
- `app/home/AdminHome.tsx`: assistant context (`lib/assistant/data.ts`) and about 24 setup-fact queries plus a Drive check (`lib/onboarding/facts.ts`) on every Admin home visit.
- `/management/recurring-jobs` (400 days of dates, 3 shown per job), `/maintenance` (all finished jobs and attachments), `/stocktake` and `/deliveries/new` (all count history), `/bills/[id]` (all form options for closed forms), `/bills/settings` (other tabs' data), `/suppliers/[id]` (all suppliers' expense report), `/medicines-food/*/[id]` (all items loaded to show one; all prescriptions), `/management/dashboard` (all placement history), `/management/clinics` and `/clinics` (every visit, to count), `/clinics/[id]` (all visit history), `/management/contacts` (all placements ever), `/management/translations` (approved text), `/management/prescription-exceptions` (all bill lines), `/vet/[id]` (all patients), `/residents/[id]/edit` (all photos for one thumbnail), `/adopt/[id]` (every resident of the species to show 4), `/admin/status` (stale photos and storage rows), `/maintenance/[id]` and `/projects/[id]` (lists for closed dialogs).

Small but left (little gain or needs care): duplicate uncached reads on public pages (`lib/site/content.ts`, `lib/shop/shop-links.ts`, `lib/merch/shop.ts`, metadata plus page on `/r`, `/e`, `/our-work`, `/friends`, `/campaigns`, `/events`); `/residents/[id]/edit` second `residents` read and enclosure options when the picker is not drawn; adoption-update pages reading the row twice; `/shop/merch/order/[id]` donation channels; `/adopt/journey/[id]` Drive video detection; `/upcoming-visits` hidden finished visits.

#slwpg (All bills, Awaiting a document, Translations) was not changed. The sweep only suggests Translations reads all approved text; whether that is its slowness is not established.

## Fetching other pages ahead

Every in-app link goes through `src/components/Link.tsx` (`prefetch={false}`), lint refuses a bare `next/link`, and nothing calls `router.prefetch`. `next dev` never prefetches, so it cannot prove this; see the test plan for the production-build count.

Measured 2026-12-31 on a production build (`next build` + `next start`, dev data, signed in as a throwaway admin, machine load 8%), waiting 6 seconds on each of `/home`, `/bills`, `/operations`, `/my`, `/adopt`: 17 to 33 internal links drawn on each, 0 prefetch requests and 0 `_rsc` requests.

Still to confirm on the live site (needs a signed-in login there): in the browser's Network tab, filter on `_rsc`, open Home, Bills and Operations, wait five seconds without pressing anything. No request for another page should appear.
