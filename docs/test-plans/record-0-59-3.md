# Feature test plan — record-0-59-3

## Header

| | |
|---|---|
| Feature | The `0.59.3` release record and the handover after it |
| Backlog item | `docs/backlog.md` → none — `docs/release-procedure.md` §8, *Record it* |
| Branch / worktree | `claude/cut-release-0-59-3` @ `C:\Development\Animal_Shelter_cut-release-0-59-3` (the cut's own worktree, reused — paperwork rule 2) |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-22 |
| Carries a migration? | no |
| Tested at SHA | `aaccc17ab` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — two documents: the `0.59.3` record, and the handover rewritten as a delta after it, replacing the `0.59.2` edition
- [x] Files/areas touched listed — `docs/releases/2026-12-22-0-59-3.md` (new), `docs/release-handover.md`, this plan. No code, no migration, no `src/`, no `worker/`
- [x] Cards affected identified — none; documents change no access and no card
- [x] Anything explicitly **out of scope** written down — (a) the **fixes** for the Pi's swap limits and its missing diagnostics, which are `#pimem` t1–t3, filed on Lutan's instruction and not built here; (b) the `supplier_payees` list entry, named and not fixed, because a release writes no commits; (c) adding `0600`/`0601` to `check-release-order.mjs`'s register, which is a code change and belongs to a stream; (d) whether the shelter's Website setting should be on — **his setting, his question**; (e) the eight plans awaiting a person, which belong to their own plans and their own signatures and are **listed** in the record rather than copied into this plan's table

**The release was deployed and verified before this PR existed.** It is bookkeeping, not a gate, and must never be presented as one.

**The finding the handover leads with, and why:** two of this release's five migrations dropped columns the then-live `0.59.2` code still read, and **every guard passed** — `check-release-order.mjs` holds one register entry in each direction and neither file was in it. The only thing that knew was `apply-migrations.mjs`'s eleven consumer warnings, which say in their own note that they cannot tell a harmless file from one that must follow its code. The window was real and is measured in the record.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — run: merged `origin/main` at `aaccc17ab`, the cut's own merge commit, no conflict
- [ ] `node scripts/gates.mjs` — n/a: documents only. `check-docs-only.mjs` gates the heavy CI jobs on exactly this, and paperwork rule 1 says not to touch code to make a check run
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit
- [x] `node scripts/check-release-handover.mjs` — run before opening the PR
- [x] `node scripts/check-test-plan.mjs --base origin/main` run the way CI runs it, **redirected to a file and read by its own exit code** — this release lost an hour to reading `tail`'s status instead of a script's, twice

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `--status` reviewed — recorded in the record: after the apply, production and UAT each read **`604 applied, 0 pending`** with checksums intact, and dev was already at 604. **This PR applies nothing**
- [ ] Applied to dev — n/a: no migration in this PR
- [ ] File is re-runnable — n/a: no migration in this PR; each of the release's five declares itself re-runnable in its own header, read rather than assumed
- [ ] Existing rows still read correctly — n/a: this PR reads no database
- [ ] Constraints exercised against real rows — n/a: no migration in this PR
- [ ] Down-migration written, or why not — n/a: no migration in this PR. **For the release as a whole there can be none for `0600` and `0601`: both drop columns**, which the record states plainly rather than implying the usual additive shape

## 4. Functional checks

- [x] Happy path works end to end — both documents render as GitHub markdown; the record's tables and the handover's sections were read back after writing
- [ ] Data persists — n/a: documents
- [ ] Create / edit / delete all exercised — n/a: no CRUD surface
- [ ] Empty state renders sensibly — n/a: no screen
- [ ] Invalid input rejected — n/a: no input
- [x] Boundary cases checked — the handover is **71 lines, well under the 150-line limit** paperwork rule 4 sets, and every figure in the record is quoted from a command's output rather than carried from the previous release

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

- [x] The pages nearest the change still work — n/a by shape, and checked anyway: all three environments answer `0.59.3` at `/api/version` and all three Pi clones sit at `aaccc17ab`
- [x] Any shared file touched checked from a second place — `docs/release-handover.md` is read by `check-release-handover.mjs`, run in §2
- [x] Nothing merged from `main` was broken by this branch — `main` has not moved since the cut merged, confirmed by `git log --oneline -1`

## 7. Documentation

- [x] Backlog item ticked **on this branch** — n/a by shape: a record closes no backlog item. **`#pimem` was filed on the `backlog` branch** (commit `55135c48b`), on his instruction and with the text shown to him, never written and then reported
- [x] Non-obvious design choices recorded — the record and the handover are themselves the record. One decision worth naming: the **production apply was deliberately held back** until the Pi build could follow it, rather than applied up front with the others, to bound the window in which old code met new schema
- [x] `README.md` still accurate — unchanged by paperwork
- [ ] **Release notes.** — n/a: nobody using the app sees a release record, a handover or a test plan. The 4 notes of this release were published by the cut
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — and three were corrected by measuring rather than published: **(1)** I started to write that production's service had been degraded by `npm ci` during its failed builds, then read `journalctl -u lanna-care` and found **zero** such lines, so the claim is now scoped to UAT where it was observed; **(2)** I wrote that the `audit` severity misreading had stood "for fifteen releases", then found the previous handover's §7 had already recorded it, so the record now credits that edition and claims only that this is the first release to quote the advisory count; **(3)** the public-page gate was traced to `/manifest.webmanifest` also redirecting, which rules out a website-pages fault and points at the shelter's own setting — the inference that it predates this release is **labelled as an inference**, not a reading

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — `aaccc17ab`, read on all three Pi clones
- [x] Deployed SHA matches the tested SHA — all three environments answer `aaccc17ab1987175fc7a7b21183f060136f3e9d2` at `/api/version`

### On the deployed build

- [x] Deployed to test — Worker `0.59.3` (Version `33f3125e`), Pi `lanna-care-test running`, asset check identical to the build
- [x] Smoke-tested on `test.lannacare.org` — `/api/version` and `/api/releases/current` both `0.59.3`
- [x] **Timezone-sensitive behaviour proved, not observed at a convenient hour** — `0599` re-owns `shelter_time_zone()`, the function every SQL day helper calls, and changes **no body, grant or `search_path`**, read from the file rather than inferred. The release ran across 20:00–22:00 Thai time, when Thailand and UTC differ, and nothing date-shaped misbehaved — but **no screen was read**, so that is context, not the proof
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: paperwork has no band or boundary
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the record quotes the OOM kill, the deploy logs, the lint, the purges and the icon counts verbatim
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — n/a: vacuous. **The shelter's Website setting is not public**, so every public page redirects to `/login`; the record sets out how that was established

### Deploy safety

- [x] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — `dbkodyyxxhtygxcxmfcu`, read in the `--plan` output and in the apply
- [x] `strip-baked-env: removed N env var(s)` seen in the deploy output — present on the test and UAT Workers
- [x] Any new secret/env var exists in the production Cloudflare environment — **no `wrangler.jsonc` var changed in this range** (`check-wrangler-var-steps.mjs --base a44c489a665d`), so nothing went live at a Pi build ahead of its guard

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: this PR contains no migration. **The release as a whole did, and that is finding 1:** `0601` and `0603` name consumer code shipping in this release, and `0600` and `0601` drop columns the previously live code read
- [x] `--env production --dry-run` run and clean — five `ok`, nothing FAILED; the same on UAT
- [x] For a **destructive or rewriting** migration only: a production backup exists and is fresh — **run, because this release qualifies**: newest dump 17 h old, present in **both** Drive and R2, confirmed before the dry-run
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — all five to `fsjagxmxjosauwmxwype` (UAT) and `dbkodyyxxhtygxcxmfcu` (production) **before** their builds, with production's held back to the last possible moment on purpose

### Rollback

- [x] Rollback position stated, **including what it does not cover** — the **code** rolls back cleanly: every reader had already moved onto `labels` and `is_vet`. **The schema does not.** `0600` drops the `_th` columns and `0601` drops `suppliers.is_clinic` and its unique index, so a rollback to `0.59.2` would put back code that reads columns no longer there — the same breakage as the window in finding 1, permanently. **A rollback of this release is a restore from backup, not a redeploy**, and that is why the backup was confirmed first

## Defects found

| # | What | Severity | Fixed? |
|---|---|---|---|
| 1 | Two migrations drop columns the live code reads, and `check-release-order.mjs`'s register knew about neither | high | **no** — the window is closed, the register gap is not. Needs a code change in a stream |
| 2 | The production Pi build was OOM-killed twice; the swap precondition passed because 2 GB of the Pi's 6 GB is `zram` | high | **the live Pi, yes** (15 GB of swap). `setup.sh` and the precondition, **no** — `#pimem` t1/t2 |
| 3 | The Pi stopped uncleanly mid-release and no cause can be established, because the NVMe's counters were never kept | medium | **no** — `#pimem` t3, his hands |
| 4 | `supplier-fk-flag` red on production for `supplier_payees`; second instance of the same omission | low | **no** — named, not fixed; a release writes no commits |
| 5 | Three exit codes read that belonged to a pipe or a redirect, one of which sent the cut PR red | medium | **yes** — habit changed mid-release: redirect to a file, and put `echo "$?"` inside the remote shell |
| 6 | `deploy-pi.sh`'s failure banner implies the old version keeps serving intact; `npm ci` has already replaced `node_modules` | low | **no** — observed on UAT, absent on production, recorded |

## Left for manual verification

| What | Why it needs a person | Where |
|---|---|---|
| Settings → Website save with a Thai field | it is the save that broke during the window, and the plan for the migration that broke it | `drop-th-columns` |
| Anything behind sign-in on production | no signed-in production session exists, and a release manager should not mint one | the record's own *cannot say* section |
| Whether the shelter's website should be public | it is Lutan's setting and his decision | finding 4 of the handover |
| A date on screen during Thai evening | `0599` touches the function every day helper calls | §8 above |
| The edge-cache `HIT` check in a real browser | `curl` sends no `locale` cookie and gets `BYPASS` every time | vacuous while the site is gated |

## Sign-off

Automated checks by: Claude (release manager session)  Date: 2026-12-22

Covers: the gates and scripts named in §2 and §8, every figure in the record, and the endpoint, database and journal reads behind each claim.

Manual verification by: pending: all five rows above — the Website save with a Thai field, anything behind sign-in on production, whether the public site should be on, a date on screen in Thai evening, and the edge-cache check in a real browser. Only the person who looked may tick them

Result: pass with accepted defects
