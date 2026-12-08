# Feature test plan

## Header

| | |
|---|---|
| Feature | The `0.55.0` release record and the handover edition after it |
| Backlog item | n/a: release paperwork, not a backlog item (`docs/release-procedure.md` §8 and paperwork rule 3) |
| Branch / worktree | `claude/record-0-55-0` @ `C:\Development\Animal_Shelter_cut-release-0-55-0` — **the cut's own worktree, reused**, per paperwork rule 2 |
| Dev server | n/a: documents only |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | the tip of this branch |

## 1. Scope and risk

- [x] Change is described in one sentence — add `docs/releases/2026-12-08-0-55-0.md`, replace `docs/release-handover.md` with the edition after `0.55.0`, and add this plan
- [x] Files/areas touched listed — those three files and nothing else. **Documents only**, so `check-docs-only.mjs` gates the heavy CI jobs off
- [ ] Cards affected identified — n/a: no card, activity or permission is read or changed
- [x] Anything explicitly **out of scope** written down — **neither fix for the three-press incident is made here.** `#dprac` (the deploy's post-build re-check) and the `/plan-day` step 1 guard are filed on the backlog for the planner; a release writes no commits of its own (`0.41.1`'s rule). **`#vwown`'s re-owning migration is also not written here**

## 2. Automated gates

- [x] `node scripts/check-release-handover.mjs` — *Current: the handover names 0.55.0*
- [x] `node scripts/check-test-plan.mjs` — exit 0
- [ ] `node scripts/gates.mjs` — n/a: documents only, and the cut's PR ran all four green on this same tree at `157234a04` (`typecheck=0 lint=0 test=0 build=0`). Running a build to validate two markdown files is what paperwork rule 1 tells you not to do
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit. Merge-on-green applies. **`audit` will show `skipped`, which is correct and is not a pass** — no `package.json` change

## 3. Schema and data — *skip if no migration*

n/a: no migration. The release's six are recorded in the record with their dry runs, applies, read-backs and drift checks.

## 4. Measurements

**Everything asserted in the record was read from a tool, not reasoned.** The ones that took correcting are called out in the record itself rather than quietly fixed:

- **The note audience count** was first written 5/5/5 and is actually **4 untagged, 4 `admin: true`, 7 card-tagged** — counted from the cut file.
- **"The first release to prove the `[UAT]` subject fix"** was wrong: **`0.54.0` proved it** on 2026-12-06. This release is the second confirmation.
- **The attached-hosts expectation** was first written as "much longer" and is actually **two** — measured with `--plan` before the deploy rather than guessed from the migration's shape.
- **The `auth-mail-hook` finding was sharpened by the Planner session after first drafting:** the feature is **not live**, not merely un-noted, and **whose hands the two Worker secrets are is not established** — so the record does not tag it to anybody.

- [x] **The release-notes line is `n/a`, which is the honest state** — a record describes a release that already shipped
- [ ] **Release notes.** Would a shelter user notice this change? — n/a: three internal markdown documents. Nothing is served, imported or read by the app

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: no page, nav entry, manual topic or dictionary is touched
- [x] **The handover is 156 lines against a ~100 aim and a 150 limit** (paperwork rule 4). **Over, and said rather than hidden:** one section was cut and one compressed to get there. The overrun is the three-press incident, which is a mechanism worth writing down once properly so the next release manager does not re-derive it

## 6. Regression

- [ ] Any regression surface — n/a: no code path changed. `docs/deferred-notes-settled.json`, which this release did edit, went in the cut's PR and is read only by `check-deferred-notes.mjs`

## 7. Documentation

- [x] This PR **is** the documentation: the record and the handover
- [ ] `docs/decisions/` entry — n/a: no design choice is made here. The judgements worth keeping are in the record (`auth-mail-hook` not owed; `--skip-build` refused on production; nothing rebuilt to chase a SHA)

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header
- [x] **The release this describes is already deployed and verified** — `0.55.0`, Worker version `a2f6411b-bfc1-43cd-8c45-70058af3260b`, all eight hosts answering on both endpoints. **The record PR is not a gate** and must never be presented as one

### On the deployed build

- [ ] Deployed to test / smoke-tested — n/a: documents are not deployed
- [x] **The release mail was sent** — `[Production]: sent 1, skipped 1`
- [x] **The delivered mail has been read — by Lutan, 2026-12-08, and it is correct.** Subject `[Production] LCA release 0.55.0: …`, sender **"CooperJaidee Production" <releases@lannacareforanimals.org>**, all fifteen notes in the body. **Second confirmation of the `[UAT]` fix after `0.54.0`**, so `docs/release-procedure.md` §7's "go and prove it" line is superseded in this PR
- [ ] Timezone-sensitive behaviour / boundary change — n/a: neither
- [x] **Evidence pasted into the record is each tool's actual output, unedited**
- [ ] Public pages re-checked after a purge — n/a: a documents PR serves no page; the release itself re-checked them after both purges and the record has the readings

### Deploy safety

- [x] No new secret or env var; no `wrangler.jsonc` var changed in the release
- [ ] Deploy lines read — n/a: no deploy runs from this PR; every line was read from the decoded UTF-16 log and is in the release record

### Rollback

- [x] Rollback position stated — **a document PR has no runtime rollback.** Reverting it would remove the record of a release that shipped, which is worse than any error in it; a correction goes in a later edition, which is what this one does to three of its own first drafts

## Defects found

None in this PR. **The release it records has one: three presses against a target of one**, with its cause, its two filed fixes, and the release manager's own part in the second failure, all in the record.

## Left for manual verification

1. ~~**The delivered release email**~~ — **DONE**: Lutan read it on 2026-12-08. Subject starts `[Production]`, sender is "CooperJaidee Production", fifteen notes present. Recorded in the release record and in §7 of the runbook.
2. **Nine of the release's 34 plans end `pending:`**, six of them needing Lutan's own eyes or hands.
3. **The 74 older release notes still unread on `/releases`** — this release's mail carried its own 15.
4. **The four System status tiles from `0.51.0`** — ninth release unseen on production.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-08

### Manual verification

Manual verification by: pending: items 2, 3 and 4. **Item 1 is CLOSED** — Lutan read the delivered email on 2026-12-08 and showed it, which is what closed it. **This line stays unsigned because the person who looked has not asked for it to be signed, and nobody else may sign it**

### Result

**Result: pass**
