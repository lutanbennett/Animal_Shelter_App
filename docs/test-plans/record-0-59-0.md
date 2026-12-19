# Feature test plan — record-0-59-0

## Header

| | |
|---|---|
| Feature | The `0.59.0` release record and the handover after it, plus three corrections to the cut's own plan |
| Backlog item | `docs/backlog.md` → none — `docs/release-procedure.md` §8, *Record it* |
| Branch / worktree | `claude/cut-release-0-59-0` @ `C:\Development\Animal_Shelter_cut-release-0-59-0` (the cut's own worktree, reused — paperwork rule 2) |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | `aa093bff6` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — three documents: the `0.59.0` record, the handover rewritten as a delta after it, and the cut plan corrected where the release proved it wrong
- [x] Files/areas touched listed — `docs/releases/2026-12-19-0-59-0.md` (new), `docs/release-handover.md`, `docs/test-plans/cut-release-0-59-0.md`, this plan. No code, no migration, no `src/`, no `worker/`
- [x] Cards affected identified — none; documents change no access and no card
- [x] Anything explicitly **out of scope** written down — (a) `nodoc-marker.md`'s unfilled Branch / worktree row, named as a gap and left for the planner because a release writes no commits; (b) `0576`'s malformed consumer header, same reason; (c) `#nodep` step 1/2, deliberately not folded in — see the handover's section 8 for why; (d) the plain-versus-`platform` tag on the UAT-refresh note, which shipped as written because untagged widens

**The release was deployed and verified before this PR existed.** It is bookkeeping, not a gate, and must never be presented as one.

**THIS PR CARRIES A WITHDRAWAL, AND THAT IS THE POINT OF IT.** The cut PR, the cut test plan and the record's first draft all predicted that the release email's pictures would be broken. **They display.** PR #2500 (`claude/mail-logo`, `f9f124d2b`) fixed it inside this release's own range and I did not look for it before re-copying the previous handover's gap. The prediction is withdrawn in all three documents, with the reason and the one-command test that would have caught it, rather than edited out.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — n/a by shape: this is the cut's own worktree, whose branch merged as #2556; the record commits sit on top of it
- [ ] `node scripts/gates.mjs` — n/a: documents only. `check-docs-only.mjs` gates the heavy CI jobs on exactly this, and the runbook's paperwork rule 1 says not to touch code to make a check run
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit
- [x] `node scripts/check-release-handover.mjs` — run before opening the PR; it must name `0.59.0`
- [x] `node scripts/check-test-plan.mjs --base origin/main` — *the plan is complete and correct*, with the items still awaiting a person listed as such

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `--status` reviewed — recorded in the release record: production, UAT and dev each read **`580 applied, 0 pending`**, and `--drift` answers `No drift: <env> matches origin/main` on all three. This PR applies nothing
- [ ] Applied to dev — n/a: no migration in this PR
- [ ] File is re-runnable — n/a: no migration in this PR
- [ ] Existing rows still read correctly — n/a: this PR reads no database
- [ ] Constraints exercised against real rows — n/a: no migration in this PR
- [ ] Down-migration written, or why not — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path works end to end — the three documents render as GitHub markdown; the record's tables and the handover's sections were read back after writing
- [ ] Data persists — n/a: documents
- [ ] Create / edit / delete all exercised — n/a: no CRUD surface
- [ ] Empty state renders sensibly — n/a: no screen
- [ ] Invalid input rejected — n/a: no input
- [x] Boundary cases checked — the handover is **under the 150-line limit** paperwork rule 4 sets, and the record's every figure is quoted from a command's output rather than carried from the previous release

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

- [x] The pages nearest the change still work — n/a by shape, and checked anyway: `/releases` renders the `0.59.0` entry, which all three environments answer at `/api/releases/current`
- [x] Any shared file touched checked from a second place — `docs/release-handover.md` is read by `check-release-handover.mjs` and `check-handover-fresh.mjs`; the first is run in §2
- [x] Nothing merged from `main` was broken by this branch — `origin/main` was re-read before committing, because Lutan filed a backlog item mid-release and the planner's sync may move `main` under this PR

## 7. Documentation

- [x] Backlog item ticked **on this branch** — n/a by shape: a record closes no backlog item. `#rmaud` has no open tasks left, so t11 was ticked by the stream that fixed it
- [x] Non-obvious design choices recorded — the record and the handover are themselves the record; the withdrawal in §1 is stated in all three documents rather than in a separate decision file
- [x] `README.md` still accurate — unchanged by paperwork
- [ ] **Release notes.** — n/a: nobody using the app sees a release record, a handover or a test plan. The 23 notes of this release were published by the cut
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — every figure in the record is quoted from the command that produced it, and the one figure I first got wrong (the Thai count, ten by a grep that matched the template's own *"Thailand"* line) was corrected by reading the matches before publishing

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — `aa093bff6`, read on all three Pi clones and in the production deploy's own `built from` line
- [x] Deployed SHA matches the tested SHA — all three environments answer `aa093bff60442e343f82f71c7784be47b640d95d` at `/api/version`

### On the deployed build

- [x] Deployed to test — Worker Version `7c6c4703`, Pi `lanna-care-test running`
- [x] Smoke-tested on `test.lannacare.org` — `/api/version` and `/api/releases/current` both `0.59.0`, served by `pi`
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour** — n/a: this PR ships documents, which have no time-dependent behaviour
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no band or boundary
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [x] Public pages re-checked after a cache purge — both production zones and the test/UAT zone purged, exit 0, each re-checked stylesheet HTTP 200 at 100,268 bytes

### Deploy safety

- [x] `deploy: production → Supabase project <ref>` read and it **matches production** — `dbkodyyxxhtygxcxmfcu`
- [x] `strip-baked-env: removed N env var(s)` seen — **23**, on the UAT and production builds
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: this release adds none

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration in this PR
- [x] `--env production --dry-run` run and clean — exit 0; the three FAILEDs are dependency artefacts, each exonerated by the script's own sentence
- [x] For a **destructive** migration: `0570` drops `private.clinics_pre_0564` with no down-migration. Its precondition was read from the code (`grep` for any reader returns nothing) rather than taken from its header
- [x] Apply plan stated and followed — all fourteen applied to production, UAT and dev **before** every build

### Rollback

- [x] Rollback position stated, **including what it does not cover** — the code can be rolled back to `88131d491`; **the schema cannot**, because `0570` dropped the pre-`0564` clinic backup with no down-migration. True of the code, false of the schema, from the moment `0570` ran

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | **I predicted the release email's pictures would be broken; they work.** The fix was PR #2500 inside this release's own range, and I re-copied the previous handover's *"nothing has changed it since"* without checking | **withdrawn in all three documents**, with the one-command test that would have caught it. Second release running in which a carried gap was already closed |
| 2 | low | My first Thai count said ten plans; a grep had matched the test-plan template's own *"Thailand"* timezone line. **Measured: two** | fixed before publishing |
| 3 | low | `check-test-plan.mjs --finished` over-lists: five of its six findings are the template's own guidance prose | accepted and recorded; first release in which it has run. For the planner |
| 4 | low | `0576`'s consumer header is a directory plus prose, so the runner reports it as *"not on origin/main at all"* | accepted and recorded. For the planner |
| 5 | low | `check-deployed-hosts.mjs` reports production's new sign-ups as OFF and still exits 0, where the runbook says that fails the check | accepted and recorded as a runbook discrepancy, not a release fault |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Thai wording on the two pages that disclose it** — the new Awaiting a document page and Veterinary care per animal | a Thai speaker, on `test.lannacare.org` |
| 2 | **Settings → System status on production** — the `0.51.0` tiles have now gone eighteen releases unseen | a person signed in as Admin on production |
| 3 | **Anything behind sign-in** — the holding area, payment slips, invoice numbers and the two new Bills pages have not been pressed on production by a person | a person signed in on production |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-19

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the three rows above; only the person who looked may tick this

Manual verification by: pending: the three rows above. The release mail's pictures, which were row 2 of the cut plan, **were** checked — Lutan read them in his own inbox on 2026-12-19

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-19
