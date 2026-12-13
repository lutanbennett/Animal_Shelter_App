# Feature test plan

## Header

| | |
|---|---|
| Feature | A read-only check that asks Drive whether every stored Drive id still resolves |
| Backlog item | `docs/backlog.md` → `#drvid` (t1; t3, the production run, stays open; t2 is the admin page) |
| Branch / worktree | `claude/drive-id-check` @ `C:\Development\Animal_Shelter_drive-id-check` |
| Dev server | not used: a script, no app surface |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-13 |
| Carries a migration? | no |
| Tested at SHA | 946d41d73 |

## 1. Scope and risk

- [x] Change is one sentence: a script that names every stored Drive id that no longer resolves, as `#drvid` asked
- [x] Files touched: `scripts/check-drive-ids.mjs`, `scripts/lib/drive-id-check.mjs`, `scripts/drive-id-check.test.mjs`, `docs/`
- [ ] Cards affected — n/a: no app code and no access rule changes
- [x] Out of scope: the production run (planner), and fixing any dangling id

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`

```
=== gates: typecheck exited 0 after 123s
=== gates: lint exited 0 after 357s
=== gates: test exited 0 after 195s
=== gates: build exited 0 after 482s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: `--env dev`, every shelter: 238 resolve, 8 gone (all `zz-fixture-*` rows), 11 could not ask, exit 1
- [ ] Data persists — n/a: the script writes nothing
- [ ] Create / edit / delete — n/a: the script writes nothing
- [ ] Empty state — n/a: no UI surface
- [x] Invalid input: a missing `--env` and an unknown `--shelter` stop with a message and exit 2
- [x] Boundary cases: repeats, batches over 100, rate limits, a thrown or silent batch (`scripts/drive-id-check.test.mjs`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | a command-line script | no app login involved | not applicable |

- [ ] Every login above tested — n/a: no app surface
- [ ] Blocked server-side — n/a: no route added

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual — n/a: not a user feature
- [ ] Translatable strings — n/a: script output only
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no page

## 6. Regression

- [ ] Nearest pages — n/a: no app code changed
- [ ] Shared files — n/a: none touched; the existing libs are only imported
- [x] Nothing merged from `main` during `sync` was broken (docs only came in)

## 7. Documentation

- [ ] Backlog item ticked — n/a: stays open for the production run; t1 ticked and t3 added in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-13-drive-id-check.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: an instrument, not a change to the app
- [x] Commit messages say why
- [x] Claims were measured: the dev figures come from the run above

## 8. Pre-production gate

- [ ] Tested build and deploy checks — n/a: a script run from the PC, nothing is deployed
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — n/a: reverting the PR removes the script; it writes nothing
- [ ] Production run of the script — deferred: planner (`#drvid` t3)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none in the script | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-13

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: a command-line script with nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass

Release manager acknowledgement: n/a: nothing deploys
