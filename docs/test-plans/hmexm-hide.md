# Feature test plan

## Header

| | |
|---|---|
| Feature | Hide the assistant's example list on the Home page |
| Backlog item | `docs/backlog.md` → `#hmexm` t1 |
| Branch / worktree | `claude/hmexm-hide` @ `C:\Development\Animal_Shelter_hmexm-hide` |
| Dev server | `http://localhost:3003` (`scripts/dev-assistant-model.mjs --dev`) |
| PR | opened from this commit |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | c0e6e4874 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: Home no longer draws the "Try something like" list; typing box and answers unchanged.
- [x] Files/areas touched listed: `src/components/assistant/AssistantConversation.tsx` (new `showExamples` prop, default on), `src/app/home/AdminHome.tsx`, a new test, `src/lib/releases.ts`, backlog files.
- [x] Cards affected identified: none. Home with the assistant is Admin's page (outside the card system); the panel and `/assistant` are unchanged.
- [x] Out of scope: no wording or dictionary change (`tryTitle` is still used by the panel and `/assistant`).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 243s
=== gates: lint exited 0 after 332s
=== gates: test exited 0 after 208s
=== gates: build exited 0 after 331s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [x] Happy path: driven headless Chrome, signed in as Admin, on `/home` typed "who is due for vaccination this week", pressed Send, and got the due list
- [ ] Data persists — n/a: nothing is saved by this change
- [ ] Create / edit / delete — n/a: none in this change
- [x] Empty state: Home before a question shows the heading, typing box and Send, no examples
- [ ] Invalid input — n/a: input handling unchanged
- [ ] Boundary cases — n/a: no values or dates involved

Driven run output:

```
HOME examples: 0 boxes: 1
HOME examples after: 0
ASSISTANT PAGE examples: 1
PANEL on home, examples in dialog: 1 on page: 1
```

(`on page: 1` in the last line is the dialog's own list; Home's has none.)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/home`, panel, `/assistant` | no examples on Home; examples in the other two | as expected |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe the example list on Home
- [ ] Translatable strings — n/a: no string added or removed
- [ ] Mobile viewport — n/a: a block is removed, nothing added or moved
- [ ] Browser console clean — n/a: not captured in the driven run
- [ ] Network clean — n/a: no request added; the dev server log showed only `/api/pi-status` 404, which this change does not touch

## 6. Regression

- [x] Nearest pages checked: `/home`, `/assistant`, the header's assistant panel
- [x] Shared component checked from the other two places it is drawn, by loading them
- [ ] Every fault leaves a test — n/a: no fault fixed; `src/components/assistant/assistant-home-no-examples.test.mjs` fails if the examples come back on Home
- [x] Nothing merged from `main` during `sync` was broken by this branch (the merge touched only backlog files)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch; its story left `backlog-tasks.json` and `backlog-names.json`
- [ ] Decision file — n/a: a one-prop change, no design choice beyond the brief
- [x] `README.md` still accurate
- [x] **Release notes.** Admin-only line added to `unreleased`
- [x] Commit messages say why, not just what
- [ ] Claims in commit messages and decisions were measured — n/a: no technical claim made

## 8. Pre-production gate

- [ ] Tested SHA recorded and tip of `main` — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic
- [ ] Banding edges — n/a: no boundary change
- [ ] Evidence is unedited output — n/a: see section 4
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy target line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position — n/a: code only, ordinary rebuild rollback

## Defects found

| # | Severity | What | Status |
|---|---|---|---|

## Left for manual verification

Nothing: the driven check covered all three places.

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.6)  Date: 2026-12-27

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: the manual list is empty

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: linked in the PR body
- [ ] Handed to the production release manager — n/a: handover happens at release time

Result: pass

Release manager acknowledgement: pending: release
