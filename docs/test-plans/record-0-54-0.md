# Feature test plan

---

## Header

| | |
|---|---|
| Feature | The `0.54.0` release record and the handover that replaces the `0.53.1` edition |
| Backlog item | `docs/backlog.md` → n/a: release paperwork closes no backlog item |
| Branch / worktree | `claude/cut-release-0-54-0` @ `C:\Development\Animal_Shelter_cut-release-0-54-0` — **the cut's own worktree and the cut's own branch, reused**, as paperwork rules 2 and 3 require |
| Dev server | n/a: two markdown documents and one correction, nothing served |
| PR | opened with this plan |
| Tested by / date | Claude (release manager), 2026-12-06 |
| Carries a migration? | no |
| Tested at SHA | `5ed5d1f63` — the deployed commit; this branch adds documents only |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — add `docs/releases/2026-12-06-0-54-0.md`, replace `docs/release-handover.md` with the edition after `0.54.0`, add this plan, and **correct one line of the already-merged cut plan that carried a false prediction**
- [x] Files/areas touched listed — those four files. **Nothing under `src/`, `worker/`, `supabase/` or `scripts/`**, so `check-docs-only.mjs` should gate the heavy CI jobs off
- [ ] Cards affected identified — n/a: documents. No card, activity or permission is read or changed
- [x] Anything explicitly **out of scope** written down — **six findings were reported and deliberately NOT fixed**, because a release ships what is on `main` and writes none of it (`0.41.1`): the `translations-unlisted` scanner's multi-column blind spot, `0482`'s stale consumer header, `deploy.mjs`'s recipient query reading `roles.key = 'admin'` instead of `roles.is_admin`, three merged PRs with no `stream-usage:` comment, the owed `trial-host-actions` release note, and five unfilled template placeholders in two merged plans. All six are in the record's *Defects* and the handover

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: no code changed, and this release's own gates ran on `b9e03be61` with `typecheck=0 lint=0 test=0 build=0`. A markdown-only branch cannot affect them
- [x] `node scripts/check-release-handover.mjs` — **exit 0**, *the handover names 0.54.0*, matching the newest record. Run before the PR was opened, as paperwork rule 3 requires
- [x] `node scripts/check-test-plan.mjs` — run and read, **before and after the cut plan's correction**, so the correction could not break the plan it edits. Exit 0 both times, with the one standing warning about `0482_shelter_own_words.sql` (defect 6's stale applied row, not a file)
- [x] `node scripts/worktree.mjs sync` — `origin/main` fast-forwarded in before the PR was opened
- [ ] CI green on the PR — pending: the PR does not exist at this line's writing; it is **merged on green without asking** (`CLAUDE.md`, *Every PR merges on green*). A documents PR skips the heavy jobs by design; `test-plan` is the one that matters here

## 3. Schema and data — *skip if no migration*

- [ ] Every line — n/a: this PR carries no migration. The release's ten (`0482`–`0491`) are recorded in the record, applied to **UAT first and production second** before any deploy, with `No drift` read explicitly on all three databases afterwards

## 4. Functional checks

- [x] Happy path works end to end — all three documents render as GitHub markdown: headings, tables and fenced blocks checked by reading the files back after writing them
- [ ] Create / edit / delete all exercised — n/a: documents
- [ ] Empty state renders sensibly — n/a: documents
- [ ] Invalid input is rejected — n/a: nothing takes input
- [x] Boundary cases checked — **the handover's length again, and this edition is inside it**: **150** lines against paperwork rule 4's ~100 aim and 150 limit, where `0.53.1`'s was 159 and recorded as over. The date needed no reconciling: the cut merged `2026-12-06T03:19:27Z` and the entry says `2026-12-06`, the same day in both clocks
- [x] Data persists — the record is a file in git, which is the point of it

### Role access matrix

- [ ] Every login above tested — n/a: no access surface
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: release paperwork is not a manual topic
- [ ] Translatable strings — n/a: internal English documents
- [ ] Mobile viewport (375px) — n/a: not served to a browser
- [ ] Browser console clean — n/a: no page driven from these files. **The browser WAS driven during this release**, against `cooperjaidee.org` signed out, and what it found is in the record
- [ ] Network clean — n/a: as above

## 6. Regression

- [x] The pages nearest the change still work — nothing is served from these files; the release itself was verified on all six hosts on both endpoints and is recorded
- [x] Any shared file touched checked from a second, unrelated page — `docs/release-handover.md` is read by `check-release-handover.mjs` and by `/plan-day`; the first was run here and exits 0. **The corrected cut plan is read by `check-test-plan.mjs`**, which was re-run after the edit for exactly that reason
- [x] Nothing merged from `main` was broken by this branch — the branch carries the cut plus documents only, and `sync` fast-forwarded `origin/main` in cleanly

## 7. Documentation

- [ ] Backlog item ticked — n/a: no item is closed by paperwork
- [ ] Non-obvious design choices as a decision file — n/a: nothing novel was decided here
- [x] `README.md` still accurate — unchanged by paperwork
- [ ] **Release notes.** — n/a: nobody using the app can see a release record or a handover; they are internal documents. **No shipped behaviour changed on this branch** — `0.54.0`'s eleven notes shipped in the cut, which is this same PR's earlier commits, and are published on `/releases`
- [x] Commit messages say why, not just what
- [x] **Claims in the record were measured, not reasoned** — every figure is pasted from the run that produced it: the gates line, three migration statuses, two dry-runs, four deploy logs, Lutan's own log, three `wrangler deployments list` reads, six hosts on both endpoints, three drift checks, the icon sync, the Pi's `free -h` before each build, and the browser's own reading of the signed-out public pages. Where something was not read it is in *What this record cannot say* instead

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the commit that was deployed — `5ed5d1f63`
- [x] Deployed SHA matches the tested SHA — read from each deploy's own `deploy: <env> → Supabase project <ref> (<sha>)` line
- [ ] Timezone-sensitive behaviour proved — n/a: nothing on this branch derives a value from the clock
- [ ] Boundary or banding change — n/a: no threshold or band
- [x] **Evidence pasted into this plan and the record is the tool's actual output, unedited**
- [x] Public pages re-checked after a cache purge — both purges exit 0, every probed asset HTTP 200 at 99513 bytes with a `CF MISS`, and `check-assets.mjs` read identical-to-the-build on each clone. **And `cooperjaidee.org` was loaded signed out in a real browser:** 307 to `/platform/about`, HTTP 200, 54,213 bytes, rendering `฿200` and `฿2,400`

### Deploy safety

- [x] `deploy: production → Supabase project <ref>` line read and the ref matches production — `dbkodyyxxhtygxcxmfcu` (`5ed5d1f63`), read from Lutan's own terminal
- [x] `strip-baked-env: removed N env var(s)` seen — **`removed 23`, the predicted figure, unchanged since `0.49.1`**
- [x] Any new secret/env var exists in the production Cloudflare environment — none new this release
- [x] **The deploy refused once before it ran, and that is recorded rather than smoothed over** — `main and origin/main differ (0 behind / 1 ahead)` on Lutan's first press, because the backlog session shares this checkout and each `git merge backlog` leaves `main` ahead for the ~9 seconds before the push hook lands. Nothing was built, uploaded or mailed. **Re-verified with `--plan` before handing the command back**, which runs every guard and stops before building. In the record as *Three touches, not two*, filed as `#syncr`
- [x] **The Server Actions key matches across the two machines** — the production Worker printed `cbd55beae8d8 (the Pi's build must print the same)` and the production Pi printed the same fingerprint

### Migration ordering — *skip if no migration*

- [ ] Every line — n/a: this PR carries no migration. The release's ordering is recorded, and so is **the one prediction about it that was wrong**: `0486` failed its dry run on a column `0484` adds, which the correction to the cut plan now states in place

### Rollback

- [x] Rollback position stated, including what it does not cover — **this branch is revertible with no effect on anything served.** The release's own position is in the record: `deploy-pi.sh --ref 0396699a0` on each clone, `wrangler rollback --env production` for the Worker only, **neither reverts a migration, and the email cannot be unsent**

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | none | No defect in these three documents | — |
| 2 | medium — mine, in an already-merged document | **The cut plan and the cut PR both predicted ZERO dry-run failures and called it MEASURED. There was one**, and the prediction's method is why: the grep behind it asked after cross-file references to tables, views and functions and never asked after columns, so `0486`'s dependency on a column `0484` adds was in the one category it skipped | **Corrected in place in this PR**, dated, with the mechanism written out rather than the line quietly deleted. Not a deploy fault: all ten applied `ok` on both databases |
| 3 | low — a release-process cost, not a document defect | **The release cost Lutan two presses rather than one**, the first refused by the clean-main guard inside a merge-to-push window opened by another session in the same checkout | **Accepted and recorded, not fixed here.** The window was closed by asking that session to hold, and the whole command re-verified with `--plan`. The durable half — the guard runs once, so a merge arriving mid-build is not caught at all — is filed as `#syncr` |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Nothing in these three documents needs a person.** The release's outstanding items are in the cut's plan, the record's *What this record cannot say* and the handover | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-06

### Manual verification

Manual verification by: n/a: three internal markdown documents — nothing is served, imported or rendered to a user, and the release they describe was verified on the deployed build rather than here

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: Claude (release manager)  Date: 2026-12-06
