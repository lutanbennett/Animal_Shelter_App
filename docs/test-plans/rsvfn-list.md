# Test plan: `worktree.mjs list` tells finished, ran and unopened streams apart

## Header

| | |
|---|---|
| Feature | `list` labels a stream `finished`, `ran (…)` or `reserved`; clean-streams runs its own `--state all` query |
| Backlog item | `docs/backlog.md` → `#rsvfn` |
| Branch / worktree | `claude/rsvfn-list` @ `C:\Development\Animal_Shelter_rsvfn-list` |
| Dev server | not started: no page changes |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-17 |
| Carries a migration? | no |
| Tested at SHA | a606ed11f |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `scripts/worktree.mjs`, `.claude/skills/clean-streams/SKILL.md`, docs
- [ ] Cards affected identified — n/a: a developer script, no card or app behaviour changes
- [x] Anything explicitly **out of scope** written down: `done`, `streams` and `here` are unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ran; lint and test exited 0, typecheck and build were skipped by the script (no TypeScript, nothing next build reads):

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 190s
=== gates: test exited 0 after 85s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [x] Happy path: run on the live folders, the six merged batch folders read `finished` and `merged (PR #2456` to `#2461) - 'done' clears it`
- [ ] Data persists — n/a: the script only reads
- [ ] Create / edit / delete — n/a: the script only reads
- [x] Other states: a throwaway worktree with a brief read `reserved`, then `ran (no PR)` once a transcript newer than the brief existed; both fixtures were removed
- [ ] Invalid input — n/a: `list` takes no input
- [ ] Boundary cases — n/a: the unavailable-gh path was read, not run; it prints a warning and labels without PR facts

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | unchanged | not run |
| signed out | nothing new | unchanged | not run |

- [ ] Every login above tested — n/a: no app code changes
- [ ] A login that should not have access is blocked server-side — n/a: no app code changes

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual updated — n/a: developer tooling, not in the shelter's manual
- [ ] Translatable strings — n/a: no app strings
- [ ] Mobile viewport — n/a: no page
- [ ] Browser console — n/a: no page
- [ ] Network — n/a: no page

## 6. Regression

- [x] `list` still prints HELD rows, husk-free output and the legend on this machine
- [ ] Shared file checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken: already up to date

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file added: `docs/decisions/2026-12-17-worktree-list-finished-ran-reserved.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a developer script and a skill file; no shelter user or Admin sees either
- [x] Commit messages say why
- [x] Claims were measured: the transcript folders and labels were read on this machine

## 8. Pre-production gate

- [ ] All of section 8 — n/a: nothing here is deployed

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-17

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: a script's terminal output, checked by running it

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed in the PR
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass

Release manager acknowledgement: n/a: nothing deploys
