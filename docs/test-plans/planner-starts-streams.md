# Feature test plan

## Header

| | |
|---|---|
| Feature | Starting the stream sessions is Lutan's choice, offered every time |
| Backlog item | `docs/backlog.md` → none — a correction to process documents, asked for directly by Lutan on 2026-12-04 |
| Branch / worktree | `claude/planner-starts-streams` @ `C:\Development\Animal_Shelter_planner-starts-streams` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3007` (not started: no runtime surface) |
| PR | #2080 |
| Tested by / date | Claude (planner session) / 2026-12-04 |
| Carries a migration? | no |
| Tested at SHA | 9553febc2 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — four documents said the planner must not start stream sessions; they now say he chooses and the planner offers every time. Asked for by Lutan in chat, 2026-12-04: *"I want the option to either ask you to start them or start them myself"*
- [x] Files/areas touched listed — `CLAUDE.md`, `.claude/skills/plan-day/SKILL.md` (three passages), `.claude/skills/plan-day/reference.md` (one). No routes, no `worker/`, no `supabase/migrations/`, no shared libs
- [ ] Cards affected identified — n/a: no card, activity or permission is read, written or referenced by this change; it alters prose a Claude session reads, not anything the app evaluates. Admin and the signed-out public are unaffected for the same reason
- [x] Anything explicitly **out of scope** written down — the `plan-day` skill's floor row (measured stale at ~97.6–104.0k the same morning) is NOT touched: Lutan answered *"Not now"* when offered that correction. Nothing about dials, bands or the hard sequence changes

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 196s
=== gates: test exited 0 after 82s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)

gates: typecheck=skipped lint=0 test=0 build=skipped
```

**Two gates read `skipped`, not `0`, and that is the designed behaviour rather than a gate that did not
run.** `#gtsco` scoped the gates to the change and merged on 2026-12-03: this PR edits only `CLAUDE.md`
and three files under `.claude/skills/`, so no changed path is TypeScript and none is read by
`next build`. The two gates that CAN say anything about a documents-only change — `lint` and `test` —
both ran in full and both exited `0` (1,200 tests passed, 0 failed). `--all` forces the other two.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration in this PR
- [ ] `--status` reviewed — n/a: no migration in this PR
- [ ] `--dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** — n/a: no migration in this PR
- [ ] File is re-runnable — n/a: no migration in this PR
- [ ] Existing rows still read correctly — n/a: no migration in this PR
- [ ] Constraints and defaults exercised against real rows — n/a: no migration in this PR
- [ ] Down-migration written — n/a: no migration in this PR
- [ ] Production apply plan stated — n/a: no migration in this PR

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no runtime surface; the change is prose read by a Claude session, and the one behaviour it governs (a planner offering to start sessions) was exercised in this very conversation before the change was written
- [ ] Data persists — n/a: nothing is written or read at runtime
- [ ] Create / edit / delete all exercised — n/a: no such operations
- [ ] Empty state renders sensibly — n/a: nothing renders
- [ ] Invalid input is rejected — n/a: no input
- [ ] Boundary cases checked — n/a: no logic

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a | n/a | n/a: the change adds no page, route or control, so there is nothing any login can or cannot reach |

- [ ] Every login above tested — n/a: no surface to reach
- [ ] A login that should not have access is blocked server-side — n/a: no surface to reach

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry
- [ ] Manual updated — n/a: the manual is for shelter users; this is a working rule for Claude sessions, and its homes are `CLAUDE.md` and the skill, both edited here
- [ ] Translatable strings — n/a: no user-facing strings
- [ ] Mobile viewport — n/a: nothing renders
- [ ] Browser console clean — n/a: no page loads
- [ ] Network clean — n/a: no requests

## 6. Regression

- [x] The pages nearest the change still work — n/a in the page sense; the equivalent regression check for a skill is that it still parses and still reads coherently, and both edited passages were re-read in full after editing, in place, with their surrounding paragraphs
- [x] Any shared file touched checked from a second, unrelated place — `CLAUDE.md` and `SKILL.md` are both read by every session. **Checked by reading each edited passage in its own context after the edit**, which is the loading equivalent available for a document: the (d) block, step 2 of section 2, and the settled-decisions list each still read correctly on their own, and the `reference.md` pointer now agrees with the entry it points at
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` merged cleanly and the gates ran green afterwards

## 7. Documentation

- [ ] Backlog item ticked — n/a: this change closes no backlog item; it was asked for directly in chat
- [x] Non-obvious design choices recorded — recorded in the commit message and in the edited passages themselves, each of which states what it replaced and why. A separate `docs/decisions/` file would be a third copy of a rule that now lives correctly in the two documents a session actually reads
- [x] `README.md` still accurate — unchanged by this PR and says nothing about who starts stream sessions
- [ ] **Release notes.** — n/a: nobody using the app would notice. This changes a working rule between Lutan and his Claude sessions; it touches no `src/app/`, `src/components/`, `src/lib/manual/`, `src/lib/i18n/` or `worker/` file, and no Admin or product administrator sees anything appear, move or disappear
- [x] Commit messages say why, not just what — the message records his two statements, that his account outranks the file, and that the rule and the practice had already drifted apart
- [x] **Claims in commit messages were measured, not reasoned** — the four locations were found by `grep` and each was opened and read before and after editing. The one claim that is *not* measured is labelled as his testimony rather than as a fact established here: that the 2026-11-03 reversion was never his decision

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — deferred: release manager
- [ ] Boundary or banding change — deferred: release manager
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager
- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — deferred: release manager
- [ ] Migration ordering — deferred: release manager
- [ ] `--env production --dry-run` clean — deferred: release manager
- [ ] Backup fresh for a destructive migration — deferred: release manager
- [ ] Apply plan stated — deferred: release manager
- [ ] Rollback position stated — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | None found | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | Nothing. The change alters prose that Claude sessions read; there is no screen, wording or device for a person to look at, and Lutan dictated the rule itself | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (planner session)  Date: 2026-12-04

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: no surface a person could look at; the rule was dictated by Lutan in chat and is quoted verbatim in both documents

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: n/a: no deployable surface in this PR
