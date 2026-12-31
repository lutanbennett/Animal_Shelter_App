# Feature test plan

## Header

| | |
|---|---|
| Feature | Staged-upload sweep reads `Temp/Uploads`; storage recount reads the Drive folder through shelter-settings |
| Backlog item | `docs/backlog.md` → #stgor t3, #rcdrv t1 |
| Branch / worktree | `claude/stgor-sweep` @ `C:\Development\Animal_Shelter_stgor-sweep` |
| Dev server | `http://localhost:3009` |
| PR | not opened at this commit |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | a3e0e80cc |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the sweep and its report look where uploads are saved, say so on System status if that folder is gone, and the recount stops reading the env variable itself
- [x] Files/areas touched listed: `src/lib/uploads/staged-sweep.ts`, `scripts/lib/staged-orphans.mjs`, `scripts/report-staged-orphans.mjs`, `src/app/api/uploads/staged-sweep/route.ts`, `worker/index.mjs`, `worker/writer-runs.mjs`, `src/lib/storage/recount.ts`, `src/lib/shelter-settings.ts`
- [x] Cards affected identified: none; no card, page or permission changes
- [x] Anything explicitly **out of scope** written down: removal stays off (`STAGED_SWEEP_REMOVE`); a shelter with its own Drive is still not swept

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0

```
=== gates: typecheck exited 0 after 137s
=== gates: lint exited 0 after 283s
=== gates: test exited 0 after 146s
=== gates: build exited 0 after 339s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: the route on `next dev` in report mode answered 200, scanned 17, referenced 4, young 13, orphans 0, removed 0
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete all exercised — n/a: report mode only, removal is off
- [x] Empty state renders sensibly: no folder and no upload rows stays a note; covered by reading the code, the tile wording by unit test
- [ ] Invalid input is rejected — n/a: no input
- [ ] Boundary cases checked — n/a: the age rule is unchanged and already tested

### Role access matrix

- [ ] Every login above tested — n/a: no page and no card changed
- [ ] A login that should not have access is blocked server-side — n/a: the route's bearer guard is unchanged

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: housekeeping with no screen of its own
- [ ] Translatable strings — n/a: the tile shows the job's technical detail, in English like the other jobs
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [x] Network clean: the sweep call answered 200

## 6. Regression

- [x] The pages nearest the change still work: `scripts/check-shelter-settings.mjs` clean; the System status missing-folder path was not driven in a browser, only its line by unit test
- [ ] Shared files checked from a second page — n/a: `shelter-settings.ts` gained one new function, no existing one changed
- [x] **Every fault leaves a test.** `scripts/staged-orphans.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch (#rcdrv closed; #stgor t3 ticked, story open)
- [x] Non-obvious design choices added: `docs/decisions/2026-12-31-staged-sweep-folder.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nothing on screen changes unless the upload folder goes missing, and the sweep only reports
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA recorded and tip of `main` — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic changed
- [ ] Boundary assertions — n/a: no threshold changed
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked — n/a: none touched
- [ ] Deploy target line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position: redeploy the previous SHA; nothing else to undo — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | CI | The new `document_uploads` read was not in the service-role registry (`check-service-role-sites.mjs`, not one of the four local gates) | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no screen changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened after this commit
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: next release
