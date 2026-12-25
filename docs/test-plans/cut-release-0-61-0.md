# Feature test plan — cut-release-0-61-0

## Header

| | |
|---|---|
| Feature | Cut release `0.61.0`, **major, and it emails the admins**: move the 29 `unreleased` notes into a new register entry and bump the version to match |
| Backlog item | none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-61-0` @ `C:\Development\Animal_Shelter_cut-release-0-61-0` |
| Dev server | not started — this PR changes register data, not the app |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-25 |
| Carries a migration? | no — but **16 migrations** (`0622`–`0637`) sit between `main` and both production and UAT |
| Tested at SHA | `e7cce3089` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — *"Let's do a major release, email to be sent. Take note of gaps in test"*
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json`, `package-lock.json` (version fields), this plan, and unfilled template fields in two merged plans (`ainav-fy-range`, `nvsix-login-dismiss`)
- [x] Cards affected identified — none changes behaviour in this PR. Of the 29 notes, 6 are card-tagged, 1 is `admin: true`, 1 is `platform: true`, 21 are plain
- [x] Anything explicitly **out of scope** written down — the production Worker deploy (Lutan's), the migrations' apply, the release record and handover

**The version follows from the email answer**, as the runbook requires: *email to be sent* is `major: true` and the middle-number bump, `0.60.1 → 0.61.0`.

**Deferred notes.** Seven candidates, none owed: `blimp-sheet-photos`, `-fix` and `-split` are scripts run by hand on bills; `crshd-lists` returns the same rows as today; `intkb-schema`'s note is in this release, written by `intkb-form`; no shelter uses another country yet (`regst-australia`); `tstbd-guard` is deploy tooling.

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: cut from `origin/main` at `e7cce3089`; only #2795 (a command-line script) merged after it
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 177s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 207s
=== gates: test — npm test
=== gates: test exited 0 after 95s
=== gates: build — npm run build
=== gates: build exited 0 after 264s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/cut-release.mjs 0.61.0 2026-12-25 major --verify` — all 17 assertions passed, including every note carried across character-identical (`29 vs 29`)
- [x] **Mail PRESENCE asserted** — `majorReleasesSince("0.60.1")` is exactly `["0.61.0"]`, with a control from further back that still finds `0.60.0`
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-deferred-notes.mjs` — every candidate answered, see §1
- [x] `node scripts/check-test-plan.mjs --base a632d355b --finished` — three lines in two plans, filled in this PR
- [x] `npm run audit:register` — exit 0: one high advisory (`GHSA-5j98-mcp5-4vw2`, `glob`), registered and still unreachable

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status` reviewed for production and UAT — 622 applied, 16 pending on each, none applied without a file
- [ ] `--dry-run` reviewed for production — pending: the apply step, after #2795 repairs the runner
- [x] Production apply plan stated — all 16 before the production Pi build, because the new code reads columns they add. Every file was searched for drops: none drops a table or a column; `0627` and `0634` drop and recreate one function each

## 4. Functional checks

- [x] The register loads and answers — newest entry `0.61.0`, `major: true`, 29 notes, `unreleased` empty
- [ ] Data persists, CRUD, empty state, invalid input — n/a: static data compiled into the build
- [ ] Role access matrix — n/a: this PR changes no access

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no screen changes in this PR

## 6. Regression

- [x] Any shared file touched checked — `src/lib/releases.ts` is also read by `scripts/deploy.mjs` for the email; exercised through `majorReleasesSince` in §2
- [ ] **Every fault leaves a test.** — n/a: this PR fixes no fault

## 7. Documentation

- [ ] Backlog item ticked — n/a: a cut closes no backlog item
- [ ] Decision file — n/a: no design choice
- [ ] **Release notes.** — n/a: a cut empties `unreleased` into the `0.61.0` entry, so it cannot gain a line
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Project ref and `strip-baked-env` lines read in the deploy output — deferred: release manager
- [ ] `--env production --dry-run` clean — deferred: release manager
- [x] Fresh production backup exists — newest dump 19 hours old, in both Drive and R2
- [x] Rollback position stated — the migrations add columns, tables and functions, so the code can go back to `0.60.1` over them. A bill, job or intake saved with a new blank or typed place stays as saved

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | The migration runner refused every production and UAT run once the folder passed about 630 files | fixed by #2795 |
| 2 | medium | 25 of the 63 plans added in this range are `pending:` on a person; none is a `Result: fail` | accepted and listed in the release record, as asked |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The 25 pending plans, listed by name in the release record | the people each plan names |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-25

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the row above

Manual verification by: pending: the row above; only the person who looked may tick it

### Result

- [x] Open defects are either fixed or explicitly accepted above

Result: pass with accepted defects
