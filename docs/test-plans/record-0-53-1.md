# Feature test plan

---

## Header

| | |
|---|---|
| Feature | The `0.53.1` release record and the handover that replaces the `0.53.0` edition |
| Backlog item | `docs/backlog.md` → n/a: release paperwork closes no backlog item |
| Branch / worktree | `claude/cut-release-0-53-1` @ `C:\Development\Animal_Shelter_cut-release-0-53-1` — **the cut's own worktree and the cut's own branch, reused**, as paperwork rules 2 and 3 require |
| Dev server | n/a: two markdown documents, nothing served |
| PR | opened with this plan |
| Tested by / date | Claude (release manager), 2026-12-05 |
| Carries a migration? | no |
| Tested at SHA | `0396699a0` — the deployed commit; this branch adds documents only |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — add `docs/releases/2026-12-05-0-53-1.md`, replace `docs/release-handover.md` with the edition after `0.53.1`, and add this plan
- [x] Files/areas touched listed — those three files. **Nothing under `src/`, `worker/`, `supabase/` or `scripts/`**, so `check-docs-only.mjs` should gate the heavy CI jobs off
- [ ] Cards affected identified — n/a: documents. No card, activity or permission is read or changed
- [x] Anything explicitly **out of scope** written down — **four findings were reported and deliberately NOT fixed**, because a release ships what is on `main` and writes none of it (`0.41.1`): the three unregistered Thai columns, the `translations-unlisted` scanner's multi-column blind spot, `0479`/`0480`'s stale consumer headers, and the build guard's refusal message. All four are in the record's *Defects* and the handover's section 6

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: no code changed, and this release's own gates ran on `f99189574` with `typecheck=0 lint=0 test=0 build=0`. A markdown-only branch cannot affect them
- [x] `node scripts/check-release-handover.mjs` — **exit 0**, *the handover names 0.53.1*, matching the newest record. Run before the PR was opened, as paperwork rule 3 requires
- [x] `node scripts/check-test-plan.mjs --base origin/main` — run and read. **Its first run is what caught that this PR had no plan at all**, which is the check doing its job rather than a formality
- [x] `node scripts/worktree.mjs sync` — `origin/main` fast-forwarded in before the PR was opened
- [ ] CI green on the PR — pending: the PR does not exist at this line's writing; it is **merged on green without asking** (`CLAUDE.md`, *Every PR merges on green*). A documents PR skips the heavy jobs by design; `test-plan` is the one that matters here

## 3. Schema and data — *skip if no migration*

- [ ] Every line — n/a: this PR carries no migration and touches no data. The release's six (`0476`–`0481`) are recorded in the record, applied to **UAT first and production second** before any deploy, with `No drift` read explicitly on all three databases afterwards

## 4. Functional checks

- [x] Happy path works end to end — both documents render as GitHub markdown: headings, tables and fenced blocks checked by reading the files back after writing them
- [ ] Create / edit / delete all exercised — n/a: documents
- [ ] Empty state renders sensibly — n/a: documents
- [ ] Invalid input is rejected — n/a: nothing takes input
- [x] Boundary cases checked — **the real boundary here was the HANDOVER'S LENGTH, and it is over.** Paperwork rule 4 says aim for ~100 lines and treat 150 as the limit; this edition is **159 lines after four rounds of trimming**, and the excess is section 2 (the first-ever red check and the CI blind spot). **Recorded as over rather than met by deleting the release's most useful finding.** The date needed no reconciling this time: the cut merged `2026-12-05T04:32:59Z` and the entry says `2026-12-05`, the same day in both clocks — unlike `0.53.0`, which straddled midnight UTC
- [x] Data persists — the record is a file in git, which is the point of it

### Role access matrix

- [ ] Every login above tested — n/a: no access surface
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: release paperwork is not a manual topic
- [ ] Translatable strings — n/a: internal English documents
- [ ] Mobile viewport (375px) — n/a: not served to a browser
- [ ] Browser console clean — n/a: no page driven from these files. **The browser WAS driven during this release**, against production's public pages, and what it found is in the record
- [ ] Network clean — n/a: as above

## 6. Regression

- [x] The pages nearest the change still work — nothing is served from these files; the release itself was verified on all six hosts on both endpoints and is recorded
- [x] Any shared file touched checked from a second, unrelated page — `docs/release-handover.md` is read by `check-release-handover.mjs` and by `/plan-day`; the first was run here and exits 0
- [x] Nothing merged from `main` was broken by this branch — the branch carries the cut plus documents only, and `sync` fast-forwarded `origin/main` in cleanly

## 7. Documentation

- [ ] Backlog item ticked — n/a: no item is closed by paperwork. **Two items WERE found closed during this release and both were already ticked** by the streams that fixed them (`#rlprb` by #2078, `#rbenv` by #2077), each verified by reading the code rather than the item — so there is nothing to tick here, and the handover says so
- [ ] Non-obvious design choices as a decision file — n/a: nothing novel was decided here. The judgements made are the five deferred-note calls and the decision to proceed past a red release-time check; the first live in the cut's plan and `--deferred-reviewed`, and the second was **Lutan's**, recorded in the record's Defect 1 and the handover's section 2
- [x] `README.md` still accurate — unchanged by paperwork
- [ ] **Release notes.** — n/a: nobody using the app can see a release record or a handover; they are internal documents. **No shipped behaviour changed on this branch** — `0.53.1`'s seven notes shipped in the cut, which is this same PR's earlier commits, and are published on `/releases`
- [x] Commit messages say why, not just what
- [x] **Claims in the record were measured, not reasoned** — every figure is pasted from the run that produced it: the gates line, the 17 assertions, three migration statuses, two dry-runs, the tenancy readings, four deploy logs, Lutan's own log, three `wrangler deployments list` reads, six hosts on both endpoints, three drift checks, the icon sync, the Pi's `free -h` before and after, the process table that identified pid 27756, and the browser's own reading of the signed-out public pages. **Three claims of mine were found wrong and corrected rather than shipped**, each named in *Defects*; where something was not read it is in *What this record cannot say* instead

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the commit that was deployed — `0396699a0`
- [x] Deployed SHA matches the tested SHA — read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line; all four Workers and all three Pi builds named `0396699a0`. **And the cut commit differs from it by two backlog-file commits**, with the code-identity diff excluding docs read as **empty**

### On the deployed build

- [x] Deployed to test — `test.lannacare.org` answers `0.53.1` on both endpoints, served by `pi`
- [x] Smoke-tested — all six hosts on `/api/version` and `/api/releases/current`, every one reading `0.53.1`, every one `x-lanna-served-by: pi`
- [ ] Timezone-sensitive behaviour proved — n/a: nothing on this branch derives a value from the clock; the entry's date is an argument asserted by `--verify`
- [ ] Boundary or banding change — n/a: no threshold or band
- [x] **Evidence pasted into this plan and the record is the tool's actual output, unedited**
- [x] Public pages re-checked after a cache purge — both purges ran, exit 0, all eight hosts across three zones, and `check-assets.mjs` read *identical to the build* on each clone. **And the signed-out pages were then loaded in a real browser:** `cooperjaidee.org` renders its product pages, **`lannacareforanimals.org` answers *"Our site is under construction"*** because the shelter's own Website setting gates it. The edge-cache `HIT` check is therefore still vacuous on the shelter's site, for that new reason

### Deploy safety

- [x] `deploy: production → Supabase project <ref>` line read and the ref matches production — `dbkodyyxxhtygxcxmfcu (0396699a0)`, read from Lutan's own terminal
- [x] `strip-baked-env: removed N env var(s)` seen — **`23`**, the predicted figure, on all four Workers including his
- [x] Any new secret/env var exists in the production Cloudflare environment — none new this release, and `check-wrangler-var-steps.mjs` printed *No wrangler.jsonc var changed since c6c9becde*
- [x] **The Server Actions key matches across the two machines** — the production Worker printed `cbd55beae8d8 (the Pi's build must print the same)` and the production Pi printed `configured key fingerprint cbd55beae8d8`. A cross-machine check, not a reading

### Migration ordering — *skip if no migration*

- [ ] Every line — n/a: this PR carries no migration. The release's ordering is recorded: **all six have a consumer shipped in this release**, so the apply preceded every deploy, and `check-release-order.mjs` printed *ok, both directions* on all three environments

### Rollback

- [x] Rollback position stated, including what it does not cover — **this branch is revertible with no effect on anything served.** The release's own position is in the record: `deploy-pi.sh --ref c6c9becde` on each clone, `wrangler rollback --env production` for the Worker only, **neither reverts a migration — but all six here are additive, so there is nothing to restore — and there is no email to unsend**

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | none | No defect in these two documents | **Two passages of the handover were corrected before the PR was opened, one of them because I had written a claim and then measured it and it was false:** it said the public-page notes were *"checkable rather than blocked"* now `PUBLIC_SITE` is open. Loaded signed out, the shelter's site shows the construction gate, so they are not. The paragraph now says which setting hides them and that **this one is Lutan's to change**, which the old one was not. The second was a shell backtick substitution that ate a version number mid-sentence, found by reading the file back |
| 2 | low — mine, a method fault worth naming | **Three attempts to edit these documents were mangled by the shell**, because I passed markdown containing backticks through `node -e` inside a quoted shell string. One of them reverted an uncommitted draft of the handover and lost it | **Fixed in method, not worked around:** the edits now go through a script **file** written with a quoted heredoc, which the shell does not expand. The lost draft was rewritten in full. **Cost: about four wasted calls and one rewrite**, all of it before the PR, none of it reaching a committed file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Nothing in these two documents needs a person.** The release's own twelve outstanding items are in the cut's plan, the record's *What this record cannot say* and section 5 of the handover. **Every one of them is Lutan's or another person's**, and the oldest is now six releases and 57 release notes deep | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-05

### Manual verification

Manual verification by: n/a: two internal markdown documents — nothing is served, imported or rendered to a user, and the release they describe was verified on the deployed build rather than here. **The release's own twelve outstanding items belong to the cut's plan and its signature, not to this one**, and are deliberately not copied here

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: Claude (release manager)  Date: 2026-12-05
