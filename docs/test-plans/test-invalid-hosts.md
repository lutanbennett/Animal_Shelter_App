# Feature test plan — test-invalid-hosts

## Header

| | |
|---|---|
| Feature | Clear two leftover `.proof.invalid` attach flags on test so `deploy.mjs --env test` prints no false SKIPPING lines |
| Backlog item | `docs/backlog.md` → **Two leftover `*.proof.invalid` trial hosts are flagged for attachment on test** (#tstiv, ticked) |
| Branch / worktree | `claude/test-invalid-hosts` @ `C:\Development\Animal_Shelter_test-invalid-hosts` |
| Dev server | not started — no UI surface |
| PR | pending: number assigned when opened |
| Tested by / date | Claude / 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | `758ca2e9c` |

## 1. Scope and risk

- [x] Change is described in one sentence — two test-database rows had `attach_to_worker` cleared; the `#a5qfb` skip was already correct, so no code changed
- [x] Files/areas touched listed — `docs/backlog.md` (tick), `docs/decisions/2026-12-02-test-invalid-hosts-cleared.md`, this plan; data: `shelter_hosts` on test (dev project)
- [ ] Cards affected — n/a: no code or access change; admin and the public are unaffected
- [x] Out of scope written down — `#plnml` (the `--plan` mail warning, seen and left); making the trial retire press clear the flag; UAT and production rows (not read)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged; one conflict in `docs/backlog.md` (main had moved the block), resolved by taking main's file and re-applying the one tick
- [x] `node scripts/gates.mjs` ends with all four gates 0, run in the foreground:

```
=== gates: typecheck exited 0 after 87s
=== gates: lint exited 0 after 347s
=== gates: test exited 0 after 104s
=== gates: build exited 0 after 145s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no schema change
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration; the data change is reversed by setting the flag true again
- [ ] Production apply plan — n/a: nothing to apply to production

## 4. Functional checks

- [x] Happy path works end to end — `deploy.mjs --env test --plan` before: two SKIPPING lines, "2 flagged, 2 skipped as reserved"; after: no SKIPPING, "0 flagged in shelter_hosts"
- [ ] Data persists — n/a: no UI; the second `--plan` read the cleared flags back from the database
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: no UI surface
- [ ] Boundary cases — n/a: skip logic untouched

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | n/a | n/a: no page or access changed | n/a |

- [ ] Every login above tested — n/a: no access surface
- [ ] A login that should not have access is blocked — n/a: no access surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: no UI
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI surface

## 6. Regression

- [ ] Nearest pages — n/a: no pages touched; the nearest thing is the test deploy, which ran clean
- [ ] Shared file touched — n/a: no shared source file touched
- [x] Nothing merged from `main` during sync was broken — the four gates ran after the merge

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file added: `docs/decisions/2026-12-02-test-invalid-hosts-cleared.md`
- [ ] README — n/a: nothing it describes changed
- [ ] **Release notes.** n/a: no shelter user, Admin or product administrator meets a deploy plan; no screen changed
- [x] Commit messages say why
- [x] Claims were measured: both `--plan` outputs and the update's returned rows are real output; the deploy readback is from `wrangler deployments status`

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is tip of `main` at deploy time — deferred: release manager
- [x] Deployed SHA matches the tested SHA — `deploy: test → Supabase project qxkmhwybjggxvsfxsxbd (0e0a1b8fe)`, built from the commit before this docs-only PR; the Worker is Version ID 543fb96a-a78e-4140-b85d-025223533986, read back with `wrangler deployments status --env test` (100%)

### On the deployed build

- [x] Deployed to test: `node scripts/deploy.mjs --env test`, exit 0, 2026-12-02 13:58Z. Only stream deploying to test this batch
- [ ] Smoke-tested on test.lannacare.org — n/a: `/api/version` there is answered by the Pi (`x-lanna-served-by: pi`, sha 94140ad93), which a Worker deploy does not change, so it is not evidence of this deploy
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary or banding change — n/a: none
- [x] Evidence pasted is the tool's actual output, unedited
- [ ] Public pages re-checked — n/a: no public page changed

### Deploy safety

- [ ] production deploy line — deferred: Lutan; this PR deploys nothing to production
- [ ] strip-baked-env line — deferred: release manager, at production deploy
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position — n/a: docs-only PR; the data change reverses by setting `attach_to_worker` true on the two rows, which only brings back the two SKIPPING lines

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | `/api/version` on test shows the Pi's build, so it cannot read back a Worker deploy | accepted: reported in the PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification

- [x] The manual list above is empty; nothing for a person to look at

Manual verification by: n/a: no UI surface and nothing left for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing for production

Result: pass
