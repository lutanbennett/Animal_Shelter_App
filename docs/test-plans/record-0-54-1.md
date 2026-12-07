# Feature test plan

## Header

| | |
|---|---|
| Feature | The `0.54.1` release record, the handover edition after it, and one line added to the runbook's step 0 |
| Backlog item | n/a: release paperwork, not a backlog item (`docs/release-procedure.md` §8, paperwork rules 2 and 3) |
| Branch / worktree | `claude/cut-release-0-54-1` @ `C:\Development\Animal_Shelter_cut-release-0-54-1` — **the cut's own worktree, reused after its PR merged**, per paperwork rule 2 |
| Dev server | n/a: three markdown files, nothing served |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | the tip of this branch |

## 1. Scope and risk

- [x] Change is described in one sentence — record the `0.54.1` release, write the handover delta after it, and add one line to `docs/release-procedure.md` §0
- [x] Files/areas touched listed — `docs/releases/2026-12-07-0-54-1.md` (new), `docs/release-handover.md` (rewritten), `docs/release-procedure.md` (§0 plus its heading), and this plan. **Nothing under `src/`, `worker/` or `supabase/`**, so `check-docs-only.mjs` should mark this documents-only and the heavy CI jobs should skip
- [ ] Cards affected identified — n/a: no card, activity or permission is read, granted or changed. Nothing here is served to any user
- [x] Anything explicitly **out of scope** written down — **the owed `trial-host-actions` release note is NOT written here** (`#dfnrg`): it needs a line in `unreleased` and a decision from Lutan on whether it is stale, and adding it to a published entry after the deploys would make what is deployed disagree with the file. **The two-endpoint lag was NOT promoted into the runbook** either, because §7 was read and already documents it. **The stale purge caveat in §6 was NOT edited**, on one release's evidence

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — fast-forwarded `claude/cut-release-0-54-1` to `e50a394e7` after the cut PR merged, and pushed
- [x] `node scripts/check-release-handover.mjs` — *Current: the handover names 0.54.1*, matching the newest record
- [x] `node scripts/check-test-plan.mjs --base origin/main` — see section 4
- [x] `node scripts/gates.mjs` — **all four SKIPPED by name, each with its reason**, which is the `#gtsco` scoping working on a documents-only diff. **A skip is not a pass and is recorded as a skip**, per the standing rule that a silent skip reads exactly like one:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

  Re-run **after** `worktree.mjs sync`, because scoping against a stale base is `#gtsyn`'s silent-false-positive case
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. **Merge-on-green applies**, and `audit` is expected to show **skipped** because this PR changes neither `package.json` nor `package-lock.json` — which is not a pass, it is nothing checked, on purpose

## 3. Schema and data — *skip if no migration*

- [ ] Every line — n/a: no migration in this PR. The release's four (`0492`–`0495`) were applied before the deploys and are recorded in the record itself, with `--status` and `assert-schema` read back on all three databases

## 4. Functional checks

- [x] **Every figure in the record was read from a tool, not carried from a plan or a PR body.** The PR count from `release-prs.mjs` (re-run after `main` moved), the plan counts from the plans themselves, the migration state from `--status` and `assert-schema`, the Worker versions from `wrangler deployments list`, the deploy lines from the decoded logs, and the live versions from the hosts
- [x] **Three claims in the record were WRONG and were corrected by measuring, and all three corrections are in its own text rather than quietly fixed.** This is the check that matters on a record: (1) it said #2126's checkout re-check passed on test and UAT — a grep for its own pass line found nothing, and it is a no-op there by design; (2) the handover said this release promoted the two-endpoint fact into the runbook — §7 already documents it, so nothing was promoted; (3) `#cfdpi`'s own body says the production Worker holds neither Cloudflare name, and `wrangler secret list` reads 23 secrets with both present, so `--secrets` was correctly left off Lutan's command
- [x] **The handover is a delta and within its ceiling** — 135 lines against an aim of ~100 and a limit of 150 (paperwork rule 4). It cites the record rather than repeating it, and three durable facts were added rather than recopied next time
- [x] **One runbook line was added and it is the one that cost this release something.** §0 said to read the last record and did not mention the handover, which is where the owed note was waiting; its heading now names both files
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: nobody using the app can see a release record, a handover or the release runbook. They are internal documents. **No shipped behaviour changed on this branch** — `0.54.1`'s five notes shipped in the cut, which is this same branch's earlier commit and has already merged

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: no page, nav entry, manual topic or dictionary is touched

## 6. Regression

- [ ] Any regression surface — n/a: no code path changed. The one file that is *read by tooling* is `docs/release-procedure.md`, and nothing parses it; it is read by people

## 7. Documentation

- [x] This plan, the record and the handover **are** the documentation, and `check-release-handover.mjs` confirms they name each other
- [ ] `docs/decisions/` entry — n/a: no design choice was made here. The one decision worth keeping (why the owed note was not written into a published entry) is in the record and on `#dfnrg`, where the next release manager and the planner will look

## 8. Pre-production gate

- [ ] Every line — n/a: **this PR ships nothing.** The release it describes is already deployed and verified; the record PR is not a gate and must never be presented as one (`docs/release-procedure.md`, paperwork rule 2)

## Defects found

None in this PR. The release's own defects and avoidable costs are in the record: the deferred-note hole (`#dfnrg`), the step-0 gap that made it late, `main` moving under the pre-deploy checks, the duplicate `#shkey` name, and the `npm audit` versus `audit:register` counts.

## Left for manual verification

| # | What | Who |
|---|---|---|
| 1 | **Nothing in this PR** — three markdown files with no surface | n/a |
| 2 | The release's own fifteen `pending:` plans, and its five notes behind a sign-in, are listed in the record | per that record |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-07

### Manual verification

Manual verification by: n/a: three internal markdown documents — nothing is served, imported or rendered to a user, and the release they describe was verified on the deployed build rather than here

### Result

Result: pass
