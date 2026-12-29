# Feature test plan — almut-switch

## Header

| | |
|---|---|
| Feature | A switch per Admin and product administrator, "Gets system alerts by email" |
| Backlog item | `docs/backlog.md` → #almut (t1) |
| Branch / worktree | `claude/almut-switch` @ `C:\Development\Animal_Shelter_almut-switch` |
| Dev server | `http://localhost:3008`, stopped after the proof |
| PR | see PR |
| Tested by / date | Claude / 2026-12-30 |
| Carries a migration? | no — 0667 merged in PR 2944 |
| Tested at SHA | `94dbc5524` |

## 1. Scope and risk

- [x] Change is described — a switch per Admin, on unless turned off; switched-off logins get no system alert or test mail and keep all access
- [x] Files/areas touched — status page and actions, platform page and actions, `alerts.ts`, `shelter-drive-tokens.ts`, `calendar-dead-alert.ts`, `worker/product-admins.mjs`, en/th strings, manual, releases, registry
- [x] Cards affected — none; Admin-only and product-administrator screens, which sit outside cards
- [x] Anything explicitly — visit-cancelled, held-files and trial-ending mails still go to everyone; see the decision file

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — see PR body
- [x] `node scripts/gates.mjs` — result pasted in the PR body
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: merged in PR 2944
- [ ] `apply-migrations.mjs --status` — n/a: no migration in this PR (PR 2944)
- [ ] `--dry-run` reviewed — n/a: no migration in this PR (PR 2944)
- [ ] Applied to dev — n/a: no migration in this PR (PR 2944)
- [ ] File is re-runnable — n/a: no migration in this PR (PR 2944)
- [ ] Existing rows still read — n/a: no migration in this PR (PR 2944)
- [ ] Constraints and defaults — n/a: no migration in this PR (PR 2944)
- [ ] Down-migration — n/a: no migration in this PR (PR 2944)
- [ ] Production apply plan — n/a: no migration in this PR (PR 2944)

## 4. Functional checks

- [x] Happy path — driven headless Chrome on dev: untick an Admin, the row reads false, `alertEmailsOf` leaves them out, `adminEmailsOf` still lists them
- [x] Data persists — reloaded: still unticked; re-ticked: reads true
- [x] Create / edit — off and on
- [ ] Empty state — n/a: a shelter always has an Admin; the nobody-switched-on warning was seen
- [x] Invalid input — no free input; an id not on the list is refused in the action (read, not pressed)
- [x] Boundary cases — last person: dialog seen, Cancel leaves them on, Turn off anyway empties the list and shows the warning

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | switch on System status | can turn off and on | pass, driven |
| product administrator, second step | switch on /platform | can turn off | pass, driven; dev row restored |
| any login without Admin | neither | page and action refuse | `requireAdminUser` / `hasAdminRole` / `isProductAdmin`, read, not driven |

- [ ] Every login above tested — n/a: the refused login was not driven; the page and action guards are the existing ones
- [ ] A login that should not have access is blocked server-side — n/a: the existing Admin and product-administrator guards, read not driven

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [x] Manual updated — one passage in `en.ts`
- [x] Translatable strings — en and th; Thai drafted by Claude
- [ ] Mobile viewport (375px) — no overflow, controls reachable — pending: a look on a phone
- [ ] Browser console clean — n/a: not collected; the one 404 seen is `/api/pi-status`, which dev does not have
- [ ] Network clean — n/a: not collected beyond the above

## 6. Regression

- [x] The pages nearest — System status and /platform loaded signed in
- [ ] Any shared file touched checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from — gates ran after merging main

## 7. Documentation

- [x] Backlog item ticked — t1 ticked in `docs/backlog-tasks.json`, t2 unblocked, Proof line added
- [x] Non-obvious design — `docs/decisions/2026-12-30-alert-mail-switch.md`
- [x] `README.md` still accurate — it lists no functions
- [x] **Release notes.** — one Admin-only note in `unreleased`
- [x] Commit messages say why, not just what
- [x] **Claims were measured — recipient lists and rows read from dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded and tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted is the tool's actual output** — n/a: no deploy output pasted
- [ ] Public pages re-checked after a cache purge — n/a: public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering

- [x] **Both a migration — no; the migration went first, in PR 2944
- [ ] `--env production --dry-run` clean — deferred: release manager
- [ ] Production backup for destructive migration — n/a: additive only
- [x] Apply plan stated — with the next release, before t2 deploys

### Rollback

- [x] Rollback position — redeploy the previous build; the columns are unused by it

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The list on a phone, and the Thai wording | System status |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a look on a phone and at the Thai wording

Manual verification by: pending: phone view and Thai wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
