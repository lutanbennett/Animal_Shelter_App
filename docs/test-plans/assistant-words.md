# Feature test plan: assistant-words

## Header

| | |
|---|---|
| Feature | Fix the home-page assistant's sentence misses; reword its prompt |
| Backlog item | `docs/backlog.md` → #snmis t1, #askwd t1 |
| Branch / worktree | `claude/assistant-words` @ `C:\Development\Animal_Shelter_assistant-words` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3010` |
| PR | opened after this plan |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | 462c98248 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (`src/lib/assistant/` routing, the three prompt strings, `src/lib/releases.ts`)
- [x] Cards affected identified: none changes what it opens; the routing only ranks pages the login's cards already open
- [x] Anything explicitly **out of scope** written down: the AI model path, the blood report loading, project folders

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0`:

```
=== gates: typecheck exited 0 after 115s
=== gates: lint exited 0 after 293s
=== gates: test exited 0 after 388s
=== gates: build exited 0 after 467s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: all 40 kept sentences reach their expected place through the same order the home page uses (`navigate-sentences.test.mjs`)
- [ ] Data persists — n/a: nothing is saved by routing or a placeholder
- [ ] Create / edit / delete — n/a: none
- [ ] Empty state — n/a: none
- [ ] Invalid input — n/a: an unmatched sentence still returns "none", covered by `navigate.test.mjs`
- [x] Boundary cases checked: a booking that names an animal and mentions a bill or "when ... visit" still reaches the booking card

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin (in the test) | every page | 40/40 | pass |

- [ ] Every login above tested — n/a: no access rule changed; the catalogue is still filtered by the login's cards (`navigate-catalogue.test.mjs`)
- [ ] Blocked server-side — n/a: no page or action added

## 5. Cross-cutting

- [ ] Nav entry — n/a: none added
- [ ] Manual updated — n/a: the manual does not quote the prompt or these sentences
- [x] Translatable strings go through the translation path: all three dictionaries changed (the Thai and Lao are not checked by a speaker)
- [x] Mobile viewport (375px): driven in headless Chrome as Admin; `/assistant` showed "What are we working on?" with no sideways overflow, and the two sentences opened `/bills/new` and `/upcoming-visits`
- [x] Browser console: no page errors; the only console errors were 404s, and the dev server log shows them as `/api/pi-status`, which is not this change
- [ ] Network clean — n/a: no request added or changed

## 6. Regression

- [x] The pages nearest the change still work: the assistant unit tests (113) pass, including the parser and navigator tests
- [ ] Any shared file checked from a second page — n/a: only one added line in `releases.ts` and one string per dictionary; build passes
- [x] **Every fault leaves a test.** `src/lib/assistant/navigate-sentences.test.mjs`, floor raised to en 22, th 18
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Design choices in `docs/decisions/2026-12-31-assistant-words.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: the scores are the test's own output

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no dates involved
- [ ] Boundary or banding — n/a: no threshold changed
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Deploy project ref read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback position: redeploy the previous ref; no schema or data change

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The box on the home page shows the new wording (the assistant page was driven; the home page uses the same component) | Home page |
| 2 | The Thai and Lao wording read naturally | Same box, in Thai and Lao |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, or is marked pending above
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked — pending: the two rows above

Manual verification by: pending: the home page box, and the Thai and Lao wording by a speaker

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's own files
- [ ] Handed to the production release manager — pending: release time

Result: pass
