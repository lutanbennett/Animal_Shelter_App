# Feature test plan: email-to-app-check

## Header

| | |
|---|---|
| Feature | email-to-app-check: is Cloudflare able to hand incoming mail to our Worker (read-only feasibility) |
| Backlog item | `docs/backlog.md` → #vmail (t1 only; the item stays open) |
| Branch / worktree | `claude/email-to-app-check` @ `C:\Development\Animal_Shelter_email-to-app-check` |
| Dev server | n/a: no code |
| PR | see PR |
| Tested by / date | Claude, 2026-12-15 |
| Carries a migration? | no |
| Tested at SHA | 9b8f5f5c0 |

## 1. Scope and risk
- [x] Change is described in one sentence, and it matches what the backlog item asked for: a decision file answering #vmail t1's four questions, plus the story's tasks moved on
- [x] Files/areas touched listed: `docs/decisions/2026-12-15-email-to-app-check.md`, `docs/backlog-tasks.json`, this plan
- [ ] Cards affected identified — n/a: no code, no cards change
- [x] Out of scope: any Cloudflare change (no rule, route or binding made), any handler code, the shape of the inbox

## 2. Automated gates
- [x] `node scripts/worktree.mjs sync` — branch was cut from current main; nothing to merge
- [x] `node scripts/gates.mjs` ran; every gate was skipped by its own docs-only rule, so none executed:

```
gates: this branch is 3 commit(s) behind origin/main; scoping uses the merge-base, but run "node scripts/worktree.mjs sync" first if the answer surprises you
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data
- [ ] Migration number is one above the highest on main — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks
- [ ] Happy path works end to end — n/a: no UI surface, no code
- [ ] Data persists — n/a: no code
- [ ] Create / edit / delete exercised — n/a: no code
- [ ] Empty state renders sensibly — n/a: no code
- [ ] Invalid input rejected — n/a: no code
- [ ] Boundary cases checked — n/a: no code

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing changed | n/a | n/a |
| signed out | nothing changed | n/a | n/a |

- [ ] Every login above tested — n/a: nothing to reach
- [ ] A login that should not have access is blocked server-side — n/a: no access changes

## 5. Cross-cutting
- [ ] Nav entry correct — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translatable strings — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression
- [ ] Pages nearest the change still work — n/a: no code changed
- [ ] Shared file touched checked from a second page — n/a: no shared file touched
- [ ] Nothing merged from main was broken — n/a: docs only

## 7. Documentation
- [x] Backlog item: #vmail t1 ticked in `docs/backlog-tasks.json` on this branch (the item stays open; t2 now carries the one-word choice)
- [x] Design choices recorded in `docs/decisions/2026-12-15-email-to-app-check.md`
- [x] `README.md` still accurate: nothing it describes changed
- [ ] **Release notes.** n/a: no shelter user or Admin would notice; a decision file and a task tick only
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned: limits and pricing quoted from Cloudflare's pages and the account state read live with `wrangler email routing list` and `rules list`. Two claims are flagged in the decision as NOT measured: that a rule on the lannacare.org zone can name the production Worker, and that streaming a multi-MB body fits 10 ms of Free-plan CPU

## 8. Pre-production gate
- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — n/a: nothing to deploy
- [ ] Smoke-tested on test — n/a: nothing to deploy
- [ ] Timezone-sensitive behaviour — n/a: no code
- [ ] Boundary or banding change — n/a: no code
- [ ] Evidence pasted is the tool's actual output — n/a: the gates block above is the run's own output
- [ ] Public pages re-checked — n/a: no code
- [ ] `deploy: production` line read — n/a: nothing to deploy
- [ ] `strip-baked-env` seen — n/a: nothing to deploy
- [ ] New secret/env var — n/a: none
- [ ] Both migration and reader in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — n/a: docs only, revert the commit

## Defects found
| # | Severity | What | Status |
|---|---|---|---|
| none | | | |

## Left for manual verification
| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off
### Automated and scripted checks
- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-15

### Manual verification
- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no surface to look at

### Result
- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR opens
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
