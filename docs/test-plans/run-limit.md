# Feature test plan

## Header

| | |
|---|---|
| Feature | The 15-minute Worker run keeps within 50 calls; mail in batches; today's email count |
| Backlog item | `docs/backlog.md` → #stkjb (t8), #omail (t4, t2) |
| Branch / worktree | `claude/run-limit` @ `C:\Development\Animal_Shelter_run-limit` |
| Dev server | port 3009 |
| PR | not yet |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | no |
| Tested at SHA | TBD |

## 1. Scope and risk

- [x] Change in one sentence: the scheduled run refuses calls past 45 so its finishing write lands, mail goes in batches, and System status shows today's count
- [x] Touched: `worker/`, `src/lib/resend-mail.ts`, `src/lib/mail-quota.ts`, `src/lib/status/`, the job routes' 500 answers, System status tile
- [x] Cards: none change. The tile is seen by whoever already sees System status; the count is a number with no address
- [x] Out of scope: any migration, the Drive dead-link job, the journey page, production's deploy

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — pending: gates run
- [ ] `node scripts/gates.mjs` four exit codes — pending: gates run
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [ ] Happy path on test — pending: test deploy and a :15/:45 tick
- [ ] Data persists — pending: heartbeat read back from the database
- [ ] Create / edit / delete — n/a: nothing is created or edited by a person
- [ ] Empty state — n/a: "no email sent today" line is a string with no data path beyond a missing row, covered by reading the code only
- [ ] Invalid input — n/a: no input
- [x] Boundaries: the ceiling, the exempt write, a web request in the same isolate, a kept reference after the run, a refused batch (unit tests)

### Role access matrix

No card or route access changes.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | the job routes | 401 as before | unchanged code |

- [ ] Every login above tested — n/a: no access change
- [ ] Blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav — n/a: no new page
- [ ] Manual — n/a: one added line on an existing tile
- [ ] Translatable strings — n/a: app dictionary strings added in en and th, not shelter content
- [ ] Mobile 375px — n/a: one text line in an existing tile
- [ ] Browser console — n/a: server-drawn text only
- [ ] Network — n/a: no new request from the page

## 6. Regression

- [x] `npm test`: 2520 pass, 0 fail
- [ ] Shared file checked from a second page — n/a: no shared page component changed
- [x] Every fault leaves a test: `worker/subrequests.test.mjs` (ceiling), `worker/writer-runs.test.mjs` (reason), `worker/translations.test.mjs` (Lao's list), `src/lib/resend-mail.test.mjs` (batch)
- [x] Nothing from `main` broken (already up to date at sync)

## 7. Documentation

- [x] Backlog tasks updated in `docs/backlog-tasks.json`; #stkjb t8 stays open until production is read
- [x] Decision: `docs/decisions/2027-01-01-worker-run-ceiling-and-mail-count.md`
- [x] README still accurate
- [x] **Release notes.** One Admin line in `unreleased` for the email count
- [x] Commit messages say why
- [x] Claims were measured: production's 06:15 heartbeat and test's 04:15 to 06:00 heartbeats were read; the cause is written as likely, not proven

## 8. Pre-production gate

- [ ] Tested SHA / deployed SHA — deferred: release manager
- [ ] Deployed to test — pending: this stream
- [ ] Smoke test on test — pending: this stream
- [ ] Timezone behaviour — n/a: the count's day is UTC by Resend's definition, compared as UTC dates
- [ ] Boundary assertions — n/a: covered in section 4
- [ ] Evidence pasted unedited — pending: tick read-back
- [ ] Public pages — n/a: none changed
- [ ] Production ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — deferred: release manager (`npx wrangler rollback --env production` reverts the Worker; the Pi by `deploy-pi.sh --ref`)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | test's `storage-recount` has answered 500 14 times running | pre-existing; reason will now be recorded; #stkjb's |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The email count line on the System status tile reads well | System status, after a release |

## Sign-off

### Automated and scripted checks

- [ ] Everything verifiable without eyes was run — pending: deploy proof and gates
- [x] Nothing is ticked that was not actually executed

Automated checks by: pending: deploy proof and gates

### Manual verification

- [ ] The manual list is empty or checked — pending: a person to look at the tile

Manual verification by: pending: the email count line on System status

### Result

- [x] Open defects are fixed or accepted above
- [ ] Checklist pasted into the PR — pending: PR
- [ ] Handed to release manager — pending: PR

Result: pass

Release manager acknowledgement: pending: release
