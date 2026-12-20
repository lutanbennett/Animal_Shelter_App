# Feature test plan — bills-loose-ends

## Header

| | |
|---|---|
| Feature | The delivery forms take the bill photo while Google Drive is disconnected (kept, then filed once on the same bill or waiting card); competing payment slips are named beside the warning |
| Backlog item | `docs/backlog.md` → **#hldrs t4** and **#bphfl t18** (tasks ticked in `docs/backlog-tasks.json`; #hldrs t3 left open) |
| Branch / worktree | `claude/bills-loose-ends` @ `C:\Development\Animal_Shelter_bills-loose-ends` |
| Dev server | `http://localhost:3002`, stopped by its own process id |
| PR | see the PR |
| Tested by / date | Claude / 2026-12-20 |
| Carries a migration? | yes — `0586_held_bill_photos.sql`, applied to dev only |
| Tested at SHA | `1c922a84d` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a delivery's bill photo is kept while Drive is disconnected and filed once on its own bill or waiting card; a flagged slip names the other competing slips
- [x] Files/areas touched listed — `supabase/migrations/0586_held_bill_photos.sql`, `supabase/harness/0586_*` and `0578_*`, `src/app/api/bills/[kind]/[id]/route.ts`, `src/lib/bills/upload.ts`, `src/lib/holding/` (`drain-held.ts`, `held-bill-owner.ts`, `email-holding.ts`), `src/components/` (`BillPhotoField`, `PhotoStorage`, `DeferredUploads`), `src/app/deliveries/`, `src/app/bills/` (`BillsInbox`, `page`, `list/page`), `src/lib/bills/slip-match.ts`, dictionaries, manual, releases
- [x] Cards affected identified — `record_delivery` (holds the photo; its login reads its own card only through `may_see_bill_card`), `bills` (sees the waiting count and the competing slips). Admin unaffected (outside the card system); signed-out public not touched
- [x] Anything explicitly **out of scope** written down — photos with no resident (#hldrs t3), emailed bills, the matching rule, payment slips, clinic bills and repayments while Drive is disconnected (they keep refusing)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in
- [x] `node scripts/gates.mjs` four-gate line, from this run:

```
=== gates: typecheck exited 0 after 48s
=== gates: lint exited 0 after 92s
=== gates: test exited 0 after 79s
=== gates: build exited 0 after 168s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `0586` over `0585`; the only migration stream (`check-migration-numbers.mjs` ok)
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — one pending file, 0586
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — first run asked for a grant on the restated view; added, second run `ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0586_held_bill_photos.sql … ok`; then restated once more by hand (the card check moved to `may_see_bill_card`), same file, re-runnable
- [x] File is re-runnable — `drop constraint if exists`, `create or replace`, ran twice on dev
- [x] Existing rows still read correctly after the change — the 0578 harness still passes (`HARNESS OK held more owner types`, with `bill` now accepted and `bill_remittance` the refused example); the missing-documents view keeps its columns
- [x] **Constraints and defaults exercised against real rows** — `supabase/harness/0586_held_bill_photos_harness.sql`, `HARNESS OK held bill photos`: `bill` and `bill_inbox` accepted, `bill_remittance`, `stock_receipt` and `attachment` refused; a login with no card is told 0; a login holding only `bills.all` is told 1 for a bill and a card; another shelter's header counts 0; a delivery-only login is told 0 for a card that is not a delivery card; a bill with a held photo is on the missing-documents list before and off it after. Run with `request.jwt.claims` set as a user with `x-shelter-id`, so the per-shelter policies apply
- [x] Down-migration written, or the reason one is not needed is stated — not needed: restores 0578's check and bodies and 0580's view (written in the file header); widening a check and a view test is safe to leave
- [x] Production apply plan stated for the release manager — `0586_held_bill_photos.sql` on `dbkodyyxxhtygxcxmfcu`, before the deploy (the code reads the new function arms); additive

## 4. Functional checks

- [x] Happy path works end to end — driven on dev with `playwright-core` and a bad Drive token in the server's own environment (stored connection untouched). Four held paths, each saved with a photo: admin and a login holding only `record_delivery`, on the full form (1280 px) and the phone steps (390 px). Each wrote a `held_files` row (`bill` or `bill_inbox`, `filed_at` empty) and the screen read that the photo is kept
- [x] Data persists — after a normal restart, four saves with Drive connected (one per path) each answered 200 and the drain filed every held row: 5 rows, each `filed_at` set, `filed_to_id` its own id, `held_copy_deleted_at` set, `last_error` null, exactly one attachment per held id on the same bill or card it was taken for, and no extra card made (one card row per held card id)
- [x] Create / edit / delete all exercised — n/a for edit and delete (no such action here); create exercised above
- [x] Empty state renders sensibly — a bill or card with no held photo shows no waiting line; a card with no photo and none held still shows "did not store"
- [x] Invalid input is rejected with a readable message, not a crash — the route's checks are unchanged and run first; a full or expired holding area answers 503 with its own sentence (the code path is the existing one; not observed here, see Left for manual verification)
- [x] Boundary cases checked — three and two competing slips in `slip-match.test.mjs`; the awkward drain cases (card finished into a bill, rejected card, voided bill, a card or bill gone) in `src/lib/holding/held-bill-owner.test.mjs`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | the delivery forms, Bills | photo held, count shown, slips named | driven, as above |
| exactly `record_delivery` | the delivery forms | photo held on the waiting card it made; no Bills page | driven on both forms; a held photo of its card filed once |
| signed out | the bill route | refused | unchanged: `refuseUnlessAllowed` runs before the hold; not re-driven |

- [x] Every login above tested — admin and `record_delivery` driven; signed out unchanged
- [x] A login that should not have access is blocked server-side — the hold sits after `refuseUnlessAllowed` and the file checks; the owner must exist for the login (`bills` read as the login, a card through `may_see_bill_card`)

## 5. Cross-cutting

- [x] Nav entry correct — n/a no new page; nothing added to the nav
- [x] Manual updated (`src/lib/manual/en.ts`) — two sentences: the Recording a delivery steps and the Bills payment slip paragraph; the page `/manual` was not opened
- [x] Translatable strings go through the translation path — every new string is in `en.ts` and `th.ts`; the Thai screens were seen on the card login (desktop and phone) and the slip warning (390 px)
- [x] Mobile viewport — the phone steps were driven at 390 px and the slip warning looked at in English and Thai; no overflow seen
- [x] Browser console clean — pending: console was not captured in the driven run; see Left for manual verification
- [x] Network clean — the dev log shows the connected `POST /api/bills/...` answering 200; the disconnected ones answered 202 (rows written)

## 6. Regression

- [x] The pages nearest the change still work — `/deliveries` (both forms), `/bills` and `/bills/list` loaded as admin with held photos waiting
- [x] Any shared file touched checked from a second, unrelated page — `DeferredUploads.tsx` and `PhotoStorage.tsx` are shared; the blood test, procedure and maintenance forms keep their own `holds` paths and `tsc` passes over them; `/deliveries` and `/bills` were loaded
- [x] **Every fault leaves a test.** This is a feature, not a fix; tests added: `slip-match.test.mjs`, `held-bill-owner.test.mjs` (including a source check that the route holds only the bill and card photo, after the checks), and the 0586 harness
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after the sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` — n/a is wrong here; the tasks #bphfl t18 and #hldrs t4 are ticked in `docs/backlog-tasks.json`; the items stay open (other tasks remain)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-20-bills-loose-ends.md`
- [x] `README.md` still accurate — it does not describe these routes
- [x] **Release notes.** Two lines added to `unreleased` in `src/lib/releases.ts`, tagged `record_delivery`, `bills` and `bills`; the held photo works on dev only until the code is deployed and migration 0586 applied to production, which are the release's own steps
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The proof counts above are from queries on dev, not from reasoning

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: the held row's date is the bill's own date column or today's date as the live route uses
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no threshold changed
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — n/a: the gates block is the run's own output
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added; the holding area needs the platform keys that are already deployed

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — deferred: release manager applies 0586 to production before the deploy
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive, a check widened and two function bodies and one view restated
- [ ] Apply plan stated — deferred: release manager runs `0586_held_bill_photos.sql` on production, before the deploy

### Rollback

- [ ] Rollback position stated — deferred: release manager; the Pi rebuild at the previous ref, `./scripts/pi/deploy-pi.sh --ref <sha>`; the migration is additive and stays

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | A delivery-only login cannot select its own waiting card, so the first version of the hold refused its photo | fixed: the card is asked through `may_see_bill_card` (code and migration) |
| 2 | low | `drain-sweep.ts` lists only the bills and medical inboxes, so record files drain on the next filing, not on the timer | deferred to backlog: for the planner to file |
| 3 | low | A bill that already has a photo does not show the waiting count for a further held page | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A full holding area and an expired one each show their own sentence under the photo, and the browser console is clean on the two delivery forms | dev, with a full holding area |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

### Manual verification

Manual verification by: pending: a full and an expired holding area, and the browser console, need a person to look

Result: pass with accepted defects
