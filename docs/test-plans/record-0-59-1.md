# Feature test plan — record-0-59-1

## Header

| | |
|---|---|
| Feature | The `0.59.1` release record and the handover after it |
| Backlog item | `docs/backlog.md` → none — `docs/release-procedure.md` §8, *Record it* |
| Branch / worktree | `claude/record-0-59-1` @ `C:\Development\Animal_Shelter_Cut-release-0-59-1` (the cut's own worktree, reused — paperwork rule 2) |
| Dev server | not started — documents only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-21 |
| Carries a migration? | no |
| Tested at SHA | `6d3bf5f55` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — two documents: the `0.59.1` record, and the handover rewritten as a delta after it, replacing both `0.59.0` editions
- [x] Files/areas touched listed — `docs/releases/2026-12-21-0-59-1.md` (new), `docs/release-handover.md`, this plan. No code, no migration, no `src/`, no `worker/`
- [x] Cards affected identified — none; documents change no access and no card
- [x] Anything explicitly **out of scope** written down — (a) `tax-and-currency.md`'s unfilled Branch / worktree row, named as a gap and left for the planner because a release writes no commits; (b) `#nodep` step 2, deliberately not folded in — see the handover's section 6 for why; (c) the 24 plans awaiting a person, which belong to their own plans and their own signatures and are **listed** in the record rather than copied into this plan's own table

**The release was deployed and verified before this PR existed.** It is bookkeeping, not a gate, and must never be presented as one.

**The finding this PR records, and the reason the handover is mostly about it:** `0.59.0` answered two deferred-note questions correctly and they came back anyway, because it answered them through `--deferred-reviewed` — a gate on writing, not a record. `0.59.1` wrote both answers into `docs/deferred-notes-settled.json` instead, which is what the runbook asks for, and the check now reports *Carried from earlier releases, unanswered: none*.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — n/a by shape: this is the cut's own worktree, re-branched from `origin/main` at `6d3bf5f55` after #2608 merged, so there is nothing to merge in
- [ ] `node scripts/gates.mjs` — n/a: documents only. `check-docs-only.mjs` gates the heavy CI jobs on exactly this, and paperwork rule 1 says not to touch code to make a check run
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit
- [x] `node scripts/check-release-handover.mjs` — run before opening the PR: *Current: the handover names 0.59.1*
- [x] `node scripts/check-test-plan.mjs --base origin/main` — *the plan is complete and correct*, with the items still awaiting a person listed as such

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `--status` reviewed — recorded in the release record: production, UAT and dev each read **`593 applied, 0 pending`**, and `--drift` answers `No drift: <env> matches origin/main` on all three. This PR applies nothing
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
- [x] Boundary cases checked — the handover is **112 lines, under the 150-line limit** paperwork rule 4 sets and close to its ~100 aim, and every figure in the record is quoted from a command's output rather than carried from the previous release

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

- [x] The pages nearest the change still work — n/a by shape, and checked anyway: all three environments answer `0.59.1` at `/api/releases/current`, which is the endpoint that reads the register the cut wrote
- [x] Any shared file touched checked from a second place — `docs/release-handover.md` is read by `check-release-handover.mjs`, run in §2
- [x] Nothing merged from `main` was broken by this branch — `origin/main` was re-read immediately before branching and again before committing; it has not moved from `6d3bf5f55` since the cut merged

## 7. Documentation

- [x] Backlog item ticked **on this branch** — n/a by shape: a record closes no backlog item
- [x] Non-obvious design choices recorded — the record and the handover are themselves the record; the deferred-note finding is stated in both rather than in a separate decision file
- [x] `README.md` still accurate — unchanged by paperwork
- [ ] **Release notes.** — n/a: nobody using the app sees a release record, a handover or a test plan. The 25 notes of this release were published by the cut
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — every figure in the record is quoted from the command that produced it. Two were corrected while writing: the PR count (`git log --merges` answers 94, which counts sync merges; `release-prs.mjs` answers **50**, and that is the figure), and the pending-plan count (26 `pending:` lines, two of them `0.59.0`'s own cut and record plans, so **24** belong to this release)

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — `6d3bf5f55`, read on all three Pi clones and in the production deploy's own `built from 6d3bf5f55d27` line
- [x] Deployed SHA matches the tested SHA — all three environments answer `6d3bf5f55d271887e0ec86b0337da31371fdfa85` at `/api/version`

### On the deployed build

- [x] Deployed to test — Worker Version `f44299c5`, Pi `lanna-care-test running`, serving `0.59.1`
- [x] Smoke-tested on `test.lannacare.org` — `/api/version` and `/api/releases/current` both `0.59.1`, served by `pi`
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour** — n/a: this PR ships documents, which have no time-dependent behaviour. The release's own time-zone work (`0589`) is recorded in the record as applied but **not yet read by anything**
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no band or boundary
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [x] Public pages re-checked after a cache purge — both production zones and the test/UAT zone purged, exit 0, each re-checked stylesheet HTTP 200 and *identical to the build*
- [ ] The edge-cache check in a real browser — pending: it needs a `locale` cookie, which curl does not send, so it was not done. Named in the record as not verified

### Deploy safety

- [x] `deploy: production → Supabase project <ref>` read and it **matches production** — `dbkodyyxxhtygxcxmfcu`
- [x] `strip-baked-env: removed N env var(s)` seen — **23**, on all three Worker builds
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: this release adds none, and **no `wrangler.jsonc` var changed in the range**

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — n/a: no migration in this PR. The release's thirteen were applied to all three databases **before every build**, which is the order the record states and the deploys confirm
- [x] `--env production --dry-run` run and clean — before the apply; the two FAILEDs were the dependency artefact, each naming the earlier file that provides what it reads
- [x] For a **destructive or rewriting** migration only: a production backup exists and is fresh — `0581` dropped `clinic_id_map`; its precondition was checked on dev before the file was written, it takes no cascade, and it carries rebuild SQL in its own header
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — in the record, per database

### Rollback

- [x] Rollback position stated, **including what it does not cover** — the code rolls back to `aa093bff6` by redeploying it. **The schema does not**: `0581` dropped `clinic_id_map` with no down-migration for its rows, so "rollback available" is true of the code and false of that table from the moment `0581` ran. Everything else in the thirteen is additive or a replaced function body

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `check-deferred-notes.mjs` re-raised two questions `0.59.0` had already answered, because that release answered them through `--deferred-reviewed` only | **fixed** — both written into `docs/deferred-notes-settled.json` in the cut PR, and the check now reports *unanswered: none*. The handover names the script change that would stop it recurring a third time |
| 2 | low | `check-test-plan.mjs --finished` names five never-completed lines, four of which are the checker reading the template's own guidance prose | accepted and stated, the same reading `0.59.0` recorded. Only `tax-and-currency.md:84` is a real unfilled field, and it is for the planner |
| 3 | medium | 24 of this release's plans are `pending:` on manual verification | accepted and recorded by name in the record, which is what *"take note of gaps in test"* asked for. None is a failure |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Thai wording across this release** — seven plans wait on a Thai reader. Eleventh release running | a Thai speaker, on `test.lannacare.org` |
| 2 | **Settings → System status on production** — twentieth release unseen, and this one added the waiting graph to that page | a person signed in as Admin on production |
| 3 | **Anything behind sign-in**, which was also unchecked in `0.58.0` and `0.59.0`; the three now stack | a person signed in on production |
| 4 | **The edge cache**, which needs a real browser with a `locale` cookie | the browser pane or his own Chrome |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-21

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the four rows above; only the person who looked may tick this

Manual verification by: pending: the four rows above — Thai wording, the System status tiles, anything behind sign-in on production, and the edge-cache check in a real browser

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-21
