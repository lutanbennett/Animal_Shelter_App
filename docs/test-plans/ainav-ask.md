# Feature test plan — ainav-ask

## Header

| | |
|---|---|
| Feature | The navigator asks "which of these do you mean?" and "either" widens the answer (#ainav t7) |
| Backlog item | `docs/backlog-tasks.json` → ainav t7 |
| Branch / worktree | `claude/ainav-ask` @ `C:\Development\Animal_Shelter_ainav-ask` |
| Dev server | http://localhost:3009 |
| PR | #2818 |
| Tested by / date | Claude / 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | `b416939b0` (plus the release note and this plan) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the next typed answer to the navigator's which-of-these question picks one option or, for "either/both/doesn't matter", shows all offered options
- [x] Files/areas touched listed — `src/lib/assistant/navigate.ts`, `navigate-catalogue.ts` (two queues gained words), `navigate.test.mjs`, `src/components/assistant/AssistantConversation.tsx`, en/th dictionaries, `src/lib/releases.ts`, `docs/backlog-tasks.json`, a decision file
- [x] Cards affected identified — none change: only options already filtered by the login's own catalogue are ever offered; Admin sees all as before; signed-out is unaffected (no assistant)
- [x] Anything explicitly **out of scope** written down — turning a financial year into the queue's filter (#2815's note); no model

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in, already up to date
- [x] `node scripts/gates.mjs` — four gates, all 0:

```
=== gates: typecheck exited 0 after 164s
=== gates: lint exited 0 after 520s
=== gates: test exited 0 after 172s
=== gates: build exited 0 after 409s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration and its checks — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path works end to end — driven as Admin on `/assistant`: "receipt attachments" asked "Which of these do you mean?" offering Payment slips to match and Receipts with missing files; "either" then showed both under "Here they all are"
- [ ] Data persists — n/a: nothing is saved; the navigator only opens pages
- [ ] Create / edit / delete — n/a: nothing is created, edited or deleted
- [ ] Empty state — n/a: no list; an unmatched sentence falls back to today's behaviour
- [x] Invalid input is rejected with a readable message, not a crash — an unrelated answer returns none and is handled as an ordinary sentence (unit-tested, English and Thai)
- [x] Boundary cases checked — one option is never a question; words shared by every option name none of them; "second one" no longer matches "one" as the first

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/assistant` | "receipt attachments" asks between the two queues; "either" shows both | pass (driven) |
| exactly `assistant` + `bills` | `/assistant` | the donation receipts queue is never offered; no question is asked | pass (driven): no question, no "Receipts with missing files", payment slips offered |
| signed out | `/assistant` | no assistant | n/a: unchanged |

- [x] Every login above tested — admin and the two-card login were driven on 3009
- [x] A login that should not have access is blocked server-side — the navigator opens pages only; each page's own card check is unchanged and the options come only from the login's catalogue

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav entry added
- [ ] Manual — n/a: no manual topic changed
- [x] Translatable strings go through the translation path — `navChoose` reworded and `navAll` added in en and th dictionaries; the Thai is unread by a Thai speaker (said in the release note)
- [ ] Mobile viewport — n/a: no layout change, the same bubble and list as before
- [ ] Browser console clean — n/a: not inspected in the driven run
- [ ] Network clean — n/a: no new requests

## 6. Regression

- [x] The pages nearest the change still work — `navigate.test.mjs` and `navigate-catalogue.test.mjs` pass (20 tests), and the full test gate is green
- [ ] Shared file touched from a second page — n/a: no shared nav or manual file touched
- [x] **Every fault leaves a test.** — not a fault fix; the new behaviour is tested in `src/lib/assistant/navigate.test.mjs` (ask, pick one, "either" widens, unrelated falls back, English and Thai)
- [x] Nothing merged from `main` during `sync` was broken by this branch — sync was a no-op

## 7. Documentation

- [x] Backlog item ticked — t7 is ticked in `docs/backlog-tasks.json` on this branch
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-26-navigator-asks.md`
- [ ] `README.md` still accurate — n/a: not affected
- [x] **Release notes.** — `unreleased` in `src/lib/releases.ts` gained a line for it
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned** — the proofs above were driven and the tests run

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager at deploy time
- [ ] Deployed SHA matches the tested SHA — deferred: release manager at deploy time
- [ ] Deployed to test and smoke-tested — deferred: release manager at deploy time
- [ ] Timezone-sensitive behaviour — n/a: no dates involved
- [ ] Deploy safety, migration ordering and rollback — n/a: no migration; additive code only, rollback is a normal redeploy

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | "second one" was read as the first because "one" was listed as an ordinal | fixed before commit |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-26

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at beyond what was driven

Manual verification by: n/a: nothing needs a person to look; the unread Thai wording is stated in the release note

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan file is in the PR
- [ ] Handed to the production release manager — n/a: handed over with the release

Result: pass
