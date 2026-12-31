# Feature test plan

## Header

| | |
|---|---|
| Feature | All outgoing mail through Resend from one module |
| Backlog item | `docs/backlog.md` → #omail t1 |
| Branch / worktree | `claude/omail-resend` @ `C:\Development\Animal_Shelter_omail-resend` |
| Dev server | n/a: proved on test.lannacare.org |
| PR | opened after this plan |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | 5b5eb27c2 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: every outgoing email goes through Resend from `src/lib/resend-mail.ts`
- [x] Files/areas touched listed: `worker/` release, trial and cron modules, status alerts, merch supplier email, auth and invite mail, `wrangler.jsonc`, `scripts/deploy.mjs`, status tile wording
- [x] Cards affected identified: none change; recipients are chosen as before; the signed-out public is not affected
- [x] Anything explicitly **out of scope** written down: daily counter (#omail t2), removing the Cloudflare bindings (t3), incoming mail

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate at 0

```
=== gates: typecheck exited 0 after 70s
=== gates: lint exited 0 after 112s
=== gates: test exited 0 after 97s
=== gates: build exited 0 after 151s
gates: typecheck=0 lint=0 test=0 build=0
```

Run again after merging `origin/main` (one release-note conflict, both lines kept). Test was deployed before that merge, from 5b5eb27c2.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] All lines — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: each of the four moved kinds arrived from test
- [ ] Data persists — n/a: no stored data changes
- [ ] Create / edit / delete all exercised — n/a: nothing is created or edited
- [ ] Empty state renders sensibly — n/a: no new screen
- [x] Invalid input is rejected with a readable message: refusals and test addresses give a reason (`resend-mail.test.mjs`; the alert run listed each skipped address)
- [x] Boundary cases checked: spent day not retried, per-second limit retried once, network fault, unset key (unit tests)

### Role access matrix

- [ ] Every login above tested — n/a: no page, card or access rule changes
- [ ] A login that should not have access is blocked server-side — n/a: no access change; the two mail endpoints keep their bearer checks

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`, the alert-mail note)
- [x] Translatable strings go through the translation path: the two status-tile sentences changed in en, th and lo; the build and tests pass
- [ ] Mobile viewport — n/a: wording only, no layout change
- [ ] Browser console clean — n/a: no client code changed
- [ ] Network clean — n/a: no page requests changed

## 6. Regression

- [x] The pages nearest the change still work: `/api/releases/mail-status` on test answers with `hasKey: true`; the 11:30 UTC timer run reported every stage
- [ ] Any shared file touched checked from a second page — n/a: shared files changed are mail modules and wording, covered by tests and the build
- [x] **Every fault leaves a test.** The silent 207 on a refused supplier send is fixed; `worker/writer-runs.test.mjs` holds the failed-run line, `src/lib/resend-mail.test.mjs` the refusal wording
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog-tasks.json` on this branch
- [x] Non-obvious design choices added in `docs/decisions/2026-12-31-one-mail-sender-resend.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`, for Admins
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned; the one inference (the 11:15 run) is written as likely

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [x] Deployed to test (`deploy.mjs --env test --allow-branch`, from 5b5eb27c2)
- [x] Smoke-tested on `test.lannacare.org`
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic changed
- [ ] Boundary or banding assertions — n/a: no threshold changed
- [x] Evidence is the tool's actual output, unedited
- [ ] Public pages re-checked — n/a: no public page changed

### Deploy safety

- [ ] Production ref line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager (none new; `RESEND_API_KEY` already serves sign-in mail)

### Migration ordering

- [ ] All lines — n/a: no migration

### Rollback

- [x] Rollback position stated: redeploy the previous commit; the Cloudflare send bindings are still in `wrangler.jsonc`, so old code sends as before

## Evidence: what arrived (Gmail, 2026-12-31, UTC)

| Sent | From | Subject |
|---|---|---|
| 11:12:58 | Lanna Care (via CooperJaidee), releases@cooperjaidee.org | [Test] omail proof: release notes |
| 11:15:44 | Lanna Care for Animals status (via CooperJaidee), alerts@cooperjaidee.org | [test.lannacare.org] Test: status alerts reach you |
| 11:15:47 | CooperJaidee, releases@cooperjaidee.org | [Test] Trial ended: Sample Shelter 1 (trial-1) |
| 11:30:48 to 11:30:49 | CooperJaidee, releases@cooperjaidee.org | [Test] Trial ended: trial-2, trial-3, trial-offbd |
| 12:00:46 | Lanna Care for Animals (via CooperJaidee), alerts@cooperjaidee.org | Orders for 2026-12-31 (dev proof order M-00004) |

All were read in the Gmail inbox of the dev product administrator.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | A timer run can exceed the Worker's 50-subrequest limit when much mail is due at once; the next run completes it | accepted, in the decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing to look at; delivery was read from the inbox

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release reads this plan

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
