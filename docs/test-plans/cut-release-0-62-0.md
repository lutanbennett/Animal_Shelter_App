# Feature test plan — cut-release-0-62-0

## Header

| | |
|---|---|
| Feature | Cut release `0.62.0`, **major, and it emails the admins**: move the 20 `unreleased` notes into a new register entry and bump the version to match |
| Backlog item | none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-62-0` @ `C:\Development\Animal_Shelter_cut-release-0-62-0` |
| Dev server | not started — this PR changes register data, not the app |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-28 |
| Carries a migration? | no — but **9 migrations** (`0642`–`0650`) sit between `main` and both production and UAT |
| Tested at SHA | `684e8c700` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — *"Let's do a major release, email to be sent take note of gaps in test"*
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json`, `package-lock.json` (version fields), `docs/deferred-notes-settled.json`, this plan, and unfilled template fields in one merged plan (`cfsiz-meter`)
- [x] Cards affected identified — none changes behaviour in this PR
- [x] Anything explicitly **out of scope** written down — the production Worker deploy (Lutan's), the logo Worker's production deploy (Lutan's, `#lgcch` t7), the migrations' apply, the release record and handover

**The version follows from the email answer**, as the runbook requires: *email to be sent* is `major: true` and the middle-number bump, `0.61.1 → 0.62.0`.

**Five notes were corrected, not only carried.** The Report explorer notes for Utility readings, Repayments, Procedures, Hospital stays and Weighings ended *"Lao is not yet written"*. #2866 wrote it afterwards, so an email saying so would have been wrong. They now say the Thai and Lao wording has not been read by a native speaker. `--verify` was therefore run against a base of `origin/main` plus exactly those five replacements, so *character-identical* still covers the other fifteen and the five as corrected.

**Deferred notes.** Seven candidates, none owed: `bills-pictures`, `cfsiz-meter`, `cfsiz-pdf-plan`, `slgap-matches` and `worker-source-maps` change nothing a user would notice; `pdunt-console` has none on purpose (Lutan asked that shelter Admins are told nothing about it); `logo-store` waits on its own production deploy. Written into `docs/deferred-notes-settled.json`.

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: cut from `origin/main` at `684e8c700`, and merges are held
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 78s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 146s
=== gates: test — npm test
=== gates: test exited 0 after 102s
=== gates: build — npm run build
=== gates: build exited 0 after 201s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/cut-release.mjs 0.62.0 2026-12-28 major --verify --base <corrected base>` — all 17 assertions passed (`20 vs 20`)
- [x] **Mail PRESENCE asserted** — `majorReleasesSince("0.61.1")` is exactly `["0.62.0"]`, with a control from further back that still finds `0.61.0`
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-deferred-notes.mjs` — every candidate answered, see §1
- [x] `node scripts/check-test-plan.mjs --base bcfd4fd88 --finished` — one plan held a template placeholder, filled in this PR
- [x] `npm run audit:register` — exit 0: one high advisory (`GHSA-5j98-mcp5-4vw2`, `glob`), registered and still unreachable

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status` reviewed for production and UAT — 642 applied, 9 pending on each, none applied without a file
- [x] `--dry-run` reviewed for production and UAT — all nine ok on both
- [x] Production apply plan stated — all nine before the production Pi build. None drops a table or a column; `0643` drops and recreates two views, so the strict tenancy lint is run after it

## 4. Functional checks

- [x] The register loads and answers — newest entry `0.62.0`, `major: true`, 20 notes, `unreleased` empty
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
- [ ] **Release notes.** — n/a: a cut empties `unreleased` into the `0.62.0` entry, so it cannot gain a line
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Project ref and `strip-baked-env` lines read in the deploy output — deferred: release manager
- [x] `--env production --dry-run` clean — all nine ok
- [x] Fresh production backup exists — newest dump 6 hours old, in both Drive and R2
- [x] Rollback position stated — the migrations add subjects, a table and faster views, so the code can go back to `0.61.1` over them

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Five notes said Lao was not written, which stopped being true before the cut | fixed in this PR |
| 2 | medium | Plans in this range are `pending:` on a person; none is a `Result: fail` | accepted and listed in the release record, as asked |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The pending plans, listed by name in the release record | the people each plan names |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-28

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the row above

Manual verification by: pending: the row above; only the person who looked may tick it

### Result

- [x] Open defects are either fixed or explicitly accepted above

Result: pass with accepted defects
