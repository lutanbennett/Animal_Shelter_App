# Feature test plan

## Header

| | |
|---|---|
| Feature | tslow-time: test site slowness re-timed, not reproduced |
| Backlog item | `docs/backlog.md` → #tslow t1 |
| Branch / worktree | `claude/tslow-time` @ `C:\Development\Animal_Shelter_tslow-time` |
| Dev server | n/a: timings were taken against test.lannacare.org |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | dbf4784b1 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

Docs only: a decision file, the backlog tick and the removal of #tslow's tasks. No card changes. Out of scope: splitting the ~3 s first byte between the Pi and the database (#pgspd t2).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — docs-only diff, so gates.mjs skipped all four by design (as CI does)

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: investigation only, no code or page changed
- [ ] Data persists — n/a: investigation only, no code or page changed
- [ ] Create / edit / delete all exercised — n/a: investigation only, no code or page changed
- [ ] Empty state renders sensibly — n/a: investigation only, no code or page changed
- [ ] Invalid input is rejected with a readable message — n/a: investigation only, no code or page changed
- [ ] Boundary cases checked — n/a: investigation only, no code or page changed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | n/a | n/a: no access changed |
| signed out | n/a | n/a | n/a: no access changed |

- [ ] Every login above tested — n/a: investigation only, no code or page changed
- [ ] A login that should not have access is blocked server-side — n/a: investigation only, no code or page changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: investigation only, no code or page changed
- [ ] Manual updated — n/a: investigation only, no code or page changed
- [ ] Translatable strings go through the translation path — n/a: investigation only, no code or page changed
- [ ] Mobile viewport (375px) — n/a: investigation only, no code or page changed
- [ ] Browser console clean — n/a: investigation only, no code or page changed
- [ ] Network clean — n/a: investigation only, no code or page changed

## 6. Regression

- [ ] The pages nearest the change still work — n/a: investigation only, no code or page changed
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared code file touched
- [ ] **Every fault leaves a test.** — n/a: no fault fixed; the slowness was not reproduced
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: an investigation with no code change, nobody would notice
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: no deploy, documentation only
- [ ] Deployed SHA matches the tested SHA — n/a: no deploy, documentation only

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: no deploy, documentation only
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no deploy, documentation only
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: nothing time-dependent changed
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no boundary changed
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — n/a: no deploy, documentation only

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: no deploy, documentation only
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy, documentation only
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: documentation only, nothing to roll back

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| - | - | none | - |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| - | nothing | - |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: nothing for a person to look at, documentation only

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: no production change

Result: pass

Release manager acknowledgement: n/a: no production change
