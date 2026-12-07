# Feature test plan

## Header

| | |
|---|---|
| Feature | Two operator records now say what a reading proves: which box `/api/version` answers for, and that any stream's merge moves `main` |
| Backlog item | `docs/backlog.md` → `#pivrs`, `#mwind` |
| Branch / worktree | `claude/instrument-record-fix` @ `C:\Development\Animal_Shelter_instrument-record-fix` |
| Dev server | n/a: documentation only, nothing is served |
| PR | opened with this plan |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | 8585ce933 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: two decision files (2026-10-02 version endpoint, 2026-12-06 deploy re-check), the 0.54.0 release record, `docs/backlog.md`, this plan
- [ ] Cards affected identified — n/a: documentation only, no card or activity changes
- [x] Anything explicitly **out of scope** written down: the endpoint, `deploy.mjs` and every deploy are untouched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, run with `--all` (without it all four are skipped for a docs-only diff), output below

```
=== gates: typecheck exited 0 after 125s
=== gates: lint exited 0 after 216s
=== gates: test exited 0 after 105s
=== gates: build exited 0 after 448s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Every line — n/a: no migration

## 4. Functional checks

- [x] The statements written are true, established by reading the code: `worker/origin.mjs` and `worker/index.mjs` pass `/api/version` to the Pi and stamp `x-lanna-served-by`; the Worker renders it itself only when the Pi does not answer (`docs/decisions/2026-11-12-worker-serves-the-website-not-the-app.md`)
- [x] The process-listing command written into the decision file was run and executes (0 matches, no deploy running then)
- [ ] Deployments API reading — n/a: no deploy is in scope; the claim rests on the 0.54.0 record's own measured reading (deployment 4b685e67, version 7d8458ac)
- [ ] Data persists, create/edit/delete, empty state, invalid input, boundaries — n/a: no code changed

### Role access matrix

- [ ] Every login above tested — n/a: no access surface
- [ ] A login that should not have access is blocked server-side — n/a: no access surface

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: operator records, not shelter user guidance
- [ ] Translatable strings — n/a: no app strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no page involved
- [ ] Network clean — n/a: no request changes

## 6. Regression

- [x] The pages nearest the change still work: none are served from these files; the backlog checks pass
- [ ] Any shared file touched checked from a second page — n/a: no app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch: it brought one backlog line, and gates ran after it

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [ ] Non-obvious design choices added as a new file — n/a: the change edits existing records; where the proof write-up lives is explained in the PR
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: operator tooling; no shelter user would notice
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decision files were measured or read from code, see section 4

## 8. Pre-production gate

- [ ] Tested build, deployed build, deploy safety and migration ordering — n/a: documentation only, nothing is deployed
- [x] Rollback position stated: revert the PR; nothing deployed and no schema

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `docs/release-procedure.md` shows the main checkout path with its backslashes lost in the "second cause" paragraph | accepted: outside this change, noted in the PR |

## Left for manual verification

Nothing: no surface a person needs to look at.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: documentation only, nothing is rendered or run by a user

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass with accepted defects

Release manager acknowledgement: n/a: documentation only
