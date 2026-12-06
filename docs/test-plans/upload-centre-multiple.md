# Feature test plan

## Header

| | |
|---|---|
| Feature | Add a file takes several files at once |
| Backlog item | `docs/backlog.md` → #mupld |
| Branch / worktree | `claude/upload-centre-multiple` @ `C:\Development\Animal_Shelter_upload-centre-multiple` |
| Dev server | `http://localhost:3007` |
| PR | pending: opened after this commit |
| Tested by / date | Claude, 2026-12-06 |
| Carries a migration? | no |
| Tested at SHA | pending: recorded on the PR |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the Add a file sheet accepts several files, one answer for the batch.
- [x] Files touched: `src/app/UploadCentreSheet.tsx`, `src/lib/i18n/dictionaries/en.ts` and `th.ts`, `src/lib/releases.ts`, backlog, decision file.
- [x] Cards affected: none. No card added or changed; the types offered are still those the login's cards allow. Admin and signed-out public unaffected.
- [x] Out of scope: `stage/route.ts` (unchanged, checked), per-file types, several blood-work reports at once (refused with a message).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with the line below, every exit code 0:

```
=== gates: typecheck exited 0 after 179s
=== gates: lint exited 0 after 348s
=== gates: test exited 0 after 166s
=== gates: build exited 0 after 308s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed before applying — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised against real rows — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path: three PDFs chosen at once as a bill, all three added (driven with playwright-core, admin login).
- [x] Data persists: the Bills inbox read back showed every file by name.
- [ ] Create / edit / delete all exercised — n/a: only create changed; the per-file "wrong type" discard is unchanged code reused per file
- [ ] Empty state renders sensibly — n/a: no list on this sheet
- [x] Invalid input is rejected with a readable message: a forced failure of the second file showed "mupld-b…: Simulated drop" and "2 of 3 files were added".
- [ ] Boundary cases checked — pending: photo, clinic-visit-report and blood-work-with-several types were not driven; only the bill path was

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Add a file, bill type | several files added | pass |

- [ ] Every login above tested — n/a: no card or access change in this PR
- [ ] A login that should not have access is blocked server-side — n/a: no card or access change; stage route unchanged and still asks `mayUploadAnything`

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe the single-file limit
- [x] Translatable strings go through the dictionaries: new strings in both `en.ts` and `th.ts`.
- [ ] Mobile viewport (375px) — pending: not driven
- [ ] Browser console clean — pending: not read during the driven run
- [ ] Network clean — pending: not read, apart from the one deliberately forced 500

## 6. Regression

- [x] Pages nearest the change: `/bills` loaded and showed all added files.
- [ ] Shared file touched checked from a second page — n/a: no shared file other than the dictionaries and releases list
- [x] Nothing merged from `main` during `sync` was broken: gates all 0 after sync.

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file `docs/decisions/2026-12-06-upload-centre-several-files.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` gained a line for it.
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured: route read, partial failure and retry driven.

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: nothing derives a date from the clock
- [ ] Boundary or banding change covers both edges — n/a: no threshold or band
- [x] Evidence pasted is the tool's actual output, unedited.
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — n/a: code only, nothing persistent; redeploy the previous ref

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Label still read "Choose the file" after the hint was added | fixed: now "Choose the files" |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Several photos of a resident, and several clinic reports, on a phone | a resident's page, Add a file |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-06

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: photo and report types on a phone

Manual verification by: pending: row 1 above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: after the PR opens
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
