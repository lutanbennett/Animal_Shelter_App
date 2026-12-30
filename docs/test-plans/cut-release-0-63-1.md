# Feature test plan — cut-release-0-63-1

## Header

| | |
|---|---|
| Feature | Cut release `0.63.1`, **minor, no email**: move the `unreleased` notes into a new register entry and bump the version to match |
| Backlog item | none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-63-1` @ `C:\Development\Animal_Shelter_cut-release-0-63-1` |
| Dev server | `next start` on 3002, for the page sweep only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-30 |
| Carries a migration? | no — but **10 migrations** (`0660`–`0669`) sit between `0.63.0` and `main` |
| Tested at SHA | `931d5c62f` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — *"Let's do a minor release, no email and take note of gaps in test"*
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json`, `package-lock.json` (version fields), `docs/deferred-notes-settled.json`, this plan
- [x] Cards affected identified — none changes behaviour in this PR
- [x] Anything explicitly **out of scope** written down — the production Worker deploy (Lutan's), the production migrations, the release record and handover, and `menu-tile-size`, which is still being built

**The version follows from the email answer**: *no email* is `major: false` and the last-number bump, `0.63.0 → 0.63.1`.

**Deferred notes.** Two candidates, both already covered by notes in this release: `cbcch-loader` by the form and chart notes, `phorg-check` by the note PR 2927 wrote. Both are answered in `docs/deferred-notes-settled.json`. No note was added.

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: cut from `origin/main` at `931d5c62f`, and merges are held
- [x] `node scripts/gates.mjs --all` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 96s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 153s
=== gates: test — npm test
=== gates: test exited 0 after 119s
=== gates: build — npm run build
=== gates: build exited 0 after 282s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/cut-release.mjs 0.63.1 2026-12-30 minor --verify` — all 17 assertions passed (`26 vs 26`)
- [x] **Mail ABSENCE asserted** — `majorReleasesSince("0.63.0")` is empty, with a control from further back that still finds `0.63.0`
- [x] `node scripts/check-release-guards.mjs` — exit 0, as part of the lint gate
- [x] `node scripts/check-deferred-notes.mjs` — every candidate answered, see §1
- [x] `node scripts/check-test-plan.mjs --base 94baf4f7c --finished` — two plans flagged, `origins-icon` and `phorg-picker`, both at line 43: the template's own guidance on a ticked gates line, not a field, so left as merged
- [x] `npm run audit:register` — one high advisory (`GHSA-5j98-mcp5-4vw2`, `glob`), registered and still unreachable

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status` reviewed for production and UAT — 660 applied, 10 pending on each, none applied without a file
- [x] `--dry-run` reviewed for production and UAT — nine ok on both; `0669` fails alone because it needs `0668`, and the runner's own second pass shows it runs cleanly after the others
- [x] UAT applied — ten of ten ok; no drift; 0 flagged (`--strict --tenant-role rls_definer`); role cells, role cards and card grants identical before and after
- [x] Production apply plan stated — all ten before the production Pi build, because the Playing cards page calls a function `0664` adds and `0665` corrects

## 4. Functional checks

- [x] The register loads and answers — newest entry `0.63.1`, `major: false`, 26 notes, `unreleased` empty
- [x] Every page opened as Admin on this build — 219 addresses, every one opened or forwarded to a page that opened (`/bills/export` answers 400 without a date range, as it should). It took several passes: the shared dev Admin login was being re-keyed by another session, which ended this run's sign-in, and the dev database stalled when several pages loaded at once. Reopened with the login to itself, nothing landed on sign-in and nothing failed to load. Pages needing an example record that dev does not hold were not opened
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
- [ ] **Release notes.** — n/a: a cut empties `unreleased` into the `0.63.1` entry, so it cannot gain a line
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Project ref and `strip-baked-env` lines read in the deploy output — deferred: release manager
- [x] `--env production --dry-run` clean — see §3
- [x] Rollback position stated — the migrations add columns, tables, an index and functions, and re-create read policies that show the same rows, so the code can go back to `0.63.0` over them

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | Plans in this range are `pending:` on a person; none is a `Result: fail` | accepted and listed in the release record, as asked |
| 2 | low | `/platform/uat-refresh` logs a React text mismatch (error 418) on load; the page draws. Not changed in this range | accepted, for the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The pending plans, listed by name in the release record | the people each plan names |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the row above

Manual verification by: pending: the row above; only the person who looked may tick it

### Result

- [x] Open defects are either fixed or explicitly accepted above

Result: pass with accepted defects
