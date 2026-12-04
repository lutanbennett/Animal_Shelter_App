# Feature test plan

---

## Header

| | |
|---|---|
| Feature | The `0.53.0` release record and the handover that replaces the `0.52.1` edition |
| Backlog item | `docs/backlog.md` → n/a: release paperwork closes no backlog item |
| Branch / worktree | `claude/record-0-53-0` @ `C:\Development\Animal_Shelter_cut-release-0-53-0` — **the cut's own worktree, reused**, as paperwork rule 2 requires |
| Dev server | n/a: two markdown documents, nothing served |
| PR | opened with this plan |
| Tested by / date | Claude (release manager), 2026-12-04 |
| Carries a migration? | no |
| Tested at SHA | `c6c9becde` — the release commit; this branch adds documents only |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — add `docs/releases/2026-12-04-0-53-0.md`, replace `docs/release-handover.md` with the edition after `0.53.0`, and add this plan
- [x] Files/areas touched listed — those three files. **Nothing under `src/`, `worker/`, `supabase/` or `scripts/`**, so `check-docs-only.mjs` should gate the heavy CI jobs off
- [ ] Cards affected identified — n/a: documents. No card, activity or permission is read or changed
- [x] Anything explicitly **out of scope** written down — **the one surviving half of `#rbdoc` was deliberately NOT fixed here** (`docs/release-procedure.md:804` still names a `.env.local` the production Pi has not got). It is recorded in both documents and left for the planner, because editing the runbook mid-release is the out-of-scope work `0.41.1` was pulled up for. Likewise `release-prs.mjs`'s undercount is reported, not patched

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: no code changed, and the release's own gates ran on `acc5fd5e4` with `typecheck=0 lint=0 test=0 build=0`. A markdown-only branch cannot affect them
- [x] `node scripts/check-release-handover.mjs` — **exit 0**, *the handover names 0.53.0*, matching the newest record. Run before the PR was opened, as paperwork rule 3 requires
- [x] `node scripts/check-test-plan.mjs --base origin/main` — run and read
- [ ] CI green on the PR — pending: the PR does not exist at this line's writing; it is **merged on green without asking** (`CLAUDE.md`, *Every PR merges on green*). A documents PR skips the heavy jobs by design; `test-plan` is the one that matters here

## 3. Schema and data — *skip if no migration*

- [ ] Every line — n/a: this PR carries no migration and touches no data. The release's seven (`0469`–`0475`) are recorded in the record, applied to UAT and production before any Pi build, with `No drift` on all three databases afterwards

## 4. Functional checks

- [x] Happy path works end to end — both documents render as GitHub markdown: headings, tables and fenced blocks checked by reading the files back after writing them
- [ ] Create / edit / delete all exercised — n/a: documents
- [ ] Empty state renders sensibly — n/a: documents
- [ ] Invalid input is rejected — n/a: nothing takes input
- [x] Boundary cases checked — **the one real boundary here is the DATE, and it was checked rather than assumed.** The entry says `2026-12-04` (Thailand's date, which is what the shelter sees) while the cut merged `2026-12-03T23:40:54Z`. `date -u` and local time were both read: UTC 2026-12-03 23:43, local 2026-12-04 06:43 (+7). **The record states both and says they differ by a day on purpose**, so a later reader does not read it as an error
- [x] Data persists — the record is a file in git, which is the point of it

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

- [x] The pages nearest the change still work — nothing is served from these files; the release itself was verified on all six hosts on both endpoints and is recorded
- [x] Any shared file touched checked from a second, unrelated page — `docs/release-handover.md` is read by `check-release-handover.mjs` and by `/plan-day`; the first was run here and exits 0
- [x] Nothing merged from `main` was broken by this branch — branched from `origin/main` at `c6c9becde` and adds documents only

## 7. Documentation

- [ ] Backlog item ticked — n/a: no item is closed by paperwork. **`#tsrot` was found closed during this release and is ALREADY ticked** on the backlog by the work that fixed it, so there is nothing to tick here; the record says so and names the independent read-back
- [ ] Non-obvious design choices as a decision file — n/a: nothing novel was decided. The judgements made are the three deferred-note calls, which live in the cut's plan, in `--deferred-reviewed` and in the record
- [x] `README.md` still accurate — unchanged by paperwork
- [ ] **Release notes.** — n/a: nobody using the app can see a release record or a handover; they are internal documents. **No shipped behaviour changed on this branch** — `0.53.0`'s twelve notes shipped in the cut PR (#2065) and were read in the delivered email
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and the record were measured, not reasoned** — every figure in the record is pasted from the run that produced it: the gates line, the 17 assertions, three migration statuses, the before-and-after role snapshots, the tenancy readings, five deploy logs, Lutan's own decoded log, `wrangler deployments list`, the six hosts, three drift checks, the icon sync, and **the delivered email's own subject and sender name**. Where something was not read, it is in *What this record cannot say* instead

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — `c6c9becde`
- [x] Deployed SHA matches the tested SHA — read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line; all five of Claude's and Lutan's production Worker named `c6c9becde`

### On the deployed build

- [x] Deployed to test — `test.lannacare.org` answers `0.53.0` on both endpoints, served by `pi`
- [x] Smoke-tested — all six hosts on `/api/version` and `/api/releases/current`, both reading `0.53.0`
- [ ] Timezone-sensitive behaviour proved — n/a: nothing on this branch derives a value from the clock; the release entry's date is an argument asserted by `--verify`, and the UTC-versus-Thailand question is section 4's boundary line
- [ ] Boundary or banding change — n/a: no threshold or band
- [x] **Evidence pasted into this plan and the record is the tool's actual output, unedited**
- [x] Public pages re-checked after a cache purge — both purges ran before Lutan's command, all eight hosts `CF MISS`, and `check-assets.mjs` on the production clone read *identical to the build*. **What a signed-out visitor sees is still unknowable while `#pl7aq` locks the site**, which the record states

### Deploy safety

- [x] `deploy: production → Supabase project <ref>` line read and the ref matches production — `dbkodyyxxhtygxcxmfcu (c6c9becde)`, decoded out of Lutan's UTF-16 log
- [x] `strip-baked-env: removed N env var(s)` seen — **`23`**, as predicted, on all three Workers
- [x] Any new secret/env var exists in the production Cloudflare environment — none new this release

### Migration ordering — *skip if no migration*

- [ ] Every line — n/a: this PR carries no migration. The release's ordering is recorded: `0473`/`0475` shipped with their consumers, `0474`'s consumer was already live from `0.52.1`, and `0475`'s three consumers are not on `main` at all (schema ahead of code, by design)

### Rollback

- [x] Rollback position stated, including what it does not cover — **this branch is revertible with no effect on anything served.** The release's own position is in the record: `deploy-pi.sh --ref 94140ad93` on each clone, `wrangler rollback --env production` for the Worker only, **and the email cannot be unsent**

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | none | No defect in these two documents | **Two sections of the record were corrected before the PR was opened**, because reading the delivered email made them untrue as first drafted: both said nobody had read any of the twelve notes. They now distinguish the **note text** (read, correct) from the **page's per-audience filtering** (still unread), which is the honest split and the part that can hide a note from the people it is for |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Nothing in these two documents needs a person.** The release's own nine outstanding items are in the record's *What this record cannot say* and in section 5 of the handover, all of them Lutan's | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-04

### Manual verification

Manual verification by: n/a: two internal markdown documents — nothing is served, imported or rendered to a user, and the release they describe was verified on the deployed build rather than here

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: Claude (release manager)  Date: 2026-12-04
