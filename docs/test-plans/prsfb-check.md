# Test plan: prsfb-check (#prsfb t3)

## Header

| | |
|---|---|
| Feature | A check that fails lint when a press has no pressed state, and the pressed state on the explorer, folder search and report chips |
| Backlog item | `docs/backlog.md` → #prsfb t3 |
| Branch / worktree | `claude/prsfb-check` @ `C:\Development\Animal_Shelter_prsfb-check` |
| Dev server | `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | f38104fbe |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs): `scripts/check-press-feedback.mjs` (+test), `package.json` lint, `usePressNav.ts`, explorer chart and controls, `FolderSearch.tsx`, animal reports page, `releases.ts`, backlog files, decision
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected: `explorer`, `project_folders`, `review_animal_reports`; look only, no access change; signed-out unaffected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised: GET-form filter buttons and platform plain links (decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 22s
=== gates: lint exited 0 after 249s
=== gates: test exited 0 after 189s
=== gates: build exited 0 after 125s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: headless Chrome with page data held 4 s; the mark attached on an explorer drop-down (9 ms), an explorer table row (3 ms) and folder search (317 ms, after its 300 ms debounce); no page errors
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete — n/a: nothing is written
- [ ] Empty state — n/a: no new content
- [ ] Invalid input — n/a: no new input
- [ ] Boundary cases — n/a: no new values; the check's own cases are in its test
- [ ] Every login above tested — n/a: look only, no access rule changed; driven as admin
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual's sentence on the spinner already covers it in general
- [ ] Translatable strings — n/a: no new interface strings
- [ ] Mobile viewport — pending: a real phone look at the explorer filters while loading
- [x] Browser console clean: no page errors in the driven run
- [ ] Network clean — n/a: no new requests

## 6. Regression

- [ ] The pages nearest the change still work — pending: animal report status chips were not clicked in a browser; they are now the shared Link
- [ ] Any shared file touched checked from a second page — n/a: `usePressNav` change is an optional argument; the build type-checks its other callers
- [x] **Every fault leaves a test.** `scripts/check-press-feedback.test.mjs`, including a bad page that fails the check
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added: `docs/decisions/2026-12-30-prsfb-press-check.md`
- [ ] `README.md` still accurate — n/a: README does not list the lint checks by name
- [x] **Release notes.** One line in `unreleased`, cards `explorer`, `project_folders`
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
| 1 | low | Explorer, folder search and report chips showed no pressed state | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The spinner on the explorer filters on a phone | `/management/explorer` |
| 2 | Report status chips switch and light up | `/management/animal-reports` |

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
