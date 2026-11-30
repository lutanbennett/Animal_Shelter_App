# Feature test plan

## Header

| | |
|---|---|
| Feature | `#pjmal` proved on test: the test Worker's alert run reads the Pi's Drive mirror and spare clone |
| Backlog item | `docs/backlog.md` → `#pjmal` |
| Branch / worktree | `claude/pi-feed-test-proof` @ `C:\Development\Animal_Shelter_pi-feed-test-proof` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3005` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-11-30 |
| Carries a migration? | no |
| Tested at SHA | 65ada4f08 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — no code change: deploy `main` to the test Pi and test Worker, prove the done-when, explain the 2026-11-29 `off` rows
- [x] Files/areas touched listed — `docs/decisions/2026-11-30-pi-feed-test-proof.md`, `docs/backlog.md` (tick), this plan
- [x] Cards affected identified — none; no code changed
- [x] Anything explicitly **out of scope** written down — production `STATUS_READ_TOKEN` and the production Pi deploy (Lutan's); per-shelter mirror rows (wait on the production Pi running #1941); `#7dicq`, `#sccs7`

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: branch cut from current `origin/main` this session and main has not moved since
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — all zero, as printed:

```
=== gates: typecheck exited 0 after 67s
=== gates: lint exited 0 after 209s
=== gates: test exited 0 after 56s
=== gates: build exited 0 after 109s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — test Worker `2cf38b50`'s own 00:30:41 UTC run wrote `driveMirror` ok, `spareClone` ok, `ups` ok on dev, read from the test Pi at `ceecef1a5`
- [x] Data persists — rows read back from `status_alert_checks` after the run; the simulated red's `alerted_at` was cleared by that real run (recovery)
- [ ] Create / edit / delete — n/a: a scheduled check and mail, nothing to create
- [ ] Empty state renders sensibly — n/a: no list surface
- [ ] Invalid input is rejected — n/a: no input
- [x] Boundary cases checked — simulated `fail` of both checks on dev: run 1 remembered, run 2 mailed once to the product administrators

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a: no page changed | n/a | n/a |
| signed out | n/a: no page changed | n/a | n/a |

- [ ] Every login above tested — n/a: no page or permission changed
- [ ] A login that should not have access is blocked server-side — n/a: no page or permission changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI change
- [ ] Manual updated — n/a: no UI change
- [ ] Translatable strings — n/a: no UI change
- [ ] Mobile viewport — n/a: no UI change
- [ ] Browser console clean — n/a: no UI change
- [ ] Network clean — n/a: no UI change

## 6. Regression

- [x] The pages nearest the change still work — `ups` still reads ok from the Pi on the new Worker; the test Pi's asset check passed
- [ ] Any shared file touched — n/a: none touched
- [ ] Nothing merged from `main` during `sync` was broken — n/a: no sync merge was needed

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [x] `README.md` still accurate
- [ ] **Release notes.** n/a: production STATUS_READ_TOKEN not set
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** — deploy times from `wrangler deployments list`, the old code by `git grep`, rows by query

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [x] Deployed to test: `deploy.mjs --env test` (`2cf38b50`) and the test Pi (`ceecef1a5`)
- [x] Smoke-tested on test — the Worker's own scheduled run, rows read back
- [ ] Timezone-sensitive behaviour proved — n/a: nothing derives a date
- [ ] Boundary or banding change — n/a: no threshold changed
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked — n/a: no public page changed

### Deploy safety

- [ ] Production project ref read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret exists in production — deferred: Lutan (`STATUS_READ_TOKEN`)

### Migration ordering — *skip if no migration*

- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Fresh backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated — test Pi `deploy-pi.sh --env test --ref 56b2f9f81`; test Worker `wrangler rollback --env test`; no migration

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Two streams deployed the test Worker 12 s apart on 2026-11-29 and the second silently replaced the first | accepted: recorded in the decision file, for the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: the proof is the Worker's own run and the mail log | — |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-30

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: no surface for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: no production change in this PR

Result: pass
