# Feature test plan

## Header

| | |
|---|---|
| Feature | `translation-bakeoff.mjs --reading` exits 0 after a successful read |
| Backlog item | `docs/backlog.md` → `#7fi4y` |
| Branch / worktree | `claude/bakeoff-exit-code` @ `C:\Development\Animal_Shelter_bakeoff-exit-code` |
| Dev server | n/a: a script, no page |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | 94049e0f6 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [ ] Cards affected identified — n/a: a command-line script; no card, no page, no admin or public surface
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

Scope: `scripts/translation-bakeoff.mjs` only. Each path (reading, full bake-off) is now a function returning its exit code, run once through `runMain`. Out of scope: `#u2bo6` itself, what the reading prints (unchanged), and the full production run (not run, by brief).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.**

```
=== gates: typecheck exited 0 after 143s
=== gates: lint exited 0 after 362s
=== gates: test exited 0 after 64s
=== gates: build exited 0 after 258s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` — n/a: no migration
- [ ] `--dry-run` — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: no migration
- [ ] Constraints harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — n/a: the reading writes nothing
- [ ] Create / edit / delete — n/a: read-only
- [ ] Empty state — n/a: the reading always groups an existing table; the full run's "no texts" exit is now a `return 1` and no longer falls through
- [x] Invalid input is rejected with a readable message, not a crash
- [ ] Boundary cases — n/a: no input values; the two exit paths are the boundary and both are covered above

Measured on dev, 2026-12-01: before the fix `--reading` printed its five rows then `ClientDestroyedError` and the libuv assertion, exit 127. After: the same five rows, no trace, exit 0. With `SUPABASE_ACCESS_TOKEN=sbp_deliberately_broken` in the shell: `database read refused (401)`, exit 1. With no production env file in the worktree: refused with exit 2.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a: no login, a local script | | | |

- [ ] Every login above tested — n/a: a script with no sign-in
- [ ] Blocked server-side — n/a: a script with no sign-in

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual — n/a: no user-facing change
- [ ] Translatable strings — n/a: no UI strings
- [ ] Mobile viewport — n/a: no page
- [ ] Browser console — n/a: no page
- [ ] Network — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Shared file loaded from a second page — n/a: no shared file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

Checked: `node scripts/check-script-exits.mjs --strict-widened` (clean) and eslint on the file. The full bake-off path was not run (eighty live model calls, and it would overwrite the managers' comparison); its body is unchanged apart from indentation and `exitWith(1)` → `return 1`.

## 7. Documentation

- [ ] Backlog item ticked — pending: production half of the proof; the worktree has no `.env.deploy.production` and copying it in was refused, so the planner ticks `#7fi4y` after one production `--reading` from the main checkout
- [ ] Decision file — n/a: one obvious cause (exitWith returns, so top-level code ran on past it), recorded in the commit message and PR
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a script only Claude and Lutan run; no shelter user, Admin or product administrator sees anything
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA at tip of main — n/a: a local script, not part of any deploy
- [ ] Deployed SHA matches — n/a: not deployed

### On the deployed build

- [ ] Deployed to test — n/a: not deployed
- [ ] Smoke-tested on test — n/a: not deployed
- [ ] Timezone — n/a: no dates computed
- [ ] Boundary edges — n/a: no band or threshold
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages — n/a: not deployed

### Deploy safety

- [ ] deploy ref line — n/a: not deployed
- [ ] strip-baked-env — n/a: not deployed
- [ ] New secret — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Both migration and code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position — n/a: a script not shipped to any host; revert the commit

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `--reading` fell through into the full run after `exitWith(0)` returned; the full run's "no texts" `exitWith(1)` had the same fall-through | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Run `node scripts/translation-bakeoff.mjs --reading --env production` and see exit 0 with no trace | main checkout (holds `.env.deploy.production`) |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the production reading in the table above

Manual verification by: pending: one production `--reading` run from the main checkout

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan file is in the PR's diff
- [ ] Handed to the production release manager — n/a: nothing ships to production

Result: pass
