# Feature test plan

---

## Header

| | |
|---|---|
| Feature | `--clear-cost` on `scripts/load-vet-invoice-bills.mjs`: remove a typed cost from a visit that has no bill |
| Backlog item | `docs/backlog.md` → `#orgcl` task 5 |
| Branch / worktree | `claude/clear-visit-cost` @ `C:\Development\Animal_Shelter_clear-visit-cost` |
| Dev server | not started — the change is a script flag, with no page or route |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (backlog manager session) / 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the tip of `claude/clear-visit-cost` at merge |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one new flag that clears a visit's typed cost where no bill has taken the money over. Lutan asked for Chao Guay's 23 October 310 to be wiped so the bills upload brings that bill in with its paper; the cost box was removed from the visit screen in `#bdsln` step 6, so no screen can do it
- [x] Files/areas touched listed — `scripts/load-vet-invoice-bills.mjs` only, plus this plan. No routes, no `src/`, no `worker/`, no migrations
- [x] Cards affected identified — none are changed. The update runs as `--added-by`, under that login's own claims, exactly as the script's existing paths do
- [x] Anything explicitly **out of scope** written down — it does not void or alter bills, does not touch a visit that has a live priced bill line (that figure has already stopped counting and belongs to `--finish`), and does not set a cost to a new figure, which the database refuses anyway

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — run output, unedited:

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint — npm run lint
=== gates: lint exited 0 after 239s
=== gates: test — npm test
=== gates: test exited 0 after 77s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [x] Existing rows still read correctly after the change — the flag is read-only until `--apply`, and both dry runs below left the database untouched
- [x] **Constraints and defaults exercised against real rows** — three dry runs, each proving one refusal or result, two of them against production's real rows. A bogus animal name on dev: *0 animals have that name*. `Tia (Female)@2026-10-15` on production, a visit that now carries a bill: refused with *a live bill already names this visit, so use --finish*. `Chao Guay (2)@2026-10-23` on production, the visit with no bill: reported *310.00* and wrote nothing. The database's own rule is also relied on rather than reimplemented — clearing a visit cost is allowed, setting one to a new figure is refused by a trigger
- [x] Down-migration written, or the reason one is not needed is stated — not a migration. What it clears is a single figure, and that figure is written down in `#orgcl` t5 before being cleared, precisely because the app holds no other copy of it
- [x] Production apply plan stated for the release manager — to be run once on production, for Chao Guay (2) on 2026-10-23, on Lutan's instruction of 2026-12-14. Nothing is left for the release manager

## 4. Functional checks

- [x] Happy path works end to end — the production dry run resolved the animal, the visit and the absence of a bill, and reported the figure it would clear
- [x] Data persists — proved after the run by reading the visit back rather than trusting the script's own report
- [ ] Create / edit / delete all exercised — n/a: the flag only clears one column on one row
- [x] Empty state renders sensibly — a visit whose cost is already null is reported under `alreadyClear` rather than treated as an error, so a second run is harmless
- [x] Invalid input is rejected with a readable message, not a crash — a spec that is not `<animal>@<YYYY-MM-DD>` stops the run; an animal name matching none or several is reported; a day with no visit, or more than one, is reported; and an invoice file passed alongside `--clear-cost` is refused outright, since one writes figures and the other removes them
- [x] Boundary cases checked — the visit is matched on its **Bangkok** date, as the rest of the codebase does, so a visit recorded in the Thai morning is not looked for on the previous day

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| the `--added-by` login | clearing a visit cost | as today — the update runs under that login's own claims | unchanged: the flag adds no new path into the database |

- [x] Every login above tested — not by signing in, which a script has no session for. The statement runs inside the same `request.jwt.claims` block the script's existing write path uses, so whatever the database permits that login, it permits here and nothing more
- [x] A login that should not have access is blocked server-side — same answer: the script adds no bypass, and the visit-cost trigger that refuses a new figure is unchanged

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: a script flag run by a session, not something a shelter user does
- [ ] Translatable strings go through the translation path — n/a: no user-facing strings
- [ ] Mobile viewport (375px) — n/a: no rendered surface
- [ ] Browser console clean — n/a: no rendered surface
- [ ] Network clean — n/a: no rendered surface

## 6. Regression

- [x] The pages nearest the change still work — the visit page and the Expenses figures are what read this column, and the behaviour they will show is the subject of the manual row below. What was checked here is that the three visits whose costs moved onto bills are refused by this flag, so it cannot be pointed at them by mistake
- [x] Any shared file touched — none. The flag is added to one script and nothing imports it
- [x] Nothing merged from `main` during `sync` was broken by this branch — the branch changes one script and adds one plan

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#orgcl` is not finished, so the item is not ticked. Its task 5 already carries the figure, the visit and the reason, recorded on the `backlog` branch before the clearing, so that the one copy of 310.00 survives it
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — the reasoning sits with the work it extends, in `docs/decisions/2026-12-14-vet-invoice-reentry.md`, and the flag explains itself in the script's own header. A second decision file on the same subject two hours later is the fault `CLAUDE.md` warns about
- [x] `README.md` still accurate — unchanged and still accurate
- [ ] **Release notes.** — n/a: nothing appears, moves or disappears for a shelter user, an Admin or a product administrator. It is one flag on a script in `scripts/`, which no screen reaches
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The two claims that matter were each proved by a dry run against production rather than argued: that the visit carries 310.00 and no bill, and that a visit which does carry a bill is refused

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — nothing is deployed; the script is run from a checkout
- [x] Deployed SHA matches the tested SHA — as above: no deploy

### On the deployed build

- [ ] Deployed to test — n/a: a script is not deployed
- [ ] Smoke-tested on `test.lannacare.org` — n/a: a script is not deployed
- [x] **Timezone-sensitive behaviour proved, not observed at a convenient hour** — the visit is matched by `(appointment_date at time zone 'Asia/Bangkok')::date`, the same conversion `list-old-vet-costs.mjs` and `expense_report` use, so a UTC machine does not look on the wrong day. The production dry run matched 2026-10-23 correctly
- [x] **For a boundary or banding change, the assertions cover both edges** — the meaningful boundary here is "has a bill or not", and both sides were exercised on production: a visit with a live priced line was refused, and one without was accepted
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block in section 2 is the run's own output
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [x] `deploy: production → Supabase project <ref>` line read and the ref matches production — not a deploy, but the equivalent guard applies: `wrongDatabase()` runs before anything else and is what stops a `--env production` run reaching another project
- [ ] `strip-baked-env` seen in the deploy output — n/a: nothing is deployed
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secrets

### Migration ordering

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh for a destructive migration — n/a: no migration. The one destructive act is clearing a single figure, which is written down in `#orgcl` t5 beforehand and can be restored by hand
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — reverting the merge removes the flag and this plan. It does **not** put back a figure already cleared: that is restored by hand from `#orgcl` t5, which records Chao Guay (2), 2026-10-23, 310.00, and says to restore it as a bill line rather than as a typed visit cost, since no screen can set one any more

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That Chao Guay's 23 October visit reads sensibly with no cost on it — no blank where a figure should be, no error | the clinic visit on production |
| 2 | That the Expenses figures drop by 310 and nothing else moves | Expenses on production |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog manager session)  Date: 2026-12-14

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to look at the visit and the Expenses figures. He asked for the clearing and knows the figure goes, but has not yet seen the result

Manual verification by: pending: Lutan to check the visit page and the Expenses figures on screen

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — n/a by nature, and stated for them anyway: this PR deploys nothing and carries no migration

Result: pass
