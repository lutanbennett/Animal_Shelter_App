# Feature test plan — record-0-58-0-correction

## Header

| | |
|---|---|
| Feature | Correct the `0.58.0` record and handover: the broken release-mail logo is a `cid:`, **both** pictures failed, so the relay or Cloudflare's binding drops the inline part and the size theory is closed |
| Backlog item | `docs/backlog.md` → `#rmaud`, task t11 |
| Branch / worktree | `claude/record-0-58-0-correction` @ `C:\Development\Animal_Shelter_cut-release-0-58-0` |
| Dev server | not started — documents only |
| PR | #2488 |
| Tested by / date | Claude (release manager session) / 2026-12-18 |
| Carries a migration? | no |
| Tested at SHA | `438202ab3` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — two documents corrected, `docs/releases/2026-12-18-0-58-0.md` and `docs/release-handover.md`
- [x] Files/areas touched listed — those two and this plan. No code, no migration
- [x] Cards affected identified — none; documents change no access and no screen
- [x] Anything explicitly **out of scope** written down — **fixing the logo**, which is `#rmaud` t11 and a code change; and `#rmaud` t11's own wording, which lives on the `backlog` branch and was corrected there

**TWO SESSIONS WERE WRITING THE SAME FINDING, AND THIS PR IS PARTLY THE RESULT.** PR #2486 (the record) merged, #2487 was opened on the same branch, and this correction branch was cut from the shared worktree while another session held it. **Three commits across three branches describe one defect.** Recorded here rather than tidied away, because the symptom — a task whose title and body disagreed — is a direct consequence.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — n/a as a merge; the branch sits on `438202ab3`, the current `origin/main`, with two commits on top
- [ ] `node scripts/gates.mjs` — n/a: documents only; `check-docs-only.mjs` gates the heavy jobs off a markdown-only diff
- [ ] CI green on the PR — n/a: not yet — read before merging
- [x] `node scripts/check-release-handover.mjs` — *"Current: the handover names 0.58.0"*
- [x] `node scripts/check-test-plan.mjs --base origin/main` — run locally; it was **exit 1** until this plan existed, which is the check working

## 3. Schema and data — *skip if no migration*

- [ ] Every line in this section — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path works end to end — every claim added here is either Lutan's own words or a reading quoted from a command's output in this session
- [x] Boundary cases checked — the handover was **168 lines** after the first edit, over paperwork rule 4's limit of 150, and was consolidated to **145**
- [ ] Data persists / create-edit-delete / empty state / invalid input — n/a: documents have no runtime behaviour

### Role access matrix

- [ ] Every login above tested — n/a: no access rule, page or gate changes
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile viewport, console, network — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — n/a by shape; `check-release-handover.mjs` confirms record and handover still name the same release
- [x] Any shared file touched checked from a second, unrelated page — the withdrawn claims were checked in **all three** homes they reached: the record, the handover and `#rmaud` t11 on the `backlog` branch
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: `#rmaud` t11 stays open and was updated on the `backlog` branch, where follow-ups belong
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: the record is the durable home for a release finding
- [x] `README.md` still accurate — untouched
- [ ] **Release notes.** — n/a: documents only. Nobody using the app sees a release record or a handover
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned** — the whole point of this PR; see **Defects**

## 8. Pre-production gate

- [ ] Every line in this section — n/a: this PR deploys nothing and describes a release already deployed and verified

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | **`#rmaud` t11's title said the logo breaks *"when the inline part is the larger one"* while its own body already recorded that BOTH mails failed.** Two sessions edited the task minutes apart; the title kept a theory the body had ruled out | **fixed** on the `backlog` branch, with the withdrawal stated in the task rather than edited out |
| 2 | medium | **A claim of mine that the trial shelter's mail DISPLAYED**, and the **size hypothesis** built on it, both written as measurements from a report that covered only the Lanna mail | **fixed** — withdrawn in the record, the handover and t11. Lutan's *"it is both … that are broken"* disproves both |
| 3 | low | **The handover exceeded its 150-line ceiling** (168) after the correction | **fixed** — consolidated to 145 |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | **Whether a picture is attached at the bottom of either `0.58.0` email.** It is the last cheap reading: an attachment present confirms the part was sent and dropped from the `multipart/related` relationship rather than never built | Lutan's inbox |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-18

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the one row above; only the person who looked may tick this

Manual verification by: pending: whether a picture is attached to either `0.58.0` email

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: this session is the production release manager

Result: pass with accepted defects

Release manager acknowledgement: Claude (release manager session)  Date: 2026-12-18
