# The review hub's shape: one counts-only function, twelve tiles, one card of its own

**2026-12-20. Backlog `#rvhub` t1 (design only: no migration file, nothing under `src/`).** The repository is public: no real
supplier, person or amount appears here. Every figure is the dev database, shelter `lanna`, read 2026-12-20, and says so.
The next stream builds from this file and should have nothing left to discover. **Nothing here needs Lutan** (see "For the planner").

## Step zero: not already built
`git grep -il "review hub" -- src` finds only a code comment in `src/components/AwaitingFilters.tsx`, no decision file is named
review-hub or waiting-hub, no `/review` page and no `waiting_counts` function exist. The gap is there. Carrying on.

## 1. The queues, one row each (read from the code, the live definitions and dev)
"Waiting" is the rule the queue's own screen applies. "Acts under" is read from that screen's own action file or RPC body, never from a label.
Admin passes every activity through `can()` (unchanged). Counts are the unseeded dev reading; **twelve tiles, eighteen counted keys**
(the item said ten queues: eleven with translations; the real number is twelve, because photos approval is four lists on one page and
the hub gives bills slips and translations' three states their own parts).

| Key (tile) | Table and exactly what `waiting` means | Acts under | A row leaves when | Screen today | Dev |
|---|---|---|---|---|---|
| `photos.residents` (Photos) | `attachments`: `owner_type='resident'`, `approved_at is null`, `private_only_at is null` | `photos.approve` (every action in `photos/approve/actions.ts`) | approved, removed or set private | `/photos/approve` tab 1 | 15 |
| `photos.who` (Photos) | `pending_photos`: every row (a photo with no resident yet) | `photos.approve` | assigned to a resident or place | tab 2 | 0 |
| `photos.events` (Photos) | `attachments`, `owner_type='event'`, same two nulls | `photos.approve` | approved or removed | tab 3 | 2 |
| `photos.projects` (Photos) | `attachments`, `owner_type='project'`, same two nulls | `photos.approve` | approved or removed | tab 4 | 1 |
| `website.drafts` (Website changes) | `website_drafts`: every row | `website.approve` (the tab asks it) | decided | tab 5 of the same page | 0 |
| `text.review` (Public text) | rows with `text_approval is null` that are public: residents (`is_public_visible`), adoption updates (`share_publicly`), appeals (`published`, not draft), events (`published`), projects (`is_public`), desexing drives (`open`/`cancelled`); the six branches of `text_review_queue()` | `text.approve` | answered | `/text/approve` | 0 |
| `medical.triage` (Medical documents) | `medical_inbox`: `filed_at is null` and `set_aside_at is null` (the refusals list on the same page is not counted) | `medical.triage` | filed or set aside | `/medical/triage` | 10 |
| `bills.review` (Bills) | `bills_inbox`: `bill_id is null`, `rejected_at is null`, **not** `is_slip`. Includes the "held: sender not recognised" group, which is only a section of the same list | `bills.all` finalises or rejects (`can_use_bills_inbox` opens it for `bills.record` as well, who see only their own cards) | finalised into a bill or rejected | `/bills` | 43 |
| `bills.slips` (Bills) | same table, same two nulls, `is_slip` | `bills.all` (`make_bill_from_slip` asks it) | made into a bill or rejected | its own section on `/bills` (PRs #2565, #2573: **a part of the bills queue, not a queue of its own**) | 1 |
| `bills.no_supplier` (Bills without a supplier) | `bills`: `supplier_id is null`, `no_name_on_receipt = false`, `voided_at is null` | `bills.correct` and `bills.all` | a supplier is set, the bill is marked no-name, or voided | **a filter** on `/bills/list` (the page's `queueOnly`) | 24 |
| `files.held` (Files held for Drive) | `held_files`: `filed_at is null` | **no person acts on a row**: the drain timer files it once Drive is back (0572, 0578). The one human act is reconnecting Drive, an Admin screen | the drain files it | **none**. A banner for an Admin (`held_files_summary()` answers `is_admin()` only), a daily Admin email, and a per-record number | 0 |
| `uploads.staged` (Uploads not yet filed) | `document_uploads`: `recorded_at is null`, `discarded_at is null` | attaching asks `medical.blood_tests` or `medical.visits` at edit (`/api/uploads/[id]/attach`) | attached to a record or discarded | **none**: no list; a person meets it only on the record form | 1 |
| `receipts.not_on_drive` (Receipts not on Drive) | `donation_receipts`: `voided_at is null`, `drive_file_id is null` | `donation.receipt` (`retryDriveFiling`) | the file reaches Drive | **a note** on the donation's page, not a list | 0 |
| `adoption.news` (News from the website) | `adoption_update_submissions`: `state in ('new','quarantined')` | `resident.adoption_news` to open, edit to settle | attached to an animal or dismissed | `/website-updates` | 7 |
| `documents.awaiting` (Awaiting a document) | view `records_awaiting_document` (six record types, 0577), **already excluding any record whose file is held** | `anyOf`: `bills.all`, `medical.blood_tests` read, `medical.visits` read, `resident.record` read; adding the file asks the type's own activity (`addLinkFor`) | a file is attached, or the record is marked not needed | `/awaiting-documents` (PR #2566, its own menu entry) | 57 (34 typed bills, 2 maintenance bills, 7 blood tests, 1 visit, 13 profile photos) |
| `translations.missing` | `translations` prose rows of the shelter in status `pending` or `draft` (**the screen counts a prose `draft` as missing**), plus label rows with no live Thai and no proposal that are not "shown as typed" | `translations.manage` (save), `translations.propose` (propose only) | live Thai is saved or a proposal is approved | `/management/translations?show=missing` (opens on `translations.view`) | 670 (28 prose + 642 labels) |
| `translations.proposed` | label rows carrying a proposal (`label_drafts` has a Thai text), whether or not live Thai exists | `translations.manage` (approve or reject) | approved or rejected | `?show=proposed` | 0 |
| `translations.stale` | prose `stale` plus label rows whose live Thai was written against an older English | `translations.manage` | re-saved or re-approved | `?show=stale` | 1 |

**Not queues of their own, said plainly.** *Videos* (`video_uploads`, 0229): `state` is `started`, `complete` or `abandoned`; a started row is an
upload in flight, not work waiting for a person, so the hub does not count it. *Adoption-update text and media* are already inside
`text.review` (`adoption_updates.text_approval`) and `photos.residents` (a media file carries `adoption_update_id`), so `adoption.news`
counts only the anonymous submissions that have not become an update yet; a submission leaves that set when it is attached, so no row is in both.
*Payment slips* are a part of the Bills queue (above). *The missing-documents list* is a queue of its own and the one the item's "eleventh" meant.

**Which of the four screenless queues have been given a screen since the item was written:** none of the original three
(held files, no-supplier bills, receipts not on Drive) has one. What shipped is: the missing-documents list got a menu entry (#2566),
and payment slips got a section on Bills (#2565, #2573). `uploads.staged` is a fourth screenless queue this read found.

## 2. Counting each queue on dev, beside its own screen
`supabase/harness/rvhub_waiting_counts_harness.sql` (rolled back, dev only) reads each screen's own query **as a login holding the cards**
(real `request.jwt.claims` and `x-shelter-id`, `set local role authenticated`) and the function's rule in the same transaction.
`A` rows below are that run; "seeded" rows are a held file, a waiting photo, a public text row and a proposed label inserted inside
the rolled-back transaction, because dev holds zero of those and a rule that only ever counts zero proves nothing.

| Key | Its own screen's query, as a card-holding login | The hub's rule | Seeded run |
|---|---|---|---|
| `photos.residents` | 15 | 15 | 15 |
| `photos.who` | 0 | 0 | 1 / 1 |
| `photos.events` / `photos.projects` | 2 / 1 | 2 / 1 | same |
| `website.drafts` | 0 | 0 | same |
| `text.review` (`text_review_queue()`) | 0 | 0 | 1 / 1 |
| `medical.triage` | 10 | 10 | same |
| `bills.review` + `bills.slips` (`countBillsWaiting`'s own query) | 44 | 43 + 1 = 44 | same |
| `bills.no_supplier` | 24 | 24 | same |
| `files.held` | the only screen-side read is `held_files_summary()`, which answered null for a non-Admin: **no login can read it** | 0 | 2 / (seeded 2) |
| `uploads.staged` | 1 | 1 | same |
| `receipts.not_on_drive` | 0 | 0 | same |
| `adoption.news` | 7 | 7 | same |
| `documents.awaiting` | 57 | 57 | same |
| `translations.*` prose (`translation_queue`, platform rows excluded) | missing 28, stale 1 | the same two inside the totals | same |
| `translations.*` labels (`label_translations()` filtered to this shelter's rows) | missing 645 | missing 642 | proposed 0 to 1 when one proposal is seeded, missing falls by one |

**Where they differ, and why.** Only one place: label `missing` is 645 on the screen's function and 642 by the hub's rule. All three rows are
`site_content` (`meta_title`, `share_description`, `visiting_hours`). `site_content` ids repeat across shelters and
`label_translations()` joins `label_sources` and `label_drafts` by id alone and runs as `postgres`, so it returns another shelter's
row for the same id (the leak `docs/decisions/2026-12-18-label-translations-leak-sized.md` measured). The hub's rule counts only
this shelter's rows. Once `#lblsh` t2 scopes the screen, the two agree; until then the hub's number is the correct one and the screen's is 3 high.
**This is a finding for `#lblsh`, not a defect in the rule.**

**Why `label_translations()` cannot be reused:** it returns nothing without `translations.view` (so a locked tile could not be counted),
and it is not scoped by shelter. The hub's function repeats its per-state rules inside a loop over `translatable_labels`, with the shelter filter
that decision specifies (`x.shelter_id is null or x.shelter_id = p_shelter`; `features` has no `shelter_id` and so counts whole, as the screen does).

## 3. No double counting
A tile's number always equals what its own screen lists, so a person who presses it sees the same figure. Overlaps are therefore **named, not hidden**:
the function returns them as two extra keys the hub ignores and a roll-up (`#dhlth`) subtracts.

| Overlap | On dev | Owner of the thing |
|---|---|---|
| a bill with no supplier **and** no file (`bills.no_supplier` ∩ `documents.awaiting`, bill types) | 18 | two different jobs on one bill; both tiles are right. A roll-up counts **tasks**, so `overlap.bill_no_supplier_and_no_file` is not subtracted from a task total, and **is** subtracted from a "records needing attention" total |
| a resident with no profile photo whose photo is **waiting for approval** (`documents.awaiting` ∩ `photos.residents`) | 4 | **`photos.residents` owns it**: approving the photo ends both. A roll-up subtracts `overlap.profile_photo_and_photo_waiting` from the documents side |
| a held file and a record missing its file | 0 by construction | the view `records_awaiting_document` excludes any record whose file is held (`record_file_is_held`), so `files.held` owns it |
| a held "sender not recognised" bill card and a held file | not the same thing | the bills "held" group is a section of `bills.review` (sender check); `held_files` is Drive's holding area; bills made from held files only appear once drained |
| a payment slip and a bill card | none | `bills.review` is `not is_slip`, `bills.slips` is `is_slip`: a partition (44 = 43 + 1) |
| an adoption submission and its later text or photos | none at the same time | a submission leaves `adoption.news` when attached; its words and media then belong to `text.review` and `photos.residents` |
| a translation stale **and** carrying a proposal | 0 on dev | a label can be in both `translations.stale` and `translations.proposed` (the screen counts them the same way). The tile shows parts, never one total |

## 4. How the counts are read
**Recommendation: one counts-only function, `public.waiting_counts()`, over one internal function, `private.waiting_counts_for(p_shelter uuid)`.**
One call, one round trip, 20 rows. Measured on dev through PostgREST's role (`authenticated`, header set): **211 to 337 ms**, most of it the
loop over twenty-four label tables; the other queues are single index reads.

| Option | Verdict |
|---|---|
| **Ten-plus calls, each queue's own loader (`countBillsWaiting`, `expense_waiting_count()`, `record_files_waiting()`, the translations loaders)** | Rejected. Each runs as the caller under RLS, so a login without the card counts **zero**, which is exactly what a locked tile must not show (proved: a login holding no queue card read 0 / 0 / 0 from `bills_inbox`, `pending_photos` and `attachments`). It is also a slow home page. |
| **A view over the tables** | Rejected. A `security_invoker` view has the same RLS problem; a view owned by `postgres` could return the numbers, but a view has no argument, so it cannot be read per shelter, and `#dhlth` needs exactly that. |
| **A snapshot table, filled daily** | Rejected for the hub (a count that is a day old is not a to-do list). It is `#dhlth`'s trend store and nothing else, and it reads the same internal function. |
| **The counts-only function (chosen)** | Reads past RLS because it is owned by `postgres` (BYPASSRLS), counts only, filters every branch by shelter explicitly, and is serveable per login and per shelter. **This needs one migration. There is no way to avoid it:** any answer that stays inside RLS cannot count a queue the caller's cards do not read, and showing that count is the point of the hub. |

**What it returns:** `table (queue text, waiting integer)` and nothing else (proved: `pg_get_function_result` is `TABLE(queue text, waiting integer)`).
Keys: `photos.residents`, `photos.who`, `photos.events`, `photos.projects`, `website.drafts`, `text.review`, `medical.triage`, `bills.review`, `bills.slips`,
`bills.no_supplier`, `files.held`, `uploads.staged`, `receipts.not_on_drive`, `adoption.news`, `documents.awaiting`, `translations.missing`,
`translations.proposed`, `translations.stale`, and the two `overlap.*` keys. **A key that is absent from the answer is a failure to count, never zero** (item 9).

**Owner and grants.** Both functions are `security definer`, owned by `postgres` (what a migration run through the Management API creates). `private.waiting_counts_for` is
granted to nobody (`revoke all … from public, anon, authenticated`; proved `{postgres=X/postgres}`), so no login can name another shelter.
`public.waiting_counts()` is granted to `authenticated` and `service_role`, revoked from `public` and `anon` (proved: anon is refused `42501`).

**Scoped to the caller's shelter.** It passes `current_shelter_id()` (the header the app already sends) to the internal function, and every branch filters `shelter_id = p_shelter`.
Proved: the same login with another shelter's header got 0 rows.

**Who may call it: a login holding the hub card.** The body asks `has_permission('hub.waiting')`; Admin passes as everywhere. Proved: a login holding
`hub.waiting` alone got all 20 rows; a login holding `photos.approve` but not the hub card got 0; a login with no role got 0; holding both gave the same numbers as the hub card alone (**a queue card changes the lock, never the number**).

**For `#dhlth`.** `#dhlth` t2's `product_admin_shelters()` family (0411, 0412, 0417; `is_product_admin()`) calls `private.waiting_counts_for(shelter.id)` for each shelter. That function is the only
thing that must be granted: **`grant execute on function private.waiting_counts_for(uuid) to rls_definer`** (the owner of `product_admin_shelters`), plus `usage` on schema `private` if the database says it lacks it. It returns counts per key and shelter and **no row of any shelter's data**,
which is `0417`'s own rule ("booleans and two status words, no secret of any kind"). Because the internal function takes the shelter as an argument and reads no login, it needs nothing from the caller's session.
**`#dhlth` must not add the keys into one number**: it stores them as separate keys, and any total names its unit (tasks, or records, per section 3).

**The migration also carries the hub card** (`0529`'s shape; **not run here, the harness inserts only the activity**): a `permission_activities` row `hub.waiting` (`yesno`, area `operations`), `card_grants ('review_hub','hub.waiting',2)`,
`card_features` copied from another card as `0529` does, and a `role_cards` insert for every existing non-Admin role so the hub shows for everyone from the first day, as he asked (reversible per role in Who does what; Admin is never given cards).
Declarations the checks will ask for: `scripts/lib/tenancy-catalogue.mjs` `ALLOWED['function:public.waiting_counts']` (left on `postgres` on purpose: counts only, past RLS, gated on `hub.waiting`, this decision). `docs/hard-coded-security-registry.json` needs **no** entry: the body calls `has_permission()`. The builder runs `node scripts/check-tenancy-migrations.mjs --base origin/main` and `node scripts/check-hard-coded-security.mjs` and adds only what they name.

## 5. Showing a count past a card: the exception, in his words, with its limits
Lutan, 2026-12-19 (`docs/backlog.md` `#rvhub`): *"Yes all cards should show at all times on this hub, but access should be denied (can't press the tile to open the queue) if I don't hold access rights - we could put some sort of locked indicator on it. That way a diligent reviewer can see a queue increasing and can flag it as a concern even if they don't have access to the queue to do the updates themselves."*
What it is: **a tile carrying a lock is an indicator, not a control, so it was never an offer**; the 2026-10-27 buttons-follow-cards rule is about not offering an action that will then be refused. It is a named exception to that rule, not a drift, and it is **not** an exception to the card system: the hub is opened by a card (`hub.waiting`), and what the number shows is the only thing it widens.
**Two limits that must hold:** (1) **the number only, never the detail**: no name, preview, hover text, or anything about what is in a queue the login cannot open; the function cannot return anything else (its only columns are a key and an integer). (2) **The server and the database refuse exactly as they do now**: the lock is a courtesy; pressing through to a queue by its address is still refused (proved: a hub-card-only login read 0 rows from `bills_inbox`, `pending_photos` and `attachments`, and `text_review_queue()` raised `P0001`).
**What stops a later screen borrowing it:** (a) the only thing that returns a count past a card is this one function, whose column list is fixed and is asserted by the harness; (b) its gate is the hub card, which only the hub's page and tile ask; (c) the builder adds one test in the hub's own test file asserting that `waiting_counts` is imported in exactly one page, and that no other file calls `rpc("waiting_counts")`; (d) the decision file for any screen that wants the same exception has to cite this one and be his. **Do not edit `CLAUDE.md` in this PR**: `#rvhub` t2's building PR adds the sentence, worded as the item words it (t2 already says so).

## 6. Translations: three states on one tile
One tile, three **parts**, each its own count, link and lock. Parts are states, never a total (a label can be both stale and proposed).
`missing` (no Thai yet: a translator or the propose card acts), `proposed` (a proposal exists: whoever holds `translations.manage` approves), `stale` (the English changed under live Thai: `translations.manage`). Each part links to
`/management/translations?show=missing|proposed|stale`, which the screen already honours. Each part's lock asks **its own** activity (`translations.manage` for all three; a login holding only `translations.propose` sees `missing` open as far as the page, and the Propose control on the page is the one that asks `translations.propose`). Tile open = any part open. The general shape is therefore **a tile is a list of parts**; a queue with one state has one part. That same shape serves Photos (four parts) and Bills (two parts), so the model is not translation-specific.

## 7. Where the hub lives, and who can open it
**Address `/review`.** **A card of its own: `review_hub` ("What is waiting"), granting one yes/no activity `hub.waiting`.** Both of Lutan's rules hold: *a role gets no permissions until a card is assigned* (the page and the counts both ask `hub.waiting`, Admin excepted), and *everyone sees it* (the migration gives the card to every existing non-Admin role, and a new role gets it when its cards are built; he assigns cards by his own later pass, and a role without it sees no hub, which is a role with an incomplete card set and not a fault). It is **not** a page open to any signed-in login: the adopter website account is a sign-in with no role and no card (its recorded exception) and must see nothing; a membership-only gate would have shown it the numbers.
Route entry in `routes.ts`: `path "/review"`, `activity "hub.waiting"`, `icon ClipboardCheck`, `label t.review.title`, `device "any"`, `menu: true`, `section "operations"`, **no `noHomeTile`**. On the home it is a lead tile for any login holding `hub.waiting` (beside `/my`, `lead.push` in `tiles.ts`), placed first. v1 puts **no badge on the home tile** (the count call costs 211 to 337 ms and the home loads without it); a later change may add a badge of the unlocked parts' total once the call is cached per shelter **after** the `can(perms, "hub.waiting")` check (the numbers are the same for every holder, so a per-shelter cache is safe only behind that check).

## 8. The tile
Each tile: **name**, then its parts. A part is a line: label, the **number** (large), and either a link (open) or a padlock (locked).
- **Open part**: the whole line is a link to the queue's own screen (addresses in section 1); the number is the same figure the screen lists.
- **Locked part** (`can(perms, <the part's activity>, <level>)` is false): the number stays, a padlock replaces the arrow, nothing is pressable (`aria-disabled`, no `href`), and **nothing else appears**: no title attribute, no hover, no preview. Its accessible name says it is locked.
  The lock is read from the **same activity the queue's own action asks** (section 1, "Acts under"), by `can()`, never from a label and never from a role.
  `documents.awaiting` is open when `canOpenAwaiting(perms)` is true; `files.held` is open only for Admin (`perms.isAdmin`, the reconnect is an Admin screen); `bills.review` and `bills.slips` are open on `bills.all`; `uploads.staged` has no screen yet, so v1 shows its number with no link and no lock claim (a plain "not listed yet" line).
- **Zero**: the part stays drawn, muted, reading "Nothing waiting" with no padlock change. **A tile is never absent** (that is the decision: the missing tile was the fault the hub exists to fix).
- **Failure never reads as zero.** If the call errors, or any key is absent from the answer, that part shows "Couldn't count. Try again." with a danger colour and **"—"** where the number goes, and the page carries one retry link; **an absent key is a failure, not a zero**. (A unit test builds a `parts` list from rows with a missing key and a thrown error and asserts neither renders `0`.)
- A login that lacks `hub.waiting` never reaches the tile or the page (`requireRoute("/review")` refuses it, as every card-gated page does).

English and Thai. **Thai below is a first draft for a person to read before it ships; strings that already exist in the dictionaries are reused and are marked (existing).**
| Where | English | Thai |
|---|---|---|
| Page title | What is waiting | สิ่งที่รอดำเนินการ |
| Intro | Everything in the shelter that is waiting for a person. A padlock means your cards do not open that list, but you can still see how many are waiting. | ทุกอย่างในศูนย์พักพิงที่กำลังรอให้คนดำเนินการ รูปแม่กุญแจหมายถึงบัตรสิทธิ์ของคุณเปิดรายการนั้นไม่ได้ แต่ยังเห็นจำนวนที่รออยู่ |
| Photos tile / parts | Photos to approve (existing) · Resident photos · Who's in the photo · Event photos · Project photos (existing `photoApproval.tabs`) | รูปที่รออนุมัติ (existing) · รูปผู้พักอาศัย · ใครอยู่ในรูป · และรูปกิจกรรมกับรูปโครงการจาก `photoApproval.tabs` เดิม |
| Website changes | Website changes to approve | การเปลี่ยนแปลงเว็บไซต์ที่รออนุมัติ |
| Public text | Public text to approve (existing) | ข้อความสาธารณะที่รออนุมัติ (existing) |
| Medical documents | Medical emails (existing) | อีเมลการแพทย์ (existing) |
| Bills tile / parts | Bills to check · Payment slips waiting for a bill (existing `slipsHeading`) | บิลที่รอตรวจ · สลิปการชำระเงินที่รอบิล (existing) |
| Bills without a supplier | Bills with no supplier | บิลที่ยังไม่ระบุผู้ขาย |
| Files held | Files held until Google Drive is back | ไฟล์ที่พักไว้จนกว่า Google Drive จะกลับมาใช้ได้ |
| Uploads not yet filed | Uploaded documents not yet filed | เอกสารที่อัปโหลดแล้วแต่ยังไม่ได้บันทึกเข้าระเบียน |
| Receipts | Receipts not yet saved to Drive | ใบเสร็จที่ยังไม่ได้บันทึกลง Drive |
| News from the website | Updates from the website (existing) | ข่าวจากเว็บไซต์ (existing) |
| Awaiting a document | Awaiting a document (existing) | รอเอกสาร (existing) |
| Translations / parts | Translations (existing) · Missing · Proposed · Out of date | คำแปล (existing) · ยังไม่มี · มีข้อเสนอ · ล้าสมัย |
| Number | `{n} waiting` | `รอ {n}` |
| Zero | Nothing waiting | ไม่มีรายการที่รอ |
| Could not count | Couldn't count. Try again. | นับไม่ได้ ลองใหม่อีกครั้ง |
| Padlock (accessible name) | Locked: your cards do not open this list | ล็อกอยู่: บัตรสิทธิ์ของคุณเปิดรายการนี้ไม่ได้ |
| Not listed yet | No list for this yet | ยังไม่มีรายการให้เปิดดู |
Thai to be read by a person: **every row marked as new text above**, and in particular the word chosen for "cards" (`บัตรสิทธิ์`) against whatever Who-does-what already calls them.

## 9. Specification for the builder (the one stream that carries the migration)
**One migration, one stream** (CLAUDE.md: never two in a batch). Number: one past `origin/main`'s highest on the day. File name suggestion `…_review_hub_counts.sql`, header
`-- consumer: src/app/review/page.tsx, src/lib/review/queues.ts, src/lib/permissions/cards.ts, src/lib/permissions/catalogue.ts, src/lib/home/tiles.ts`.
Re-runnable (`create or replace`, `on conflict do nothing`). To undo, in a new file: drop both functions, delete the card rows and the activity.

### The SQL, as it was run once on dev inside `begin; … rollback;` (the two functions; the card rows are `0529`'s shape and were not run)
```sql
create or replace function private.waiting_counts_for(p_shelter uuid)
  returns table (queue text, waiting integer)
  language plpgsql stable security definer set search_path = public
as $fn$
declare
  l record; v_sql text; v_has_shelter boolean;
  v_missing integer := 0; v_proposed integer := 0; v_stale integer := 0; r record;
begin
  return query
  select 'photos.residents'::text, (select count(*)::int from attachments a where a.shelter_id = p_shelter and a.owner_type = 'resident' and a.approved_at is null and a.private_only_at is null)
  union all select 'photos.who', (select count(*)::int from pending_photos x where x.shelter_id = p_shelter)
  union all select 'photos.events', (select count(*)::int from attachments a where a.shelter_id = p_shelter and a.owner_type = 'event' and a.approved_at is null and a.private_only_at is null)
  union all select 'photos.projects', (select count(*)::int from attachments a where a.shelter_id = p_shelter and a.owner_type = 'project' and a.approved_at is null and a.private_only_at is null)
  union all select 'website.drafts', (select count(*)::int from website_drafts x where x.shelter_id = p_shelter)
  union all select 'text.review',
      (select count(*)::int from residents x where x.shelter_id = p_shelter and x.text_approval is null and x.is_public_visible)
    + (select count(*)::int from adoption_updates x where x.shelter_id = p_shelter and x.text_approval is null and x.share_publicly)
    + (select count(*)::int from appeals x where x.shelter_id = p_shelter and x.text_approval is null and x.published and x.status <> 'draft')
    + (select count(*)::int from fundraising_events x where x.shelter_id = p_shelter and x.text_approval is null and x.published)
    + (select count(*)::int from project_folders x where x.shelter_id = p_shelter and x.text_approval is null and x.is_public)
    + (select count(*)::int from desexing_drives x where x.shelter_id = p_shelter and x.text_approval is null and x.status in ('open', 'cancelled'))
  union all select 'medical.triage', (select count(*)::int from medical_inbox x where x.shelter_id = p_shelter and x.filed_at is null and x.set_aside_at is null)
  union all select 'bills.review', (select count(*)::int from bills_inbox x where x.shelter_id = p_shelter and x.bill_id is null and x.rejected_at is null and not x.is_slip)
  union all select 'bills.slips', (select count(*)::int from bills_inbox x where x.shelter_id = p_shelter and x.bill_id is null and x.rejected_at is null and x.is_slip)
  union all select 'bills.no_supplier', (select count(*)::int from bills x where x.shelter_id = p_shelter and x.supplier_id is null and x.no_name_on_receipt = false and x.voided_at is null)
  union all select 'files.held', (select count(*)::int from held_files x where x.shelter_id = p_shelter and x.filed_at is null)
  union all select 'uploads.staged', (select count(*)::int from document_uploads x where x.shelter_id = p_shelter and x.recorded_at is null and x.discarded_at is null)
  union all select 'receipts.not_on_drive', (select count(*)::int from donation_receipts x where x.shelter_id = p_shelter and x.voided_at is null and x.drive_file_id is null)
  union all select 'adoption.news', (select count(*)::int from adoption_update_submissions x where x.shelter_id = p_shelter and x.state in ('new', 'quarantined'))
  union all select 'documents.awaiting', (select count(*)::int from records_awaiting_document x where x.shelter_id = p_shelter)
  -- Named overlaps, so a roll-up never adds one piece of work twice. The hub ignores keys that start with overlap.
  union all select 'overlap.bill_no_supplier_and_no_file', (select count(*)::int from bills b where b.shelter_id = p_shelter and b.supplier_id is null and b.no_name_on_receipt = false and b.voided_at is null
       and exists (select 1 from records_awaiting_document a where a.shelter_id = p_shelter and a.record_id = b.id and a.record_type in ('bill_typed', 'bill_delivery', 'bill_maintenance')))
  union all select 'overlap.profile_photo_and_photo_waiting', (select count(*)::int from records_awaiting_document a where a.shelter_id = p_shelter and a.record_type = 'resident_photo'
       and exists (select 1 from attachments t where t.shelter_id = p_shelter and t.owner_type = 'resident' and t.owner_id = a.record_id and t.approved_at is null and t.private_only_at is null));

  -- Translations: the prose rows of this shelter (the product site's own words, platform_content, belong to no shelter), then every registered label table.
  select count(*) filter (where t.status in ('pending', 'draft')), count(*) filter (where t.status = 'stale')
    into v_missing, v_stale
    from translations t where t.shelter_id = p_shelter and t.table_name <> 'platform_content';
  for l in select * from translatable_labels loop
    select exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = l.table_name and c.column_name = 'shelter_id') into v_has_shelter;
    v_sql := format(
      'select count(*) filter (where nullif(btrim(x.labels -> %2$L ->> ''th''), '''') is null and d.labels ->> ''th'' is null and not %3$L::boolean) as m,
              count(*) filter (where d.labels ->> ''th'' is not null) as p,
              count(*) filter (where nullif(btrim(x.labels -> %2$L ->> ''th''), '''') is not null and s.source_text is distinct from x.%4$I) as s
         from %5$I x
         left join label_sources s on s.table_name = %1$L and s.row_id = x.id::text and s.column_name = %2$L
         left join label_drafts d on d.table_name = %1$L and d.row_id = x.id::text and d.column_name = %2$L
        where nullif(btrim(x.%4$I), '''') is not null %6$s',
      l.table_name, l.column_name, l.optional, l.column_name, l.table_name,
      case when v_has_shelter then format('and (x.shelter_id is null or x.shelter_id = %L::uuid)', p_shelter) else '' end);
    execute v_sql into r;
    v_missing := v_missing + r.m; v_proposed := v_proposed + r.p; v_stale := v_stale + r.s;
  end loop;
  return query values ('translations.missing', v_missing), ('translations.proposed', v_proposed), ('translations.stale', v_stale);
end $fn$;

revoke all on function private.waiting_counts_for(uuid) from public, anon, authenticated;

-- The hub's one read. The gate is the hub card: a login holding hub.waiting sees EVERY queue's number, past the card that governs acting on it
-- (Lutan, 2026-12-19: the number only, on this hub only). Admin passes has_permission() as everywhere. The shelter is the caller's own.
create or replace function public.waiting_counts()
  returns table (queue text, waiting integer)
  language sql stable security definer set search_path = public
as $fn$
  select w.queue, w.waiting
    from private.waiting_counts_for(current_shelter_id()) w
   where current_shelter_id() is not null
     and coalesce((select has_permission('hub.waiting')), false);
$fn$;
revoke all on function public.waiting_counts() from public, anon;
grant execute on function public.waiting_counts() to authenticated, service_role;

-- The card (0529's shape; not run here). Then give it to every existing non-Admin role so everyone sees the hub the first day.
insert into permission_activities (key, kind, area, sort) values ('hub.waiting', 'yesno', 'operations', 900)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;
insert into card_grants (card, activity, level) values ('review_hub', 'hub.waiting', 2) on conflict (card, activity) do update set level = excluded.level;
insert into card_features (card, feature_id) select 'review_hub', cf.feature_id from card_features cf where cf.card = 'bills' on conflict (card) do update set feature_id = excluded.feature_id;
-- role_cards: insert (role_id, card) for every role where not is_admin, on conflict do nothing. Check scripts/check-card-grants.mjs for the trigger that applies the grant.
```
**The harness** `supabase/harness/rvhub_waiting_counts_harness.sql` (committed with this file) holds exactly these functions plus the proof. Run it once more before the migration is written:
`node scripts/run-harness.mjs supabase/harness/rvhub_waiting_counts_harness.sql`. Result of this run (dev, 2026-12-20, `A` rows = the screen's query vs the rule; `B` rows = the lock and the gate):
```
A adoption.news | 7 | 7 | same
A bills.no_supplier | 24 | 24 | same
A bills.review |  | 43 | -
A bills.review+slips | 44 |  | -
A bills.slips | 1 | 1 | same
A documents.awaiting | 57 | 57 | same
A files.held |  | 2 | -
A files.held(summary,admin only) | -1 |  | -
A medical.triage | 10 | 10 | same
A overlap.bill_no_supplier_and_no_file |  | 18 | -
A overlap.profile_photo_and_photo_waiting |  | 4 | -
A photos.events | 2 | 2 | same
A photos.projects | 1 | 1 | same
A photos.residents | 15 | 15 | same
A photos.who | 1 | 1 | same
A receipts.not_on_drive | 0 | 0 | same
A text.review | 1 | 1 | same
A translations.missing |  | 669 | -
A translations.proposed |  | 1 | -
A translations.prose.missing | 28 |  | -
A translations.prose.stale | 1 |  | -
A translations.stale |  | 1 | -
A uploads.staged | 1 | 1 | same
A website.drafts | 0 | 0 | same
B T1 hub-card-only login: rows / equal to the internal answer | 20 / true |  | 
B T1 same login calls text_review_queue() | refused: P0001 |  | 
B T1 same login reads the queues directly: bills_inbox / pending_photos / attachments (RLS, must be 0) | 0 / 0 / 0 |  | 
B T2 same login, other shelter header: rows | 0 |  | 
B T3 login with no role: rows | 0 |  | 
B T3b queue card without the hub card: rows | 0 |  | 
B T4 anon call | refused: 42501 |  | 
B T5 hub card + photos.approve: rows / equal to T1 | 20 / true |  | 
B T7 internal fn grantees | {postgres=X/postgres} |  | 
B T7 owner / security definer / grantees | postgres / true / {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres,rls_definer=X/postgres} |  | 
B T7 result columns | TABLE(queue text, waiting integer) |  | 
B T9 one call, milliseconds | 337 |  |
```
(Seeded rows inside that run, rolled back: two held files, one waiting photo, one public text row, one proposed label, and one disconnected-Drive row so the held files can be inserted.)

### Files to touch
- `supabase/migrations/<next>_review_hub_counts.sql` (above), plus `scripts/lib/tenancy-catalogue.mjs` (`function:public.waiting_counts`, `function:private.waiting_counts_for`: left on `postgres` on purpose) as `check-tenancy-migrations.mjs --base origin/main` names them.
- `src/lib/permissions/catalogue.ts` (`hub.waiting`, `yesno`), `src/lib/permissions/cards.ts` (`review_hub`: `includes: []`, `bundle: [{ activity: "hub.waiting" }]`, `opens: "/review"`, its label in the labels map), `src/lib/permissions/routes.ts` (the entry in section 7).
- `src/lib/review/queues.ts` (new, pure, client-safe): the tile list, each part `{ key: <count key>, tile, activity, level, href }`, **copied from section 1's "Acts under" column and nowhere else**, plus `partsFrom(rows | error)` which returns `{ n } | { failed: true }` per part. A test asserts the count keys here equal the keys in the migration's function (parse the harness file or hard-list both and assert equal) and that no part names a role.
- `src/app/review/page.tsx` (new; `requireRoute("/review")`; one `supabase.rpc("waiting_counts")`; draws the tiles), `src/app/review/ReviewTile.tsx`.
- `src/lib/home/tiles.ts` (the lead tile for a login with `can(perms, "hub.waiting")`), `src/lib/i18n/dictionaries/en.ts` and `th.ts` (section 8), `src/lib/manual/en.ts` (a topic), `src/lib/releases.ts` (`unreleased`: one line written for a user).
- `CLAUDE.md`: add the exception sentence (t2 already says so). `docs/decisions/<date>-review-hub-built.md`.

### Logins that prove it (`node scripts/dev-signin.mjs --cards <a,b> --port <yours>`; for presses use `scripts/lib/driven-session.mjs`)
1. `--cards review_hub` (no queue card): `/review` loads, **every** part shows its number and a padlock, none is a link; the numbers equal the harness's `A` column; opening `/photos/approve`, `/medical/triage`, `/text/approve` and `/bills/list` by address is still refused.
2. `--cards review_hub,approve_photos`: the four photo parts open (links) and the rest stay locked; `--cards review_hub,translations`: the three translation parts open.
3. `--cards approve_photos` (no hub card): `/review` is refused and the home has no hub tile; `rpc("waiting_counts")` returns zero rows.
4. Admin: everything open, nothing needed beyond the existing short-circuit.
5. A thrown RPC and an answer missing one key: the part shows "—" and the retry line, never `0` (unit test, plus one driven check by pointing the page at a bad key).
Card keys to use for the other queues: `approve_text`, `approve_website`, `medical_triage`, `bills`, `correct_bills`, `donations_receipts`, `adoption_news`, `who_does_what`/`translations`.

### What is left to `#rvhub` t3
The queues that have no screen to act in: **held files** (an Admin list with a reason per file and a "try again now" press; the drain files them without a person once Drive is back, so this is to see and unstick), **receipts not on Drive** (a list; today a note on one donation), **uploads not yet filed** (a list), and **bills with no supplier** (already a filter: link only). In v1 (t2) these four tiles show their numbers and link to what exists (`/bills/list` filter, `/management/donations`, `/admin` for the held files, nothing for staged uploads).

## 10. Findings, for the planner to file (not filed here)
1. **`#dhlth` t2** should call `private.waiting_counts_for(shelter.id)` from `product_admin_shelters()`'s owner, not write its own counts; add a task there.
2. **`#lblsh`**: label `missing` on the screen's function is 3 high for the dev shelter because of `site_content` shared ids (section 2).
3. **Wording**: the translations page counts a prose `draft` as missing, so a drafted translation awaiting review is not in `proposed` on the page or the tile; the hub follows the page.
4. **`uploads.staged` has no list**, a fourth screenless queue the item did not know of.
5. `text_review_queue()` is owned by `rls_definer` and its six branches carry no explicit `shelter_id` filter of their own (it relies on RLS binding the owner); not tested for a second shelter here.

## For the planner
**Nothing here needs Lutan.** Both his questions were answered 2026-12-19. The only judgement made is the hub card and its seeding to existing roles (section 7), which follows his *"a role gets no permissions until a card is assigned"* and *"everyone sees it"*; a role can lose it in Who does what.
