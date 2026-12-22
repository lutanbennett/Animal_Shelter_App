# Feature test plan — record-0-59-2

## Header

| | |
|---|---|
| Feature | The `0.59.2` release record and the handover after it |
| Backlog item | `docs/backlog.md` → none — `docs/release-procedure.md` §8, *Record it* |
| Branch / worktree | `claude/cut-release-0-59-2` @ `C:\Development\Animal_Shelter_cut-release-0-59-2` (the cut's own worktree, reused — paperwork rule 2) |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-22 |
| Carries a migration? | no |
| Tested at SHA | `a44c489a665d` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — two documents: the `0.59.2` record, and the handover rewritten as a delta after it, replacing the `0.59.1` edition
- [x] Files/areas touched listed — `docs/releases/2026-12-22-0-59-2.md` (new), `docs/release-handover.md`, this plan. No code, no migration, no `src/`, no `worker/`
- [x] Cards affected identified — none; documents change no access and no card
- [x] Anything explicitly **out of scope** written down — (a) the **fix** for the tenancy finding, which is a migration and a harness and has its own planned stream (`time-zone-function-owner`, `0599`); (b) `#nodep` step 2, deliberately not folded in — the handover's section 7 says why; (c) the seven plans awaiting a person, which belong to their own plans and their own signatures and are **listed** in the record rather than copied into this plan's own table; (d) filing anything in the backlog for the finding or for `0598`'s checksum drift — **Lutan was asked and did not answer, so nothing was written**

**The release was deployed and verified before this PR existed.** It is bookkeeping, not a gate, and must never be presented as one.

**The finding this PR records, and the reason the handover leads with it:** `0597` made `shelter_time_zone()` a `SECURITY DEFINER` function and left it owned by `postgres`, so the strict tenancy lint went from **0 flagged** (`0.59.1`) to **1**, on production and test alike. Its two sibling migrations `0595` and `0596` each added their own allow-list entry, which is why the allowed count went 42 → 44 — so this is one file's omission, not a gap in the rule. It is **not a leak** (no arguments, one column, `current_shelter_id()` only) and the release was not held for it, because the migration was already applied and deploying the code widens nothing.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — run: fast-forwarded `a38235cfe..a44c489a6` and pushed, so this branch carries the cut's own merge commit and nothing else
- [ ] `node scripts/gates.mjs` — n/a: documents only. `check-docs-only.mjs` gates the heavy CI jobs on exactly this, and paperwork rule 1 says not to touch code to make a check run
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit
- [x] `node scripts/check-release-handover.mjs` — run before opening the PR: *Current: the handover names 0.59.2*
- [x] `node scripts/check-test-plan.mjs --base origin/main` run the way CI runs it

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `--status` reviewed — recorded in the release record: after the apply, production, UAT and test each read **`599 applied, 0 pending`**, and `--drift` answers `No drift: <env> matches origin/main` on all three. **This PR applies nothing**
- [ ] Applied to dev — n/a: no migration in this PR
- [ ] File is re-runnable — n/a: no migration in this PR
- [ ] Existing rows still read correctly — n/a: this PR reads no database
- [ ] Constraints exercised against real rows — n/a: no migration in this PR
- [ ] Down-migration written, or why not — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path works end to end — both documents render as GitHub markdown; the record's tables and the handover's sections were read back after writing
- [ ] Data persists — n/a: documents
- [ ] Create / edit / delete all exercised — n/a: no CRUD surface
- [ ] Empty state renders sensibly — n/a: no screen
- [ ] Invalid input rejected — n/a: no input
- [x] Boundary cases checked — the handover is **66 lines, well under the 150-line limit** paperwork rule 4 sets, and every figure in the record is quoted from a command's output rather than carried from the previous release

### Role access matrix

Documents only; no card is under test and no login reads these files.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| any | these files | nothing — they are repository documents, not app pages | n/a: no app surface in this PR |

- [ ] Every login above tested — n/a: no app surface
- [ ] A login that should not have access is blocked server-side — n/a: no app surface

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual describes features, not release paperwork
- [ ] Translatable strings — n/a: repository documents are English only
- [ ] Mobile viewport (375px) — n/a: no screen
- [ ] Browser console clean — n/a: no screen
- [ ] Network clean — n/a: no screen

## 6. Regression

- [x] The pages nearest the change still work — n/a by shape, and checked anyway: all three environments answer `0.59.2` at `/api/releases/current`, which is the endpoint that reads the register the cut wrote
- [x] Any shared file touched checked from a second place — `docs/release-handover.md` is read by `check-release-handover.mjs`, run in §2
- [x] Nothing merged from `main` was broken by this branch — `sync` fast-forwarded to `a44c489a6` with no conflict, and `main` has not moved since the cut merged

## 7. Documentation

- [x] Backlog item ticked **on this branch** — n/a by shape: a record closes no backlog item
- [x] Non-obvious design choices recorded — the record and the handover are themselves the record; the tenancy finding and its quiet-failure trap are stated in both rather than in a separate decision file, and the fix's own stream will carry a decision file
- [x] `README.md` still accurate — unchanged by paperwork
- [ ] **Release notes.** — n/a: nobody using the app sees a release record, a handover or a test plan. The 9 notes of this release were published by the cut
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — every figure in the record is quoted from the command that produced it. Three were settled by reading rather than assuming: the tenancy count is **1 flagged, 44 allowed** on production *and* test (both run, not one inferred from the other); the `0.59.1` comparison figure of **0 flagged** was read out of that release's own record rather than remembered; and the absent `checkout still the one cleared` line on the **test** deploy was traced to test being the unguarded environment rather than filed as a missing step

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — `a44c489a665d`, read on all three Pi clones and in all three Worker deploys' own `built from a44c489a665d` lines
- [x] Deployed SHA matches the tested SHA — all three environments answer `a44c489a665da850e4eac47af6a8544ad36ee15f` at `/api/version`

### On the deployed build

- [x] Deployed to test — Worker Version `f256e200`, Pi `lanna-care-test running`, serving `0.59.2`
- [x] Smoke-tested on `test.lannacare.org` — `/api/version` and `/api/releases/current` both `0.59.2`
- [x] **Timezone-sensitive behaviour proved, not observed at a convenient hour** — this release carries the midnight-date fix (`#regst` t6) and `shelter_time_zone()` reading the shelter's own row (`t7`). Proved by `0593`'s own unit tests and by reading the changed function bodies, not by the hour the deploy ran. **And the limit is stated rather than glossed:** every shelter is `Asia/Bangkok`, so the *new* read in `0597` cannot be distinguished from its own fallback on today's data — which is the whole of finding 1
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: paperwork has no band or boundary
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the record quotes the deploy logs, the lint and the drift checks verbatim
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — pending: the edge-cache check in a real browser. `curl` sends no `locale` cookie and gets `BYPASS` every time, so the purge's own re-check (HTTP 200, 100,399 bytes, CF MISS on every host) stands in for it

### Deploy safety

- [x] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — `dbkodyyxxhtygxcxmfcu`, read in Lutan's own deploy output
- [x] `strip-baked-env: removed N env var(s)` seen in the deploy output — **23** on all three Workers
- [x] Any new secret/env var exists in the production Cloudflare environment — **no `wrangler.jsonc` var changed in this range** (`check-wrangler-var-steps.mjs --base 6d3bf5f55`), so nothing went live at a Pi build ahead of its guard

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: this PR contains no migration. The release as a whole carried six, applied before every build
- [x] `--env production --dry-run` run and clean — six `ok`, nothing FAILED
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: **nothing in this range is destructive or rewriting**, read from each file's own header and SQL
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — all six to `dbkodyyxxhtygxcxmfcu` **before** every build; test and UAT already held them

### Rollback

- [x] Rollback position stated, **including what it does not cover** — all six migrations are additive, so rolling the code back to `0.59.1` leaves unread columns, functions and tables and nothing broken. **What it does not cover:** `0593` re-points live function bodies at `shelter_today()`, so a code rollback keeps the corrected dates — the desired direction anyway; and `0597`'s ownership finding is a property of the *schema*, so a code rollback does not clear it

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | **The strict tenancy lint went from 0 flagged to 1**: `0597` left `shelter_time_zone()` a `SECURITY DEFINER` function owned by `postgres`, on production and test alike. It is also the red `tenancy-catalogue.yml` nightly since 2026-12-21 | accepted for this release, **not** silently. Not a leak; the migration was already applied, so the state existed before the deploy and the code widens nothing. A stream is planned (`time-zone-function-owner`, `0599`) and its brief carries the quiet-failure trap the fix has to clear |
| 2 | low | **The first test Worker deploy exited 1 with a 0-byte log**, having built and uploaded nothing: `tee <log> \| tail -0` kills `tee` on a broken pipe and node's write with it | **fixed by re-running** with `> <log> 2>&1`, which went through first time. Release manager's own mistake; recorded in the record and the handover because the empty log is the only tell |
| 3 | low | **Dev reads `EDITED AFTER APPLY` on 8 files** (`0567`, `0571`, `0573`, `0574`, `0583`, `0586`, `0588`, `0598`) | accepted. **Production and UAT both read *every applied file with a recorded checksum still matches***, so this release is unaffected. `#mdryr` t5 names seven; `0598` is new and **no backlog item was written for it — Lutan was asked and did not answer** |
| 4 | low | `check-deployed-hosts.mjs` reports production sign-ups **OFF** and exits 0, where the runbook's prose says that state fails | accepted — the script's own comment says production fails when sign-ups are *allowed*, and OFF is the intended state. **Third consecutive release to record the same discrepancy in the prose, not the software** |
| 5 | medium | **Seven of the 21 test plans in this range are `pending:` on manual verification**, and one of them is `0.59.1`'s own record — so the manual gap is now **two releases deep** | accepted and recorded, which is exactly what *"not down gaps in test"* asked for. None is a `Result: fail`; none is a defect in the software |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Thai wording, and the new EN / ไทย button on the tap pages.** `labels-readers` is `pending:` specifically on a Thai reader. **Twelfth release running** | a Thai speaker, on `test.lannacare.org` |
| 2 | **Settings → System status on production** — the `0.51.0` tiles, now **twenty-one** releases unseen | a person signed in as Admin on production |
| 3 | **Anything behind sign-in on production** — four releases stacked now (`0.58.0`, `0.59.0`, `0.59.1`, `0.59.2`). This release adds uploader names on Files and Uploads not yet filed, remembered slip names, and the email-body reader on two inboxes | a person signed in on production |
| 4 | **The edge-cache check in a real browser** — `curl` gets `BYPASS` every time and proves nothing | Lutan's own browser, reading `x-lanna-cache` and `x-lanna-served-by` on two loads |
| 5 | **The seven pending plans themselves**, listed in the record by name with what each waits for | the people each plan names — one is Lutan's own read (`email-body-reading`) |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-22

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the five rows above; only the person who looked may tick this

Manual verification by: pending: all five rows — Thai wording and the new tap-page language button, the System status tiles, anything behind sign-in on production, the edge-cache check in a real browser, and the seven plans still pending in this range. Only the person who looked may tick them

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-22
