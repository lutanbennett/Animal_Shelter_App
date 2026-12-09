# Feature test plan

## Header

| | |
|---|---|
| Feature | The `0.55.1` release record and the handover after it — two documents, one PR (paperwork rules 2 and 3) |
| Backlog item | n/a: the record is procedure, not a backlog item (`docs/release-procedure.md` §8) |
| Branch / worktree | `claude/record-0-55-1` @ `C:\Development\Animal_Shelter_cut-release-0-55-1` — **the cut's own worktree, reused**, per paperwork rule 2 |
| Dev server | n/a: documents only |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | the tip of this branch; branched from `origin/main` at `0ebad0b6e`, the deployed commit |

## 1. Scope and risk

- [x] Change is described in one sentence — add `docs/releases/2026-12-09-0-55-1.md` and rewrite `docs/release-handover.md` as the delta after `0.55.1`
- [x] Files/areas touched listed — those two files and this plan. Nothing under `src/`, `worker/`, `scripts/` or `supabase/`
- [ ] Cards affected identified — n/a: documents only
- [x] Anything explicitly **out of scope** written down — **the release is already deployed and verified; this PR is bookkeeping and is not a gate.** `#stgpr`'s stale sentence and the `storage-figure-drift` decision file are **named and not edited**: they are the planner's, and a release writes no commits beyond its own paperwork (`0.41.1`'s rule)

## 2. Automated gates

- [x] `check-release-handover.mjs` — exit 0, the handover names the newest record
- [x] `check-test-plan.mjs --base origin/main` — exit 0
- [x] `check-docs-only.mjs` run, and **read rather than assumed: run by hand with no `--base` it cannot judge the PR** and says so (*no --base given … every CI job will run*). CI passes the base itself, which is where the documents-only skip is decided (paperwork rule 1) — **not a thing to "fix" by touching code**
- [ ] `node scripts/gates.mjs` — n/a: no code changed, and a documents-only PR skips the heavy CI jobs (paperwork rule 1). The release itself was gated at the cut: `typecheck=0 lint=0 test=0 build=0`
- [ ] CI green on the PR — n/a: not yet at this commit. Merge-on-green applies, and the record PR is explicitly **not a gate**

## 3. Schema and data — *skip if no migration*

n/a: no migration. The release's seven (`0504`–`0510`) are applied to all three databases with
`assert-schema` clean and `--drift` reporting no drift on each; that is recorded, not re-asserted here.

## 4. Measurements

**Every figure in the record was read from a command's own output, not inferred.** The ones most
likely to be wrong if guessed, and where each came from:

- **One press** — `deploy: checkout still the one cleared: 0ebad0b6e697, tree clean.` in his own log, which is UTF-16 and was decoded with `tr -d '\000'` before grepping
- **The live production version** — `wrangler deployments list --env production`: `2df50e51-da57-4e00-b752-0559508b9efb` at 100%, tag `v0.55.1`, matching the `Current Version ID` in his log. **Read from the LAST block, because that command prints oldest first** — the first block says `v0.55.0`
- **Eight hosts on both endpoints, all served by `pi`** — `/api/version` and `/api/releases/current` per host, plus `x-lanna-served-by`
- **`0 flagged` on dev** — the prediction written into the cut plan before the apply, and the figure quoted with its flags because the same database reads 125 without them
- **The translations before/after pair** — identical, which is what proves `0509`'s backfill wrote nothing on production
- **Five notes, 2 untagged and 3 admin** — counted from the cut file, not from the note text, because `0.55.0` got that wrong by reading the text

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: documents only
- [x] **The handover is a DELTA and within its ceiling** — 10 sections, about 130 lines against a target of ~100 and a limit of 150. Nothing the record says is repeated; each section cites it instead
- [x] **Three of the previous edition's sections are retired rather than recopied**: `#dfnrg` (closed in the tooling), the dev tenancy finding (closed by `0504`), and the hold-as-protection advice (superseded by section 1)

## 6. Regression

- [x] Nothing reads these two files but people and `check-release-handover.mjs`, which was run
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This PR *is* the documentation
- [ ] `docs/decisions/` entry — n/a: no design choice was made. The two judgements worth keeping — the stale deferred-note premise, and what bought the one-press deploy — are in the record and the handover, where the next release manager looks
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: nobody using the app can see a release record or a handover; nothing appears, moves or disappears on any screen

## 8. Pre-production gate

- [x] Tested SHA recorded in the header
- [ ] Deployed SHA matches — n/a: documents only, nothing deploys from this PR
- [ ] Deployed to test / smoke-tested — n/a: documents only
- [ ] Timezone behaviour — n/a: no date is derived from the clock
- [ ] Band edges — n/a: none
- [x] **Evidence quoted in the record is each tool's actual output, unedited**
- [ ] Public pages re-checked — n/a: no public page is touched by this PR
- [ ] Deploy target line / `strip-baked-env` — n/a: documents only, nothing deploys from this PR; both lines were read during the release itself and are quoted in the record
- [ ] New secrets — n/a: none. **Two production Worker secrets remain deliberately unset** and that is recorded, not changed
- [ ] Migration ordering — n/a: no migration
- [x] Rollback position stated — reverting this PR removes two documents and changes nothing that runs

## Defects found

None. **The release had no defect to record**, which is itself worth noting: `0.55.0`'s one defect was
three presses, and this release's handover section 1 says what was done differently.

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| The five changes behind a sign-in — spreadsheet set-up, the Google connection tile, the Settings connection dates | Lutan | Claude has no account on `lannacareforanimals.org` |
| A Thai speaker reading the new strings in three plans | a Thai speaker | Nobody in the release can read them |
| Whether any production shelter is ticked `uses_platform_storage` | the planner | No read-only check reads that flag |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-09

### Manual verification

Manual verification by: pending: the three items above. All three are gaps Lutan asked to be told about rather than things this release could close; **only the person who looked may tick this line**

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass
