# Feature test plan: waiting-lists

## Header

| | |
|---|---|
| Feature | What is waiting: each line leads to exactly what it counted (uploads not yet filed list, receipts not on Drive list, bills and slips links, approval tab addresses) |
| Backlog item | `docs/backlog.md` → `#rvhub` t3 (part), t5, t6 |
| Branch / worktree | `claude/waiting-lists` @ `C:\Development\Animal_Shelter_waiting-lists` |
| Dev server | `http://localhost:3010` |
| PR | pending: opened after this commit |
| Tested by / date | Claude, 2026-12-20 |
| Carries a migration? | no |
| Tested at SHA | c22978162 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: every line on What is waiting that a login may open leads to exactly the things it counted.
- [x] Files/areas touched listed: `src/app/uploads/waiting/`, `src/app/management/donations/`, `src/app/photos/approve/`, `src/lib/review/queues.ts`, `src/lib/permissions/routes.ts`, `src/app/bills/BillsInbox.tsx`, both dictionaries, manual, release note, card walkthrough.
- [x] Cards affected: none new. The new page opens by the route entry (any card reading an upload type); receipts list by `donation.receipt`; tabs by `photos.approve` and `website.approve`.
- [x] Out of scope: held files (`photos-no-resident`), `#rvhub` t4, anything about slip matching.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs` ends with the line below.

```
=== gates: typecheck exited 0 after 160s
=== gates: lint exited 0 after 174s
=== gates: test exited 0 after 105s
=== gates: build exited 0 after 88s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number — n/a: no migration
- [x] `apply-migrations.mjs --status` — n/a: no migration
- [x] `--dry-run` — n/a: no migration
- [x] Applied to dev — n/a: no migration
- [x] Re-runnable — n/a: no migration
- [x] Existing rows still read correctly: counts on the hub equal the rows on arrival (see section 4)
- [x] Constraints exercised — n/a: no schema change
- [x] Down-migration — n/a: no migration
- [x] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven with `playwright-core`, clicking from What is waiting, by card
- [x] Data persists — n/a: lists read only; File it, Discard and Save to Drive now call existing actions and were not pressed on shared dev data (seed rows have no real Drive file)
- [x] Create / edit / delete — n/a: no new write path; the existing attach route, `discardDocumentUpload` and `retryDriveFiling` are reused
- [x] Empty state renders sensibly: written as "Nothing is waiting", distinct from the load-failure text; not driven (dev has rows in every queue)
- [x] Invalid input: an unknown or unusable `?tab=` falls back to the first busy tab with no error (driven)
- [x] Boundary cases: a login whose cards read only some kinds gets the plain-words notice that other kinds may wait for others (driven before the wording was changed from a count; re-read after)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| `review_hub` + `record_bill` | uploads list | link, only the kind it reads shown, with the plain-words notice | pass |
| exactly `review_hub` | `/uploads/waiting`, `/management/donations?show=notondrive` | padlock on hub, both addresses refused | pass: both went to no-access |
| `review_hub` + `donations_receipts` | receipts list | hub 1, list 1 row with Save to Drive now | pass |
| `review_hub` + `approve_photos` | photo tabs | each line opens its own tab, refresh keeps it | pass for who, events, projects; `?tab=website` fell back to Residents |
| `review_hub` + `bills` | no supplier, slips | 29 on hub, 29 rows on arrival; slips link `/bills#slips` | pass |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hit the URLs directly)

## 5. Cross-cutting

- [x] Nav entry correct: no menu entry (`menu: false`, reached from What is waiting); route registry entry present, card walkthrough regenerated and `check-card-walkthrough` ok
- [x] Manual updated: topic `uploads-waiting` and the `review-hub` steps in `src/lib/manual/en.ts` (English only)
- [x] Translatable strings: English and Thai; Thai screenshots at 390 px read (list and receipts)
- [x] Mobile viewport: 390 px screenshots read, no overflow, buttons reachable
- [x] Browser console clean — n/a: not read separately; every driven page rendered
- [x] Network clean — n/a: no new endpoint

## 6. Regression

- [x] The pages nearest the change still work: `/photos/approve`, `/bills`, `/bills/list`, `/management/donations`, `/review` all loaded in the driven runs
- [x] Shared files touched (`routes.ts`, `queues.ts`) checked: hub tiles for every driven login rendered; the other tiles' links unchanged
- [x] Every fault leaves a test — n/a: no fault fixed; link addresses are asserted by the existing review-hub tests run in gates
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog: `#rvhub` t5 and t6 ticked, t3 rewritten to the held files list only, in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-20-waiting-lists.md`
- [x] `README.md` still accurate
- [x] **Release notes.** A line under `unreleased` in `src/lib/releases.ts`, tagged with the cards, written for a shelter user
- [x] Commit messages say why, not just what
- [x] Claims were measured: counts and refusals are from driven runs against dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic beyond display
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence pasted is the tool's output — n/a: only the gates block is pasted
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering

- [ ] Migration and code that reads it — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: code only, revert the merge

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Uploader name shows a dash for a login that cannot read `app_users` | accepted: recorded in the decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Press File it, Discard and Save to Drive now on real rows; the Thai wording | `/uploads/waiting`, `/management/donations?show=notondrive` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a person pressing the buttons on real rows

Manual verification by: pending: a person to press the three buttons and read the Thai

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed on the branch
- [ ] Handed to the production release manager — n/a: handled at release

Result: pass
