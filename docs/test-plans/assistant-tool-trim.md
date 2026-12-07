# Feature test plan: assistant-tool-trim

## Header

| | |
|---|---|
| Feature | Assistant: model thinking off (the tool trim was built, measured and removed) |
| Backlog item | `docs/backlog.md` → `#ttrim` |
| Branch / worktree | `claude/assistant-tool-trim` @ `C:\Development\Animal_Shelter_assistant-tool-trim` |
| Dev server | not started |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | 8f777a283 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the OpenAI-compatible adapter sends `reasoning_effort: "none"`. The item asked for fewer tools; Lutan chose this instead after the measurement
- [x] Files/areas touched listed: `src/lib/assistant/llm-openai.ts` and its test; docs
- [x] Cards affected identified: none; `interpret.ts` and its permission filter are identical to `main`
- [x] Anything explicitly **out of scope** written down: steps still over 20 s with thinking off (filed separately)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` passes

```
=== gates: typecheck exited 0 after 7s
=== gates: lint exited 0 after 79s
=== gates: test exited 0 after 54s
=== gates: build exited 0 after 55s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: the app's own request with the setting added, sent to `qwen3:8b`, chose the right tool in 14 s (323 s and no tool with thinking on)
- [ ] Data persists — n/a: nothing is stored
- [ ] Create / edit / delete — n/a: no records touched
- [ ] Empty state — n/a: no UI
- [ ] Invalid input is rejected — n/a: no new input
- [x] Boundary cases checked: 15 sentences, one per action, against the real model; two were not the expected result with all tools (see the decision file)
- [ ] Every login above tested — n/a: no permission or page changes
- [ ] A login that should not have access is blocked server-side — n/a: the permission filter is unchanged from `main`

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual updated — n/a: nothing a user does differently
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI; a browser cannot show this without a model
- [ ] Network clean — n/a: no page changes

## 6. Regression

- [x] The nearest code still works: the assistant tests pass in the gates run
- [ ] Shared file checked from a second page — n/a: no shared UI file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates ran after the sync)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added in `docs/decisions/2026-12-07-fewer-tools-per-call.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: not tried on any deployed environment and many steps still exceed the cap, so no user-visible improvement can be promised
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured; the prompt-reuse cause is labelled likely, not proven

## 8. Pre-production gate

- [ ] Tested SHA and deployed SHA match — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Timezone and boundary behaviour — n/a: no date or threshold logic
- [ ] Public pages re-checked — n/a: not touched
- [ ] Deploy safety lines read — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [x] Rollback position stated: revert the commit; no schema involved

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | Model thinking left on: no tool chosen in 323 s | fixed |
| 2 | medium | Many steps still over the 20 s cap on CPU; one vaccination read as a death draft | deferred to backlog |

## Left for manual verification

Nothing.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: no surface for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: the next release
