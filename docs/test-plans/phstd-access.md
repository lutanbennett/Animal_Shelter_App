# Feature test plan

## Header

| | |
|---|---|
| Feature | phstd-access: keep the photo access check's query plans (#phstd t3) |
| Backlog item | `docs/backlog.md` → #phstd t3 (`docs/backlog-tasks.json`) |
| Branch / worktree | `claude/phstd-access` @ `C:\Development\Animal_Shelter_phstd-access` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | yes |
| Tested at SHA | 30983d5ce |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

One sentence: `public_drive_files()` and `can_see_drive_files()` move from SQL to plpgsql with identical branches so their plans are kept (0693). Touched: `supabase/migrations/0693_drive_access_plan_cache.sql`, two harnesses under `supabase/harness/`, the registry, a decision file. No card's behaviour changes; anon, every card and Admin get the same answers (harness). Out of scope: t2 (check-once on other pages) and the remaining execution cost for signed-in callers.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — four gates, each its own exit code, every one `0`

```
=== gates: typecheck exited 0 after 140s
=== gates: lint exited 0 after 293s
=== gates: test exited 0 after 161s
=== gates: build exited 0 after 256s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`)
- [x] Existing rows still read correctly after the change (checked against real dev data)
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — `0693_drive_access_plan_cache_harness.sql` asserts old (0674/0662) and new answers are identical for all 345 drive file ids on dev, for anon with the shelter header (8 public), anon with no header (2 public), a login holding one card (8 public, 32 internal) and Admin (8 public, 215 internal): 0 differences, and 0 in a 60-file sample of the single-file `drive_file_access()`
- [x] Down-migration written, or the reason one is not needed is stated
- [x] Production apply plan stated for the release manager (which file, which project, when)

Down: re-run the two definitions from 0674 and 0662 (said in the file). Production: apply 0693 with the release; no code reads anything new, so order against the deploy does not matter.

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — n/a: no write path; the functions only answer reads
- [ ] Create / edit / delete all exercised — n/a: nothing is created, edited or deleted
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: inputs and the 200-file limit are unchanged in drive_file_access_many
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

Happy path and boundaries are the harness: lists of 1, chunks of 200, unknown ids, and no shelter header.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | same files as before | identical answers | 0 differences of 345 |
| exactly `resident.record` view (harness role) | same files as before | identical answers | 0 differences of 345 |
| signed out, shelter header | public files only | identical answers | 0 differences of 345 |
| signed out, no header | platform files only | identical answers | 0 differences of 345 |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: nothing a user sees changes
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface; the photo routes call the same functions by the same names

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file touched
- [x] **Every fault leaves a test.** `supabase/harness/0693_drive_access_plan_cache_harness.sql`
- [x] Nothing merged from `main` during `sync` was broken by this branch

Nearest: `check-drive-file-access.mjs` passes (all 64 Drive file id columns asked); the callers `drive-access.ts` and `access-batch.ts` are unchanged.

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** n/a: no user sees anything change; pictures may open slightly faster, too little to promise before the production reading
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing reads a date
- [ ] **Boundary or banding change** — n/a: no threshold changes
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] **Both a migration and code that reads it?** — n/a: no code change; the functions keep their names and signatures
- [ ] `apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] Destructive or rewriting migration backup — n/a: replaces two functions only, no data touched
- [ ] Apply plan stated — deferred: release manager

### Rollback

- [x] Rollback position stated, **including what it does not cover**

Rollback: re-run 0674's `public_drive_files` and 0662's `can_see_drive_files` definitions; an app rollback does not revert it and does not need to.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | nothing: no surface a person looks at | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: no surface a person looks at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is linked from the PR, not pasted
- [ ] Handed to the production release manager — pending: next release

Result: pass

Release manager acknowledgement: pending: next release
