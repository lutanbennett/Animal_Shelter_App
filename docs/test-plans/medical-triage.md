# Test plan: medical-triage

## Header

| | |
|---|---|
| Feature | medical@ queue: emailed medical documents filed by a person |
| Backlog item | `#mdocs` t3, `#vmail` t5 (`docs/backlog-tasks.json`) |
| Branch / worktree | `claude/medical-triage` @ `C:\Development\Animal_Shelter_medical-triage` |
| Dev server | `http://localhost:3002` |
| PR | see PR list |
| Tested by / date | Claude / 2026-12-16 |
| Carries a migration? | yes: `0547_medical_triage_card.sql` |
| Tested at SHA | `b8fe8a44a` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: mail to medical@ waits in a queue where a person says what it is and whose, and it files down the existing paths; a bare bills@/medical@ finds the shelter by domain
- [x] Files/areas touched listed: `worker/bills-email.mjs`, `src/app/api/medical/email/`, `src/app/medical/triage/`, `src/proxy.ts`, card wiring, dictionaries, manual, registries, `worker/uat-refresh-plan.mjs`, `src/lib/google/drive.ts`, migration 0547
- [x] Cards affected identified: new `medical_triage`, held by no role; admin reaches it by the bypass; signed out gets nothing
- [x] Anything explicitly **out of scope** written down: recognition, sender-domain checks, new procedure types from the queue, production routing rules

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with the four-gate line, all zero

```
=== gates: typecheck exited 0 after 16s
=== gates: lint exited 0 after 143s
=== gates: test exited 0 after 59s
=== gates: build exited 0 after 117s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`
- [x] `apply-migrations.mjs --status` reviewed before applying
- [x] `--dry-run` reviewed
- [x] Applied to **dev** and recorded; re-applied after two grants were added, having removed its own record first (unmerged file)
- [x] File is re-runnable (`if not exists` / `drop … if exists` / `on conflict`)
- [x] Existing rows still read correctly: `check-card-grants.mjs` passed on dev
- [ ] Constraints and defaults exercised in a rollback harness — n/a: no new constraint on existing data; the grants are checked by check-card-grants and by driving the card-only login
- [ ] Down-migration written — n/a: additive; the one dropped policy is replaced in the same file
- [x] Production apply plan stated: apply 0547 to production before the deploy, at the next release

## 4. Functional checks

- [x] Happy path works end to end: dev, a login holding only `medical_triage`, one message of each kind through the Worker handler and route, each filed and read back (bill card unpriced, blood test, procedure, visit report with purpose `report`)
- [x] Data persists — rows read back from the database
- [x] Create / edit / delete all exercised: file, set aside, dismiss a refusal
- [x] Empty state renders: "Nothing is waiting."
- [x] Invalid input is rejected with a readable message: a missing permission showed an error and released the row
- [x] Boundary cases checked: same message twice adds nothing; no attachment is recorded; a domain mapped to no shelter bounces

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | queue, file (on TEST) | all | pass |
| exactly `medical_triage` | queue, file, set aside, dismiss | same | pass |
| exactly `record_bill` | redirected from the page, 404 on the file | same | pass |
| signed out | 307 on the page, 401 on the mail route (TEST) | same | pass |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side

## 5. Cross-cutting

- [x] Nav entry correct: the home tile with its waiting count appears for the card
- [x] Manual updated (`medical-emails`), with matrix rows
- [ ] Translatable strings checked at /management/translations — n/a: static dictionary strings, both languages; the Thai has not been read by a Thai speaker
- [x] Mobile viewport (375px) — no overflow
- [ ] Browser console clean — n/a: headless drive did not collect the console
- [ ] Network clean — n/a: not collected; every driven action completed

## 6. Regression

- [x] bills@ by key still files a Bills inbox card (driven on dev); bills tests pass
- [x] Shared files: home page loaded signed in with the new count
- [x] Nothing merged from `main` during sync was broken: gates run after the merge

## 7. Documentation

- [x] Backlog tasks ticked on this branch; the item stays open (`#mdocs` t2)
- [x] Decision file `docs/decisions/2026-12-16-medical-triage.md`
- [ ] `README.md` still accurate — n/a: it does not list the pages or mail addresses
- [x] **Release notes.** An Admin-only note says the page and card appear and that email delivery is not switched on yet; no note promises shelter users anything
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [x] Deployed to test: Worker `13793d63` and the test Pi on this branch
- [x] Smoke-tested on `test.lannacare.org` with real mail from Gmail: vet bill and blood test to `medical@lannacareforanimals.org`, procedure and vet report to `medical.lanna@lannacare.org`, one bill each to `bills@lannacareforanimals.org` and `bills.lanna@lannacare.org`. All six arrived; the four medical ones were filed on TEST as Admin and read back. The first three to lannacareforanimals.org bounced, sent seconds after the rules were made, and arrived on a resend. Temporary rules removed.
- [ ] Timezone-sensitive behaviour proved — n/a: visit day uses the shelter offset, shared with the loader
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence is the tool's actual output — n/a: only the gates block is pasted
- [ ] Public pages re-checked — n/a: none touched
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none
- [x] Migration and code together: apply 0547 to production before the deploy
- [ ] `apply-migrations.mjs --env production --dry-run` — deferred: release manager
- [ ] Destructive migration backup — n/a: additive
- [x] Apply plan stated
- [x] Rollback: Pi redeploy by `--ref`; the card is held by no role and mail arrives only if a routing rule names the Worker; the migration can stay

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | high | A card-only login could not read clinics or book a visit, so a new visit could not be made | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Thai wording reads well | Medical emails, in Thai |

## Sign-off

- [x] Everything that could be verified without human eyes was run, apart from what is marked pending
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-16

- [ ] The manual list above is empty, or every item in it was checked — pending: the Thai wording

Manual verification by: pending: a Thai speaker reading the new page

### Result

- [x] Open defects are fixed
- [ ] Checklist pasted into the PR — n/a: linked from the PR instead
- [ ] Handed to the production release manager — n/a: at the next release

Result: pass

Release manager acknowledgement: pending: next release
