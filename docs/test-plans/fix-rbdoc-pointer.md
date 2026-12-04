# Feature test plan

---

## Header

| | |
|---|---|
| Feature | `0.53.0`'s record and handover pointed the next reader at `#rbdoc`, which is ticked; point them at `#rbenv` instead |
| Backlog item | `docs/backlog.md` → `#rbenv` (filed 2026-12-04 on the backlog branch) |
| Branch / worktree | `claude/fix-rbdoc-pointer` @ `C:\Development\Animal_Shelter_fix-rbdoc-pointer` |
| Dev server | n/a: two markdown documents, nothing served |
| PR | opened with this plan |
| Tested by / date | Claude (release manager), 2026-12-04 |
| Carries a migration? | no |
| Tested at SHA | branched from `origin/main` at `1f7b7e11a` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — three wordings in two documents stop citing `#rbdoc` for the surviving runbook line and cite `#rbenv`, saying plainly that `#rbdoc` is ticked and never named that step
- [x] Files/areas touched listed — `docs/releases/2026-12-04-0-53-0.md`, `docs/release-handover.md`, and this plan. **Nothing under `src/`, `worker/`, `supabase/` or `scripts/`**
- [ ] Cards affected identified — n/a: documents. No card, activity or permission is read or changed
- [x] Anything explicitly **out of scope** written down — **`docs/release-procedure.md:804` itself is NOT fixed here.** That is `#rbenv`'s own work and belongs to a stream, not to the release that found it; this PR only corrects where the two documents send the reader

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: no code changed. A markdown-only branch cannot affect typecheck, lint, test or build, and `0.53.0`'s own gates ran clean on `acc5fd5e4`
- [x] `node scripts/check-release-handover.mjs` — run, exit 0, still *the handover names 0.53.0*
- [x] `node scripts/check-test-plan.mjs --base origin/main` — run and read
- [ ] CI green on the PR — pending: the PR does not exist at this line's writing; **merged on green without asking**, and a documents PR skips the heavy jobs by design

## 3. Schema and data — *skip if no migration*

- [ ] Every line — n/a: no migration and no data. Nothing in this PR reaches a database

## 4. Functional checks

- [x] Happy path works end to end — both documents read correctly after the edit, and every surviving `#rbdoc` mention is now one that is *about* `#rbdoc` being ticked rather than a pointer to it
- [x] Data persists — files in git
- [ ] Create / edit / delete all exercised — n/a: documents
- [ ] Empty state renders sensibly — n/a: documents
- [ ] Invalid input is rejected — n/a: nothing takes input
- [x] Boundary cases checked — the one that matters is **which item is open**: `grep -o '^- \[.\] <!--#rbdoc-->' docs/backlog.md` reads `- [x]`, and `#rbenv` reads `- [ ]`. **That reading is the whole reason for this PR**, and it was taken before the wording was changed, not after

### Role access matrix

- [ ] Every login above tested — n/a: no access surface
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: release paperwork is not a manual topic
- [ ] Translatable strings — n/a: internal English documents
- [ ] Mobile viewport (375px) — n/a: not served to a browser
- [ ] Browser console clean — n/a: no page driven
- [ ] Network clean — n/a: as above

## 6. Regression

- [x] The pages nearest the change still work — nothing is served from these files
- [x] Any shared file touched checked from a second, unrelated page — `docs/release-handover.md` is read by `check-release-handover.mjs` and by `/plan-day`; the first was run here and exits 0
- [x] Nothing merged from `main` was broken by this branch — branched from `origin/main` at `1f7b7e11a`, documents only

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#rbenv` is **not** closed by this PR. It asks for the runbook line to be fixed, which is deliberately not done here; this PR only stops two documents citing a ticked item
- [ ] Non-obvious design choices as a decision file — n/a: nothing was decided. The correction is a factual one, and the reasoning lives in `#rbenv` and in the corrected passages
- [x] `README.md` still accurate — unchanged
- [ ] **Release notes.** — n/a: nobody using the app can see a release record, a handover or a backlog item. No shipped behaviour changed; `0.53.0`'s notes shipped in #2065
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — the claim that forced this PR (`#rbdoc` is ticked and does not name the `.env.local` step) was read out of `docs/backlog.md` on the backlog branch, and the surviving runbook line was read with `grep -n "env.local" docs/release-procedure.md` → line 804. **The original wording was an assumption that the item which had carried the fault still carried it**, which is the failure this plan records

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at branch time
- [ ] Deployed SHA matches the tested SHA — n/a: documents are not deployed. `0.53.0` is live at `c6c9becde` and unaffected by this PR

### On the deployed build

- [ ] Deployed to test — n/a: nothing to deploy; no Worker, Pi or database change
- [ ] Smoke-tested — n/a: as above. `0.53.0` was smoke-tested on all six hosts and is recorded
- [ ] Timezone-sensitive behaviour proved — n/a: nothing here derives a value from the clock
- [ ] Boundary or banding change — n/a: no threshold or band
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked after a cache purge — n/a: no asset, page or header changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: this PR triggers no deploy
- [ ] `strip-baked-env: removed N env var(s)` seen — n/a: as above
- [x] Any new secret/env var exists in the production Cloudflare environment — none; this PR adds no value anywhere

### Migration ordering — *skip if no migration*

- [ ] Every line — n/a: no migration

### Rollback

- [x] Rollback position stated, including what it does not cover — revertible with no effect on anything served or deployed. **It does not cover `#rbenv` itself**, which stays open either way

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | **low — mine, in the release paperwork, caught by checking my own claim** | **`0.53.0`'s record and handover both said the surviving runbook line \"stays on `#rbdoc`\".** `#rbdoc` is ticked: #2053 fixed its deploy-log paragraph, and its text never named the `.env.local` step, **so that half was closed by accident rather than done** and both documents pointed the next reader at a closed item — precisely the hunt those documents exist to prevent | **Fixed here, and filed as `#rbenv` first** so the correction points somewhere real. Found by verifying a claim I had already written down rather than by anyone being bitten; the same pass also caught that `release-prs.mjs`'s undercount was described as *filed* before it had been filed (now `#rlprb`) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Nothing here needs a person.** `#rbenv` needs a stream to fix one line of the runbook, which is the planner's to schedule | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-04

### Manual verification

Manual verification by: n/a: three wording changes in two internal markdown documents — nothing is served, imported or rendered to a user

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: Claude (release manager)  Date: 2026-12-04
