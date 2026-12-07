# Feature test plan

## Header

| | |
|---|---|
| Feature | Google AI Plus opportunities, an investigation document |
| Backlog item | `docs/backlog.md` → `#gaift` |
| Branch / worktree | `claude/google-ai-opportunities` @ `C:\Development\Animal_Shelter_google-ai-opportunities` |
| Dev server | none: no code |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | the PR head |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a short document splitting Google AI Plus ideas into ones needing attention and ones needing permission
- [x] Files/areas touched listed: `docs/google-ai-opportunities.md`, a decision file, this plan, the `#gaift` line in `docs/backlog.md`
- [x] Cards affected identified: none; admin and the public are unaffected
- [x] Anything explicitly **out of scope** written down: no code, no model call, no purchase, no change to the vendor check

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [ ] `node scripts/gates.mjs` ends with every gate at `0` — n/a: only documents changed, so the script skipped all four; its last line is below

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Proof from the item: every idea in the document is numbered A (attention) or B (permission); read back one by one
- [ ] Happy path, persistence, create/edit/delete, empty state, invalid input, boundaries — n/a: no code and no UI

### Role access matrix

- [ ] Every login tested — n/a: no page, action or permission changed
- [ ] Unauthorised access blocked server-side — n/a: no page, action or permission changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page added
- [ ] Manual updated — n/a: nothing in the app changed
- [ ] Translatable strings — n/a: no app strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [ ] Nearby pages — n/a: documentation only
- [ ] Shared files checked from a second page — n/a: no shared code file touched
- [ ] Nothing merged from `main` was broken — n/a: sync said already up to date

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Design choices added in `docs/decisions/2026-12-07-google-ai-opportunities.md`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [ ] **Release notes.** — n/a: an investigation document; nothing ships
- [x] Commit messages say why, not just what
- [x] Claims were measured or their source named; what was not run or not established is listed in the decision file

## 8. Pre-production gate

- [ ] Tested build, deploy, smoke test, timezone, caching, deploy safety — n/a: documentation only, nothing to deploy
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position — n/a: reverting the commit removes the documents; nothing runs

## Defects found

None.

## Left for manual verification

Nothing: there is no screen to look at.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: no UI or behaviour to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR itself
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass

Release manager acknowledgement: n/a: nothing deploys
