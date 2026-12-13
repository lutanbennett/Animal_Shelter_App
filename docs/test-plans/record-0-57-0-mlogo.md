# Feature test plan

## Header

| | |
|---|---|
| Feature | Third correction to the `0.57.0` record: `#mlogo` is DONE, not open |
| Backlog item | n/a: release paperwork |
| Branch / worktree | `claude/record-0-57-0-mlogo` @ `C:\Development\Animal_Shelter_cut-release-0-57-0` |
| Dev server | n/a: documents only |
| PR | this one |
| Tested by / date | Claude (release manager), 2026-12-13 |
| Carries a migration? | no |
| Tested at SHA | branched from `origin/main` at `f3474a06d` |

## 1. Scope and risk

- [x] Change is described in one sentence — the record said `#mlogo` is still unproved and must not be ticked; it is ticked and was proved on 2026-12-10, so the claim is replaced with the measurement and with the question that IS still open (`#rmaud.t10`)
- [x] Files/areas touched listed — `docs/releases/2026-12-13-0-57-0.md`, `docs/release-handover.md`, and this plan
- [ ] Cards affected identified — n/a: documents only
- [x] Anything explicitly **out of scope** written down — **`docs/decisions/2026-12-08-shelter-logo-on-mail.md` is NOT edited**, although its *"Proved, and not"* section is what misled me. It is a dated record of what was true when written, and this project keeps those rather than rewriting them; the backlog item carries the proof. **Nothing else in the record is re-audited**

## 2. Automated gates

- [x] `node scripts/check-release-handover.mjs` — the handover names `0.57.0`
- [x] `node scripts/check-test-plan.mjs --base origin/main` — exit 0 on this plan
- [x] Handover still within its 150-line ceiling
- [ ] `node scripts/gates.mjs` — n/a: documents only
- [ ] CI green on the PR — n/a: not yet. **`audit` will show `skipped`** (no `package.json` change), which is not a pass

## 3. Schema and data — *skip if no migration*

- [ ] n/a: no migration

## 4. Measurements

- [x] **`#mlogo` is ticked `- [x]` on `origin/backlog`'s `docs/backlog.md`, DONE 2026-12-13** — read from the file, not from a report
- [x] **Its proof, quoted from the item:** a status-alert mail sent from production Settings → System status, opened in Gmail, carrying `<img src="https://lannacareforanimals.org/api/shelter-logo?v=1rqDrC4E…">` — the shelter's own stored logo id on the shelter's own host, **not** `/icon-192.png`. Delivered `2026-12-10 15:15:16Z`
- [x] **The decision file's `Proved, and not` section predates that by two days** and says *"Not seen in a delivered mail … It needs a production release"*, which is what I quoted
- [x] **PR #2366 merged `f3474a06d` at 15:50:16Z**, after `0.57.0` shipped, so the release mail began using the rule only after this release — confirmed on `origin/main` by `scripts/lib/release-mail-logo.mjs` being present
- [x] **The still-open question is named precisely**: `#rmaud.t10`, no RELEASE email has yet carried a shelter's own logo

## 5. Cross-cutting

- [ ] Nav entry, manual, translations, mobile, console — n/a: documents only
- [x] **The handover carries the lesson** — read the ITEM, not the decision file; a decision file is a claim about the past

## 6. Regression

- [x] The record's `**Commit**` line is untouched, so `release-prs.mjs` still reads `aa8cc3ba5` as the next range start
- [x] `check-release-handover.mjs` still passes
- [ ] Any other regression surface — n/a: no code path changed

## 7. Documentation

- [x] This is itself a documentation correction
- [ ] `docs/decisions/` entry — n/a: no design choice
- [x] `README.md` still accurate — unchanged
- [ ] **Release notes.** Would a shelter user notice? — n/a: nobody outside the release reads a record
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Tested / deployed / smoke-tested / release mail / migration ordering — n/a: **this PR deploys nothing and changes nothing that runs**
- [x] **Rollback position stated** — reverting restores the wrong claim; it affects nothing that runs

## Defects found

| # | What | Where | Decision |
|---|---|---|---|
| 1 | **The record reported `#mlogo` as open and "must not be ticked". It is ticked and was proved three days ago** | `docs/releases/2026-12-13-0-57-0.md`, `docs/release-handover.md` | **Fixed here, labelled as the third correction.** I quoted a decision file's *"Proved, and not"* section as the current state. **That is the fault this project names most often — read the system, not the paperwork** — and the backlog item had the answer in one look |
| 2 | **THIS IS THE THIRD CORRECTION TO ONE RECORD, AND THE PATTERN IS THE FINDING** | my method | **Recorded, because three of a kind is no longer bad luck.** All three were confident claims drawn from a convenient source rather than the authoritative one: a hold being agreed instead of `git log`; a grep that returned zero instead of a scoped re-run; a decision file instead of the backlog item. **Each was checkable in one command.** The release itself was measured throughout — every deploy figure came from a log — so the fault is specific to claims ABOUT state that I did not think to measure |
| 3 | **The stream that built the logo change told me `#mlogo` already read as done, and I did not check it then** | my reading of its report | **Recorded.** It was right. A peer's passing remark that contradicts your own record is worth one command |

## Left for manual verification

| Item | Who | Why it could not be automated |
|---|---|---|
| | | *(empty)* |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager)  Date: 2026-12-13

### Manual verification

Manual verification by: n/a: the list above is empty — two documents change, there is no screen to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: I am the release manager

Result: pass
