# Feature test plan — cut-release-0-61-1

## Header

| | |
|---|---|
| Feature | Cut release `0.61.1`, **minor, no email**: move the 9 `unreleased` notes into a register entry and bump the version |
| Backlog item | none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-61-1` @ `C:\Development\Animal_Shelter_cut-release-0-61-1` |
| Dev server | `next start` on this worktree's own build, port 3002 |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-26 |
| Carries a migration? | no; the release carries `0639`, `0640`, `0641` |
| Tested at SHA | `ea9c18330` + this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — Lutan: *"lets do a minor release, no email to go out and take note of gaps in test"*
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json`, `package-lock.json`, `docs/deferred-notes-settled.json`, this plan
- [x] Cards affected identified — none changes behaviour here; two notes are tagged `view_medical` and `bills`
- [x] Out of scope written down — the deploys, the record, the handover, and the small logo Worker (`#lgcch`), which the release does not deploy

**Deferred notes.** Twelve candidates, none owed: eleven are settled in `docs/deferred-notes-settled.json` with a reason each, and `lgcch-logo` is waiting there, because the logo Worker is not on production.

**A fault found on the way in, fixed first on Lutan's word:** #2810 would have recorded a false failure whenever a file waited for Google Drive (#2823).

## 2. Automated gates

- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 107s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 178s
=== gates: test — npm test
=== gates: test exited 0 after 99s
=== gates: build — npm run build
=== gates: build exited 0 after 106s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/cut-release.mjs 0.61.1 2026-12-26 minor --verify` — all 17 assertions passed (`9 vs 9` notes)
- [x] Mail ABSENCE asserted — `majorReleasesSince("0.61.0")` is `[]`, with a control from further back that still finds `0.61.0`
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-deferred-notes.mjs` — every candidate answered, see §1
- [x] `node scripts/check-test-plan.mjs --base e9ea12e7e --finished` — exit 0
- [x] `npm run audit:register` — exit 0: one high advisory (`GHSA-5j98-mcp5-4vw2`, `glob`), registered and still unreachable

## 3. Schema and data

- [ ] Migration — n/a: none in this PR

## 4. Functional checks

- [x] Every page opened signed in as Admin on this release's own build, dev data: 262 pages, none broken. Nineteen did not open while the gates ran beside them and opened when retested alone

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: no screen changes in this PR

## 6. Regression

- [x] `src/lib/releases.ts` is also read by `scripts/deploy.mjs` for the email — exercised above

## 7. Documentation

- [ ] **Release notes.** — n/a: a cut empties `unreleased` into its entry, so it cannot gain a line
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Deployed and verified on production, test and UAT — deferred: release manager
- [x] Rollback position stated — code can go back to `0.61.0`: the two replaced functions keep every old subject, and nothing reads the new table

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | false alarm | #2810's held-documents job | fixed, #2823 |
| 2 | cosmetic | `/platform/uat-refresh` logs a date-format mismatch between server and browser (`UatRefreshPanel.tsx:36`); older than this release | accepted, named in the record |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | n/a: the release's outstanding items are listed in its record | — |

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-26

Manual verification by: n/a: register data only; nothing for a person to look at

### Result

Result: pass
