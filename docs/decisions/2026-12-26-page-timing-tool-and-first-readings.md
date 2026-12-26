# 2026-12-26 — A tool that times every page for one-card logins, and what the first readings say

`#bslow` t2. Read only: this PR changes no page. It adds the instrument, records the readings from the test site
and from dev, and files each measured cause as a task under `#bslow`. Production is not measured yet (see the end).

## What was built

`scripts/time-pages.mjs`. For each card it asks `scripts/check-menu-coverage.mjs --card=<key>` which pages a login
holding exactly that card may open (the page list is not rebuilt), signs in through `scripts/dev-signin.mjs --cards
<key>` and loads each page in headless Chrome with the browser cache off. A page with `[id]` in its address is given a
real id from the links on pages already visited. It records, per load: first byte, server done (the whole page has
arrived), usable (loaded and the network quiet), the size of the page and of everything sent, DOM nodes, table rows,
pictures, and the three slowest things the page fetched. It prints the pages worst first, then the filters.

**Filters are timed too** (Lutan, 2026-12-26, mid-stream: *"please also ensure we test things like filtering on the
pages as well as just the response time to load the page"*). The first time a page is seen, every search box,
drop-down and filter link that works through the address bar is loaded as its own address (`--filters`, 6 per page by
default). A filter that works only inside the browser without changing the address is not seen.

**It only reads.** It asks for addresses and nothing else; any request other than GET that a page tries to send to the
site is blocked and counted. On the test site the only things blocked were Cloudflare's own bot-check beacons (1,088
of them in the first pass), never the app.

**Database rows read are not measured.** Nothing reports them to a browser, and adding that would change the app. Where
a cause below is a query, it was timed in the dev database directly instead.

Choices worth knowing:

- `--cards-per-page N` stops loading a page once N one-card logins have timed it. Without it `/management` is loaded
  57 times. The full walk is 83 cards and about 480 card-and-page pairs.
- Machine load is sampled per card. A local run refuses to start while a build is running and leaves out samples
  taken during one. Against a remote site the samples are kept and the header says so, because the server is another
  machine: first byte and server done stand, usable includes this PC's browser.
- `next dev` compiles a page on its first visit, so on localhost each page's first sample is dropped.
- `check-menu-coverage.mjs --card=<key>` prints the card's pages and then runs on into its full report and exits 1.
  The tool reads what was printed and ignores that exit code. The check was not changed here.

## How it was run

All on 2026-12-26, against `https://test.lannacare.org` (the test Pi, a production build, dev's database).

| pass | what | machine load on this PC |
|---|---|---|
| 1 | all 83 cards, 1 round, 3 cards per page: 93 pages and 84 filters timed | cpu 3-76% over 75 samples, no build seen |
| 2 | 13 cards that open the slowest pages, 3 rounds | cpu 15-59% over 15 samples, no build seen |
| 3 | 3 cards, 1 round, with pictures and slowest fetches recorded | no build seen |

Dev's database is not small for bills: 1,213 bills and 1,241 bill lines on the dev shelter (production: about 1,100
bills). It is small for everything else (16 visits, 279 residents, 9 contacts, no stock counts), so **every figure for a
page that is not about bills understates production.** The median page on test finished on the server in 1.4-1.7 s;
that is the floor every figure below sits on.

## The readings: the ten slowest pages on test, and what makes each slow

Server done / usable, in milliseconds, every sample shown. `!` = the network never went quiet within 15 s.

| # | page | samples | cause, and the file |
|---|---|---|---|
| 1 | `/bills/list` | TIMEOUT (60 s) three times; 3897/72462!, 12362/74590!, 3034/10497 | 100 bills a page with every line; each row is handed the list of the other 99 bills (`BillActions others=`), which is why the page is 600 KB to 1.9 MB and 4,300-5,200 nodes; one database call per bill for held files (`heldPagesByBill`); 19 pictures at 6-7 s each. `src/app/bills/list/page.tsx`. This is `#bslow` t1's page. |
| 2 | `/bills/new` | OFFLINE PAGE once; 2680, 2314, 20867, 18074, 2305 server | Loads the whole bill form's options on every view: every supplier, every vet visit (`allRows` over `bill_visit_picker`), every animal. `src/lib/bills/form-options.ts`. The 18-20 s loads came straight after a bills list that had timed out, so part of this is the knock-on below. |
| 3 | `/review` | 9513, 11486, 9099, 9014 server | One database call, `waiting_counts()`. Timed in the dev database directly: 10.0 s. It counts the awaiting-a-document list three times (once plain, twice in the two "overlap" counts, one of them once per bill). `private.waiting_counts_for` in `supabase/migrations/0591_label_translations_by_shelter.sql`. |
| 4 | `/bills` (the inbox) | 4327!, 4382!, 6089!, 4466!, 3994!, 3787 server; usable 19-35 s | The waiting list is read with no limit and one database call is made per waiting card (`record_files_waiting`). It then pulls 9-15 pictures at full size: 9 pictures took 124 s of fetch time between them, the slowest 17 s. `src/app/bills/page.tsx`, `src/lib/google/drive-client.ts` (`driveImageUrl` with no width). |
| 5 | `/management/tax-pack` | 4729, 4443 (x3 median) server | Draws the whole pack: 1,254 KB of page, 10,056 nodes. `src/app/management/tax-pack/page.tsx`, `src/lib/bills/tax-pack.ts`. |
| 6 | `/management/translations` | 5476 (x3), 3037 (x3) server | Draws every row: 1.8-2.4 MB of page, 9,000-12,700 nodes. `src/app/management/translations/page.tsx`. |
| 7 | `/awaiting-documents` | 1.2-1.8 s when it is quick, 4504-8642 when it is not (5 of 19 loads); its filters 4.7-5.3 s | The page shows 25 rows but its query makes the database work out the whole list to count and sort it. Timed directly: 3.08 s, of which 3.02 s is one step, `record_file_is_held()` called once per bill line (1,241 lines). View `records_awaiting_document`, last defined in `supabase/migrations/0605_save_bill_shelter_tax_rate.sql`. |
| 8 | `/management/expenses` | 3008 (x3), 2175 (x6) server | A whole year of lines read with no limit and drawn: 1,637 KB, 12,152 nodes. `src/app/management/expenses/page.tsx`. |
| 9 | `/photos/approve` | server 1.5-1.8 s, usable 12-17 s! | 17 pictures at full size, 7-10 s each. `src/app/photos/approve/`. |
| 10 | `/bills/vet-costs` | server 1.2-1.7 s, usable 16-17 s! every time | The page's "Download CSV" link is fetched in the background on every view, twice, and both were still running 25 s later: the export runs without anyone pressing it. `src/app/bills/vet-costs/page.tsx` line 40 (`<Link href={csv}>`). |

## Two causes that are not one page's

**Every page view asks the server for 15 to 23 other pages in the background.** Watched on three pages (test, bills
card): `/operations` made 47 requests of which 15 were fetches of other pages' data; `/bills/vet-costs` 17 of 52;
`/bills` 23 of 65. These are the links on the page (the menu, the header, the page's own links) being fetched ahead of
a click. Most cost the Pi 0.5-2 s each. From the Bills inbox they include `/bills/list` (9.1 s), `/bills/utilities`
(8.7 s) and `/bills/new` (7.4 s), on every view of the inbox. No link in the app turns this off.

**A slow page makes the next page slow, or offline.** `/bills/import` answered in 1.3-6.5 s on its own and showed the
"app is offline" page three times out of three when it was loaded straight after the Bills inbox; `/bills/new` went to
18-20 s and once offline straight after a bills list that timed out. The Pi was still busy with the earlier page's
pictures and background fetches. This matches what Lutan saw: the offline page on an action that is not itself slow.

## Filters

84 filters were timed in pass 1 and 30 again, three times each, in pass 2. A filter is slow where its page is slow and
not otherwise: `/awaiting-documents ?type=` 5.3 s and `?page=` 4.7 s; `/bills/list ?queue=` 3.1-3.7 s, `?why=` 3.0-5.4 s,
`?supplier=` 2.6-3.4 s, `?q=`, `?animal=`, `?words=` 2.1-2.8 s. **The words search did not time out on test** (2,142 and
2,452 ms server), so the timeout Lutan hit on production is not reproduced by the search alone; the list around it is
the slow part here. Every other filter finished on the server in under 3 s.

## Seen once and not confirmed, so not filed

`/management/cashflow` 15.5 s, `/stocktake` 7.9 s, `/contacts` 5.6 s and 6.2 s on their first visit in pass 1; all three
were 1.2-2.0 s on each of three visits in pass 2. A first visit to a page on the Pi is slower than later ones. Dev holds
no stock counts and nine contacts, so these two pages say nothing about production either way: `/stocktake` reads every
stock count ever made to find each item's latest (`src/app/stocktake/page.tsx`), and `/contacts` reads every contact
with no limit (`src/app/contacts/page.tsx`). Both are worth a look on production's figures, not on these.

`/manual` (1,151 KB) and `/releases` (787 KB) are large pages that answered in 1.5 s.

## Dev (`next dev`, this PC)

One pass, all 83 cards, 2 rounds, 1 card per page, 2 filters per page; the first visit of each page dropped (it is the
compile), so each figure is ONE sample. Machine load: cpu 3-54% over 54 samples, no build seen. 94 pages and 37 filters
timed; the median page finished on the server in 2.1 s. **These are `next dev` figures on the same database as test: the
server is unminified and this PC is not the Pi, so they are directional only.**

| page | server done ms | usable ms | page size | nodes |
|---|---|---|---|---|
| `/management/expenses` | 14083 | 17441 | 1,935 KB | 13,409 |
| `/bills` | 13348 | 24770 | 249 KB | 587 |
| `/management/tax-pack` | 11708 | 12438 | 1,433 KB | 10,048 |
| `/medical/photos` | 10429 | 13863 | 690 KB | 2,909 |
| `/review` | 10220 | 10669 | 79 KB | 340 |
| `/operations/feeding-list` | 7121 | 10074 | 143 KB | 163 |
| `/bills/list` | 5023 | 24905 | 635 KB | 4,311 |
| `/management/translations` | 4124 | 5264 | 2,290 KB | 12,061 |

The same pages lead on dev as on test (Expenses, Bills, Tax pack, Review, bills list, Translations), which is the use of
the dev pass: the ranking is not an accident of the Pi. `/medical/photos` and `/operations/feeding-list` were slow here
on their single sample and were 1.3-1.4 s on test, so they are not filed. Slowest filter: `/management/expenses
?year=&by=` 10.0 s, its page's own cost.

## Production: not measured, and what it needs

There is no way to hold a one-card login on production without creating one, and `dev-signin.mjs` refuses any project
but dev by design. The planner ruled (2026-12-26) that no throwaway logins are made on production. The tool has a second
mode that creates nothing anywhere: `--cookies <file>` takes one existing session and times every page any card opens
with it. The file is a JSON array of `{ "name": ..., "value": ... }` for that session's cookies; it is a live session
and must never be committed or pasted. Which session to use is Lutan's choice and the planner is putting it to him.
The command, on a quiet PC:

    node scripts/time-pages.mjs --base https://lannacareforanimals.org --cookies <file.json> --rounds 2 --out <file>

With an Admin session every page opens, so that run answers "which pages are slow on production's data" but not "for
which card". Nothing in the test readings showed a page's time depending on
which card opened it (it moved with the data and with what the Pi was already doing), so little is lost.
