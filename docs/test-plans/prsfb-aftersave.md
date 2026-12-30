# Test plan: prsfb-aftersave (spinner on the move after a save)

## Header

| | |
|---|---|
| Feature | A spinner from the answer to a save until the next page shows; the check now requires it |
| Backlog item | `docs/backlog.md` → #prsfb (closed); Lutan 2026-12-30: "Yes after save as well" |
| Branch / worktree | `claude/prsfb-check` @ `C:\Development\Animal_Shelter_prsfb-check` |
| Dev server | `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | bb364d9ff |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs): `MoveAfterSave.tsx`, root layout, 29 forms, the check, manual, release note, decision
- [x] Cards affected identified: every card with a form that moves on after saving; look only, no access change; signed-out unaffected
- [x] Anything explicitly **out of scope** written down: GET-form filter buttons

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 17s
=== gates: lint exited 0 after 235s
=== gates: test exited 0 after 98s
=== gates: build exited 0 after 99s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: headless Chrome, add an ingredient with page data held 4 s; the spinner showed after the pop-up closed, left when the new page arrived; screenshot looked at; no page errors
- [x] Data persists: the save landed on the new ingredient's own page
- [ ] Create / edit / delete — n/a: saves are unchanged; only the move after them; one create driven
- [ ] Empty state — n/a: no new content
- [ ] Invalid input — n/a: no new input
- [ ] Boundary cases — n/a: no new values; the check's own cases are in its test
- [ ] Every login above tested — n/a: look only, no access rule changed; driven as admin
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — pending: one sentence added; not viewed on `/manual`
- [ ] Translatable strings — n/a: no new interface strings
- [ ] Mobile viewport — pending: a real phone look at the spinner's place
- [x] Browser console clean: no page errors in the driven run
- [ ] Network clean — n/a: no new requests

## 6. Regression

- [ ] The pages nearest the change still work — pending: the other 28 forms were type-checked and linted, not pressed
- [x] Any shared file touched checked from a second page: the root layout, by the diets page and sign-in
- [ ] **Every fault leaves a test.** — n/a: no fault fixed; `check-press-feedback.mjs` now fails a new after-save `router.push`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: #prsfb was closed by PR 2981
- [x] Non-obvious design choices added: `docs/decisions/2026-12-30-prsfb-press-check.md`
- [ ] `README.md` still accurate — n/a: README does not list the lint checks by name
- [x] **Release notes.** One untagged line in `unreleased`
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates
- [ ] Boundary or banding assertions — n/a: no thresholds
- [ ] Evidence is unedited tool output — n/a: no deployed-build evidence
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy target ref line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering and backups — n/a: no migration
- [ ] Rollback position — n/a: code only, the previous SHA reverts it

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The move after a save showed nothing once the form had closed | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The spinner's place and look on a phone, after saving something | any add form |
| 2 | The new manual sentence | `/manual` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the two rows above

Manual verification by: pending: the two rows in Left for manual verification

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR body links this file
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
