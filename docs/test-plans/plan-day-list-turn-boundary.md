# Feature test plan — plan-day-list-turn-boundary

## Header

| | |
|---|---|
| Feature | Make the plan-day list a hard turn boundary, so paperwork cannot precede the streams |
| Backlog item | `docs/backlog.md` → none: a process correction asked for directly by Lutan, 2026-12-01 |
| Branch / worktree | `claude/plan-day-list-turn-boundary` @ `C:\Development\Animal_Shelter_plan-day-list-turn-boundary` |
| Dev server | `n/a: no runtime surface — the only changed file is a skill instruction read by Claude` |
| PR | #1963 |
| Tested by / date | Claude (planner session), 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | `043e12a93` — the commit carrying the change; the gates above ran on the tree that became it. A later commit editing only this plan does not change what was tested |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — *`.claude/skills/plan-day/SKILL.md` step (d) now ends the planner's turn, and step (e) is explicitly a later turn.* Asked for by Lutan in these words, 2026-12-01: *"Why are you doing maintenance and paperwork before giving me my streams, we seem to be regressing badly with process"*, then *"Make the change and then give me the streams"*
- [x] Files/areas touched listed — **one file: `.claude/skills/plan-day/SKILL.md`** (19 insertions, 6 deletions). No routes, no `worker/`, no `supabase/migrations/`, no shared libs, no `src/`
- [x] Cards affected identified — **none.** The file is an instruction read by a Claude session; it grants and denies nothing, decides no page access and is executed by no code. Admin and the signed-out public are unaffected. (Analysis is by card per `CLAUDE.md`; here the honest answer is that no card is in scope at all)
- [x] Anything explicitly **out of scope** written down — the `## THE ONE RULE` heading and its 2026-11-08 history are left exactly as they are; the three other places the sequence is referenced (lines 21, 151, 341) are unchanged and still correct; **no other rule was reworded, and nothing was cut.** See *Defects* for the one thing this knowingly does not satisfy

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date; branch pushed)
- [x] `node scripts/gates.mjs` ends with the four-gate line, every exit code `0`:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 42s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 178s
=== gates: test — npm test
=== gates: test exited 0 after 43s
=== gates: build — npm run build
=== gates: build exited 0 after 205s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — `n/a: not yet — the PR does not exist at this commit`

## 3. Schema and data

- [ ] Whole section — `n/a: no migration in this PR; nothing under supabase/migrations/ is touched`

## 4. Functional checks

- [ ] Happy path works end to end — `n/a: no runtime behaviour; the changed file is an instruction read by a session, not code any user or test can exercise`
- [ ] Data persists — `n/a: nothing is written`
- [ ] Create / edit / delete all exercised — `n/a: no such operations`
- [ ] Empty state renders sensibly — `n/a: nothing renders`
- [ ] Invalid input is rejected with a readable message — `n/a: no input path`
- [ ] Boundary cases checked — `n/a: no values, dates or limits in this change`

### Role access matrix

`n/a: the change grants and denies nothing, so there is no access to tabulate. No card's behaviour
changes and no page becomes reachable or unreachable.` Recorded as a reasoned `n/a` rather than
omitted, because writing the reason is the check.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `n/a` | `n/a` | `n/a: no surface` |

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — `n/a: file not touched; no nav surface`
- [ ] Manual updated (`src/lib/manual/en.ts`) — `n/a: the manual is for shelter users; this is an internal instruction to a Claude session and no shelter user is affected`
- [ ] Translatable strings go through the translation path — `n/a: no user-visible string added or changed`
- [ ] Mobile viewport (375px) — `n/a: nothing renders`
- [ ] Browser console clean — `n/a: no page to load`
- [ ] Network clean — `n/a: no request path`

## 6. Regression

- [x] The pages nearest the change still work — **the nearest thing to a "page" here is the skill itself, and it was re-read end to end after the edit.** Steps (a)–(e) still read as one sequence; (c) still says *"before any other tool call"*; the three later references to the sequence (lines 21, 151 and 341) still point at the right steps, and line 341's *"step 4 of the hard sequence"* still means (d)
- [x] Any shared file touched checked from a second, unrelated place — **`SKILL.md` is shared by every future planner session, and the two other skills that could collide were read: `.claude/skills/clean-streams/SKILL.md` (clearing worktrees, which this change pushes into a later turn) and `docs/planner-handover.md`. Neither restates steps (d) or (e), so neither now contradicts the file.** Read rather than loaded because there is no runtime that loads it — noted here honestly as the weaker check, and it is the only one available for an instruction file
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` was already up to date; gates green afterwards

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` on this branch — `n/a: no backlog item; asked for directly in conversation, and a one-file process correction is not worth an item it would close in the same hour`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-01-the-list-is-a-turn-boundary.md`, recording why *"first in your reply"* was insufficient, the 2026-12-01 incident that proved it, and why the boundary is the turn rather than the paragraph
- [x] `README.md` still accurate — unaffected; it does not describe the plan-day sequence
- [ ] **Release notes.** — `n/a: no shelter user, Admin or product administrator can see this. It changes the order in which a Claude session reports to Lutan; no tile, page, setting or screen appears, moves or disappears.` (Checked against the rule that an Admin-visible change still needs a note: nothing is Admin-visible here. The PR touches no `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` or `worker/` path, so the checker does not require the line either — it is answered anyway)
- [x] Commit messages say why, not just what — the commit names the incident and quotes Lutan's words, so the reason survives without this plan
- [x] **Claims in commit messages and decisions were measured, not reasoned** — the incident is quoted from this conversation rather than characterised; the claim *"the rule as written was satisfied and he still waited"* is checkable against the same turn's tool calls; the 19/6 line counts are from `git diff --stat`; the gates block above is a real run's own output, pasted unedited

## 8. Pre-production gate

- [ ] Whole section — `deferred: release manager` — **and it will stay empty of work: nothing in this PR reaches a deployed build.** No `src/`, no `worker/`, no migration, no secret or env var. The file is read by Claude sessions from the repository, so it takes effect for the next planner session the moment this merges; there is nothing to deploy, smoke-test, purge or apply, and no timezone-sensitive or boundary logic exists in it

## Left for manual verification

| What | Who | Why it could not be checked here |
|---|---|---|
| That the next `/plan-day` run actually stops after the list | Lutan, by observation on the next run | **The change cannot be proved by this session.** An instruction to a session is verified by a *later* session obeying it, and this session has already read the old wording. The honest proof is the next planner run ending its turn on the list — which is also what Lutan will notice first if it fails again |

## Defects

**One thing this change knowingly does not satisfy, recorded rather than glossed.**
`SKILL.md` carries its own instruction: *"Cut from 2,176 lines on his instruction, 2026-11-08 … If you
add to this file, something else comes out."* **This adds 13 net lines and takes nothing out.** The
candidates for cutting were read — the `THE ONE RULE` history, lines 21, 151 and 341 — and each is
still load-bearing; cutting one to balance the ledger would have removed a working rule to pay for a new
one. **Put to Lutan rather than decided unilaterally, and he answered on 2026-12-01:** *"Yes leave them in
place"* — asked with the alternative named (cutting the `THE ONE RULE` section's 2026-11-08 narrative).
**So this is an accepted defect, not an outstanding one**, and nothing is owed in a follow-up. The cap
was spent once, knowingly; it still applies to the next addition.

No other defects. Nothing failed.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Opus 5)  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person. — pending: Lutan, on the next /plan-day run; an instruction's proof is a later session obeying it

Manual verification by: pending: Lutan, on the next /plan-day run — this session read the old wording, so it cannot be the session that proves the new one

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file, which is the checklist
- [ ] Handed to the production release manager — n/a: nothing in this PR reaches a deployed build

Result: pass with accepted defects

Release manager acknowledgement: n/a: no deploy, no migration, no env var — nothing for a release to carry
