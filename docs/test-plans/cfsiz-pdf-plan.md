# Test plan: cfsiz-pdf-plan

## Header

| | |
|---|---|
| Feature | The deploy size meter runs, and reads the uploaded size; PDF Worker written down |
| Backlog item | `docs/backlog.md` → #cfsiz t7 and t6 |
| Branch / worktree | `claude/cfsiz-pdf-plan` @ `C:\Development\Animal_Shelter_cfsiz-pdf-plan` |
| Dev server | n/a: no app code changed |
| PR | this branch's PR |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | 950f525ef |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: `deploy.mjs` now measures and reports the shrunk upload, and a decision file describes a PDF Worker without building it
- [x] Files/areas touched listed: `scripts/deploy.mjs`, `scripts/worker-size.test.mjs`, `scripts/checkout-guard.test.mjs`, two decision files, `docs/backlog-tasks.json`
- [ ] Cards affected identified — n/a: a deploy script and documents; no card, page or signed-out path changes
- [x] Anything explicitly **out of scope** written down: the PDF Worker is not built, and the unused `@vercel/og` modules are not removed

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs --all` ends with every gate `0`

```
=== gates: typecheck exited 0 after 156s
=== gates: lint exited 0 after 170s
=== gates: test exited 0 after 101s
=== gates: build exited 0 after 294s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration in this branch

## 4. Functional checks

- [x] Happy path works end to end: `node scripts/deploy.mjs --env test --allow-branch` at 6c8bdbb33 printed `deploy: Worker size 36.1 MiB of Cloudflare's 64 MiB limit (36,961 of 65,536 KiB, 56%). Warns at 48, stops at 56.` and uploaded (version 982513fb-7821-42d7-9ea5-a1f4456c7474)
- [x] Data persists: `.local/deploy-sizes.json` held the test entry, 36961.31 KiB, after the upload
- [ ] Create / edit / delete all exercised — n/a: nothing is created, edited or deleted
- [x] Empty state renders sensibly: with no earlier figure it printed "no earlier figure recorded on this machine, so no change to show"
- [ ] Invalid input is rejected — n/a: no input; an unreadable Total Upload line warns and carries on (unit test of the parser returns null)
- [x] Boundary cases checked: 48 and 56 MiB levels and the override flag, `scripts/worker-size.test.mjs`
- [ ] Role access matrix and every login tested — n/a: no page or route changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translatable strings — n/a: deploy script output is not translated
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no page changed
- [ ] Network clean — n/a: no page changed

## 6. Regression

- [x] The pages nearest the change still work: the nearest thing is the deploy itself, which completed on test; `checkout-guard.test.mjs` passes
- [ ] Any shared file checked from a second page — n/a: no shared app file touched
- [x] **Every fault leaves a test.** `scripts/worker-size.test.mjs`, "deploy.mjs measures the shrunk upload", fails on the old script, which never called the meter
- [x] Nothing merged from `main` during `sync` was broken by this branch: all four gates pass after the sync

## 7. Documentation

- [x] Backlog tasks ticked in `docs/backlog-tasks.json` on this branch (t6, t7); the story stays open
- [x] Non-obvious design choices added as new files in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: it does not describe the size meter
- [ ] **Release notes.** — n/a: a deploy script and documents; no shelter user or Admin would see anything
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decision files were measured; the one unexplained part (why `@vercel/og` leaves with the PDF code) is stated as unexplained

## 8. Pre-production gate

- [ ] Tested SHA recorded and is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [x] Deployed to test: from this branch at 6c8bdbb33 with `--allow-branch` (app code as main at that point)
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no app code changed; `/api/version` answered 0.61.1
- [ ] Timezone-sensitive behaviour — n/a: none
- [ ] Boundary assertions at both edges — n/a: the 48 and 56 MiB thresholds are unchanged
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked — n/a: no page changed
- [ ] `deploy: production` project line read — deferred: release manager
- [ ] `strip-baked-env` line seen on production — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position — n/a: reverting the commit restores the old deploy script; nothing deployed to production

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | The meter from #2831 was never called, so no deploy printed a size or could stop | fixed |
| 2 | low | "Biggest files" listed `workerd.exe`, which is not uploaded | fixed, after the test deploy; checked by calling `biggestFiles` on the upload folder |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.6)  Date: 2026-12-27

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no UI surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR does not exist at this commit
- [ ] Handed to the production release manager — n/a: a merge does this; no release is being cut here

Result: pass

Release manager acknowledgement: pending: the next release
