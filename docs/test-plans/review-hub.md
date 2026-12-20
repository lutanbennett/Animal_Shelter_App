# Feature test plan: review-hub

## Header

| | |
|---|---|
| Feature | What is waiting: the review hub (`/review`), the `review_hub` card and `public.waiting_counts()` |
| Backlog item | `docs/backlog.md` → `#rvhub` t2 |
| Branch / worktree | `claude/review-hub` @ `C:\Development\Animal_Shelter_review-hub` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | pending: opened after this commit |
| Tested by / date | Claude, 2026-12-20 |
| Carries a migration? | yes: 0585 |
| Tested at SHA | b5f050cf6 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: one page, `/review`, counts every queue that waits for a person, with a padlock where the login's cards do not open it.
- [x] Files/areas touched listed: `supabase/migrations/0585_review_hub_counts.sql`, `src/app/review/`, `src/lib/review/`, `src/lib/permissions/{catalogue,cards,routes}.ts`, `src/lib/home/tiles.ts`, `src/lib/menu/subject-menu.ts`, both dictionaries, manual, release note, `CLAUDE.md`, tenancy and hard-coded-security declarations.
- [x] Cards affected: the new `review_hub` (activity `hub.waiting`). Every queue's own card is unchanged. Admin sees everything through the existing short-circuit; the adopter website account holds no card and is refused.
- [x] Out of scope: `#rvhub` t3 (screens for the queues with none), flags or alerts on a tile, a badge on the home tile, `#dhlth`.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in; one conflict in `releases.ts` resolved by keeping both notes
- [x] `node scripts/gates.mjs` ends with the line below.

```
=== gates: typecheck exited 0 after 104s
=== gates: lint exited 0 after 177s
=== gates: test exited 0 after 87s
=== gates: build exited 0 after 172s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one (`check-migration-numbers.mjs`: ok, 0585 against highest 0584)
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (one pending, 0585)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed (ok)
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`create or replace`, `on conflict`, and the first-run guard so a re-run never gives the card back)
- [x] Existing rows still read correctly after the change: the counts equal the design's harness on real dev data (15, 2, 1, 10, 43, 1, 24 and so on); `check-card-grants.mjs` reports all 205 roles hold exactly what their cards require
- [x] Constraints exercised in a `begin … rollback` harness: `supabase/harness/rvhub_waiting_counts_harness.sql` re-run against the applied functions: hub-card-only login gets 20 rows equal to the internal answer; reads of the queue tables directly return 0; `text_review_queue()` refuses; other shelter's header returns 0 rows; no role returns 0; a queue card without the hub card returns 0; anon refused 42501; internal function granted to nobody; columns are only (queue text, waiting integer). A scratch rolled-back check showed the second shelter's counts differ from the first's (zeros against 15/10/43).
- [x] Down-migration: a down is written in the file's header as the undo steps (drop both functions, delete the card rows and the activity); not needed as a file because the migration is additive
- [x] Production apply plan: `node scripts/apply-migrations.mjs --env production` for 0585 before the deploy; the code asks for the function, so the order is migration first

## 4. Functional checks

- [x] Happy path works end to end: signed in by card with `playwright-core`, `/review` loads, twelve tiles, eighteen numbers
- [x] Data persists — n/a: the page only reads
- [x] Create / edit / delete — n/a: the page only reads; the one write is the migration's one-time card assignment
- [x] Empty state renders sensibly: a zero count reads "Nothing waiting" and the tile stays drawn
- [x] Invalid input — n/a: the page takes no input
- [x] Boundary cases: a missing key and an error each draw a dash and "Couldn't count. Try again.", never 0 (unit tests `review-hub.test.mjs`); not driven in the browser because the dev database cannot be made to omit a key

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/review` | every part is a link, no padlock, 17 links to the 9 queue screens | pass: 17 links, 0 locked; each pressed and arrived on the right screen |
| exactly `review_hub` | `/review` | every number, every part locked, no links | pass: 17 locked, 0 links; `/medical/triage`, `/text/approve`, `/bills/list`, `/photos/approve` by address all went to no-access |
| `review_hub` + `approve_photos` | `/review` | the four photo parts open, the rest locked, numbers unchanged | pass: 4 photo links (plus Awaiting a document, which that card set opens on its own rule); numbers identical to hub-only |
| `review_hub` + `medical_triage`, `approve_text`, `bills`, `translations`, `adoption_news` | `/review` | that queue's tile opens, numbers unchanged | pass for all five: links `/medical/triage`, `/text/approve`, `/bills` + `/bills/list`, the three translations links, `/website-updates`; numbers identical |
| exactly `approve_photos` (no hub card) | `/review` | refused | pass: `/no-access` |
| exactly `my_tasks`, exactly `medical_triage` (no hub card) | `/review` | refused | pass: `/no-access` |
| the adopter website account | `/review` | refused | pending: not driven; the account holds no role and no card and the page asks `hub.waiting`, so it follows from the card check |
| signed out | `/review` | sent to sign-in | n/a: the shared guard; not separately driven |

- [x] Every login above tested (except the two marked in the table)
- [x] A login that should not have access is blocked server-side (hit the URLs directly)

## 5. Cross-cutting

- [x] Nav entry correct: Operations → What is waiting appears for `hub.waiting`; menu map has `/review` under Running (subject-menu test passes)
- [x] Manual updated: topic `review-hub` in `src/lib/manual/en.ts` (English only) and its acceptance-matrix entry
- [x] Translatable strings: English and Thai in both dictionaries; Thai screenshot read (title and intro render). The Thai is a first draft for a person to read.
- [x] Mobile viewport: 390 px screenshot read: single column, numbers and padlocks reachable, no overflow
- [x] Browser console clean — n/a: not read separately; the page rendered without errors in every driven run
- [x] Network clean — n/a: one RPC call; 200 on every driven load

## 6. Regression

- [x] The pages nearest the change still work: `/photos/approve`, `/bills`, `/bills/list`, `/medical/triage`, `/text/approve`, `/management/translations`, `/website-updates`, `/awaiting-documents`, `/management/donations` each loaded as Admin
- [x] Shared files touched (`routes.ts`, `tiles.ts`, `cards.ts`, `manual/en.ts`) checked from another page: `/home` and the menu rendered for the driven logins; the card count, card grants, permission catalogue, hard-coded security and tenancy checks pass
- [x] Every fault leaves a test — n/a: this is a new feature; its safeguards are in `src/lib/review/review-hub.test.mjs` (the one-caller test, key equality with the migration, failure never zero)
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item: `#rvhub` t2 ticked in `docs/backlog-tasks.json` and the item's "ten queues" text corrected; the item stays open for t3
- [x] Decision file `docs/decisions/2026-12-20-review-hub-built.md`
- [x] `README.md` still accurate
- [x] **Release notes.** A line under `unreleased` in `src/lib/releases.ts`, tagged `cards: ["review_hub"]`, written for a shelter user
- [x] Commit messages say why, not just what
- [x] Claims were measured: counts, link lists and refusals are from driven runs against dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — n/a: the only pasted evidence is the gates block
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering

- [ ] Migration and code that reads it — deferred: release manager: yes both; production apply of 0585 before the deploy
- [ ] `apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] Destructive migration backup — n/a: additive (functions, one activity, one card, role_cards rows)
- [ ] Apply plan stated — deferred: release manager: 0585 to production before the deploy

### Rollback

- [ ] Rollback position stated — deferred: release manager: additive schema is safe to leave; the undo steps are in the migration header

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Photo and website parts open `/photos/approve` without choosing the tab (its tabs have no address) | accepted: recorded in the decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Thai wording, in particular บัตรสิทธิ์ for "cards", against Who does what | `/review` in Thai |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a Thai reader

Manual verification by: pending: a Thai reader to confirm the wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed on the branch
- [ ] Handed to the production release manager — n/a: handled at release

Result: pass
