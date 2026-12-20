# Feature test plan

## Header

| | |
|---|---|
| Feature | Follow-up: thinking really off on Cloudflare, one retry of a slow step, vaccination and move wording, real neurons |
| Backlog item | `docs/backlog.md` → #z04wr t19 (done), new tasks t20, t21 |
| Branch / worktree | `claude/assistant-on-cloudflare` @ `C:\Development\Animal_Shelter_assistant-on-cloudflare` |
| Dev server | `http://localhost:3002` |
| PR | see the PR |
| Tested by / date | Claude, 2026-12-20 |
| Carries a migration? | no |
| Tested at SHA | e3d97b661 |

## 1. Scope and risk

- [x] Change is described in one sentence (follow-up): thinking and token room become settings, a death needs a sentence that says so, an own daily limit and a used-up state with a notice, all inert until the key exists
- [x] Files touched: `src/lib/assistant/{llm,llm-openai,interpret,model-wait,daily-limit}.ts`, `src/app/assistant/interpret.ts`, `AssistantConversation.tsx`, both dictionaries, `runtime-config.mjs`, `.env.example`, two scripts, docs
- [x] Cards affected: none changed; `assistant.ask` still gates the call; Admin and signed-out unaffected
- [x] Out of scope: creating the key, any migration, production deploy, privacy text (belongs to the switching-on task)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged, already up to date
- [x] `node scripts/gates.mjs` gate line, from my run:

```
=== gates: typecheck exited 0 after 22s
=== gates: lint exited 0 after 104s
=== gates: test exited 0 after 76s
=== gates: build exited 0 after 73s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable file — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: `scripts/assistant-cloudflare-proof.mjs --rest`, 15 sentences x 3 through the real `interpretSentence()` against the REST address: 33 of 45 right, 2,344 neurons (decision file, follow-up section)
- [x] Data persists — on dev the keyword reader's weight was recorded and shown after the used-up answer
- [ ] Create / edit / delete — n/a: no records of its own
- [ ] Empty state — n/a: no list
- [x] Invalid input: a 429 with Cloudflare's body, a plain 429, a thinking value that is not low/medium/high — unit tests
- [x] Boundary cases: UTC midnight turnover, no budget set, token ceiling 4096 — unit tests

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | none | no card or access change | n/a |

- [ ] Every login tested — n/a: no card or access rule changed
- [ ] A login that should not have access is blocked — n/a: no card or access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual — n/a: nothing users can use changes until the key is in place; the manual line belongs to the switching-on task
- [ ] Translatable strings — n/a: no new user text; the prompt Thai example is for the model
- [ ] Mobile viewport — n/a: no screen changed in this follow-up
- [ ] Browser console clean — pending: not read in the driven run
- [ ] Network clean — pending: not read in the driven run

## 6. Regression

- [x] Nearest code: the 84 assistant unit tests all pass, including the earlier 40
- [x] Shared files: `llm.ts` and the adapter are used by the existing 40 assistant tests, all pass
- [x] Every fault leaves a test: `llm-openai.test.mjs` (what is sent to Cloudflare and to another server, retry, capacity, neurons), `interpret.test.mjs` (hospital guard, prompt wording)
- [x] Nothing merged from main was broken: sync was already up to date

## 7. Documentation

- [ ] Backlog item ticked — n/a: #z04wr has other open tasks; t19 is ticked in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-20-assistant-on-cloudflare.md`
- [ ] README — n/a: no README text covers the assistant's model
- [ ] **Release notes.** n/a: waits for the key; the note belongs to the task that switches it on
- [x] Commit messages say why
- [x] Claims were measured (the planner measured the ignored setting; the proof run measured the fix): speeds, tokens and the death misread come from the proof run; the 4006 guess was corrected to 3036 from Cloudflare's errors page

## 8. Pre-production gate

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA — deferred: release manager
- [ ] Deployed to test — deferred: the switching-on task
- [ ] Smoke-tested on test — deferred: the switching-on task
- [ ] Timezone — n/a: the only clock is UTC by design and a unit test crosses midnight
- [ ] Boundary assertions — n/a: the limit is a single threshold, tested either side
- [ ] Evidence unedited — n/a: gates block above is the run's own output
- [ ] Public pages — n/a: no public page touched
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secret exists in production — deferred: the key task, t20
- [ ] Contains migration and reader — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — deferred: release manager; unsetting the key returns every environment to the keyword reader

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | Thinking was not off through the real address; vaccination sentences gave no draft or a hospital draft | fixed |
| 2 | medium | Plain model still unreliable on 4 of 15 sentences (hospital, Thai vaccination, move, Thai death) | accepted: a wrong answer is a card the person confirms or the keyword reader; thinking-on not measured |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

- [ ] The manual list above is empty — n/a: nothing for a person to look at before the key exists

Manual verification by: n/a: nothing for a person to look at before the key exists

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the production release manager — n/a: not a release cut

Result: pass with accepted defects
