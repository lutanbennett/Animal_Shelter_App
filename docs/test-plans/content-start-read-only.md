# Feature test plan — content-start-read-only

## Header

| | |
|---|---|
| Feature | Starting the server writes no content files, so UAT's locked-down Pi service can start |
| Backlog item | none — a fault found deploying `0.62.0`; Lutan: *"Yes, fix it first"* |
| Branch / worktree | `claude/content-start-read-only` @ `C:\Development\Animal_Shelter_cut-release-0-62-0` |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | `f8673c864` + this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for
- [x] Files/areas touched listed — `scripts/build-content.mjs`, `scripts/lib/write-content.mjs`, its test, a decision file, this plan
- [x] Cards affected identified — none; no screen or access changes
- [x] Anything explicitly **out of scope** written down — the lock on production's own service, which is not installed on the Pi

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: branched from `origin/main` at `f8673c864`, and merges are held
- [x] `node scripts/gates.mjs` ends with four exit codes, pasted below

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 21s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 147s
=== gates: test — npm test
=== gates: test exited 0 after 127s
=== gates: build — npm run build
=== gates: build exited 0 after 102s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] A second run with everything in place writes nothing — the real script run twice here: file times unchanged, same id `e4792be432db` as the build
- [x] A missing or damaged file is written again — `scripts/write-content.test.mjs`
- [x] A build that cannot write still fails — same test file
- [x] The fixed version starts in a folder it cannot write to, on the Pi — a throwaway copy of the failed UAT build with this fix, mounted read-only (`touch` refused), port 3099: `Ready in 176ms`, and it answered. The copy was removed
- [ ] UAT's own service starts on the Pi — pending: UAT's Pi build after this merges, the first step of resuming the release

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no screen changes

## 6. Regression

- [x] **Every fault leaves a test.** — `scripts/write-content.test.mjs`, first test: a folder that refuses writes, as UAT's does
- [x] The three newest builds' files are still kept — fourth test

## 7. Documentation

- [ ] Backlog item ticked — n/a: no item; a fault fixed inside the release
- [x] Decision file — `docs/decisions/2026-12-28-content-start-writes-nothing.md`
- [ ] **Release notes.** — n/a: nobody using the app sees a difference; the version that could not start never served anyone
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [x] Rollback position stated — UAT is back on `0.61.1`; production was never changed

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | The app rewrote its content files at every start, so a service with a read-only folder could not start | fixed here |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing for a person to look at | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-28

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is empty

Manual verification by: n/a: no screen changes; the proof is UAT's service starting, which the release reads back

### Result

- [x] Open defects are either fixed or explicitly accepted above

Result: pass
