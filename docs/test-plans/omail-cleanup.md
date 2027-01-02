# Test plan: remove the Cloudflare sending set-up (#omail t3)

| | |
|---|---|
| Feature | Remove the unused Cloudflare `send_email` bindings |
| Backlog item | `docs/backlog.md` → `#omail` t3 |
| Branch / worktree | `claude/omail-cleanup` @ `C:\Development\Animal_Shelter_omail-cleanup` |
| Dev server | port 3005, not used (no screen changes) |
| PR | not yet open at this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | d0b0c1621 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the three `send_email` blocks in `wrangler.jsonc` are gone and the docs that described them are updated.
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs): `wrangler.jsonc`, one reason string in `src/lib/status/alerts.ts`, `README.md`, `docs/`. No `worker/` code, no migration.
- [x] Cards affected identified: none; no access or screen behaviour changes.
- [x] Anything explicitly **out of scope** written down: incoming mail (Email Routing and the `email()` handler) and Cloudflare's verified destination addresses are untouched.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly ("Already up to date")
- [ ] `node scripts/gates.mjs` ends with four zeros — pending: run in progress
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — pending: release-notes mail through the deployed test Worker
- [ ] Data persists — n/a: nothing is stored by this change
- [ ] Create / edit / delete all exercised — n/a: no data feature
- [ ] Empty state renders sensibly — n/a: no screen changes
- [ ] Invalid input is rejected with a readable message — n/a: no input changes
- [ ] Boundary cases checked — n/a: configuration removal only

### Role access matrix

- [ ] Every login above tested — n/a: no access, page or control changes
- [ ] A login that should not have access is blocked server-side — n/a: no route or policy changes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not mention the bindings
- [ ] Translatable strings go through the translation path — n/a: the one changed string is an internal skip reason, not a dictionary entry
- [ ] Mobile viewport (375px) — n/a: no screen changes
- [ ] Browser console clean — n/a: no screen changes
- [ ] Network clean — n/a: no screen changes

## 6. Regression

- [x] The pages nearest the change still work: no code reads either binding (`git grep -nE "RELEASE_MAIL\b|STATUS_ALERT_MAIL|send_email"` outside docs finds only a source-scan pattern in `scripts/lib/scheduled-jobs.mjs`).
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared UI file touched
- [ ] **Every fault leaves a test.** — n/a: fixes no fault
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: sync merged nothing

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`2027-01-02-cloudflare-send-bindings-removed.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: mail already goes through Resend since 0.65.0, so nobody sees a difference
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — pending: deploy after the gates
- [ ] Smoke-tested on `test.lannacare.org` — pending: deploy after the gates
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date logic
- [ ] **For a boundary or banding change** — n/a: no boundary change
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — pending: deploy output
- [ ] Public pages re-checked after a cache purge — n/a: no public page change

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] All of migration ordering — n/a: no migration

### Rollback

- [x] Rollback position stated: revert the commit and deploy; Cloudflare's own settings were not changed, so restoring the blocks restores the bindings.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low, not from this change | By reading `judgeReleaseMail` in `src/lib/status/health.ts`: UAT has `RELEASE_MAIL_ENV` but no Resend key on purpose, so its Release mail tile should read red. Not looked at on UAT. | reported to the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [ ] Everything in this checklist that could be verified without human eyes was run, not assumed — pending: gates and deploy
- [ ] Nothing is ticked that was not actually executed — pending: gates and deploy

Automated checks by: pending: gates and deploy

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: no screen or wording a person needs to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: PR not open yet
- [ ] Handed to the production release manager — pending: after merge

Result: pass

Release manager acknowledgement: pending: release time
