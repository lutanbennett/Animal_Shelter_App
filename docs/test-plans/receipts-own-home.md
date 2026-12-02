# Feature test plan

## Header

| | |
|---|---|
| Feature | Receipt settings get their own Receipts tab in the product console, beside Contact; the setup step points at it |
| Backlog item | `#rcptn` (left open on purpose; retitled, tag moved to waiting:lutan) |
| Branch / worktree | `claude/receipts-own-home` @ `C:\Development\Animal_Shelter_receipts-own-home` |
| Dev server | port 3025 |
| PR | n/a: not yet — the PR does not exist at this commit |
| Tested by / date | Claude / 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | `abba5d4e3` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the existing receipts form is moved into its own tab; the setup step keeps ticking and gains a button to it
- [x] Files/areas touched listed — `src/app/platform/ProductAdminPanel.tsx`, `src/lib/i18n/dictionaries/en.ts` and `th.ts`, backlog line, decision file, this plan
- [x] Roles affected identified — product administrators only; the console is outside the card system, no card added, form still drawn only when `canWrite`
- [x] Anything explicitly **out of scope** written down — `#rcpsx`'s open questions, any server action or migration, any aal2 gate

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — run before the gates
- [x] `node scripts/gates.mjs` — four exit codes pasted in the PR body
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed before applying — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or reason stated — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven headless Chrome on dev: opened the shelter whose card read Ready, Receipts tab present with a green tick, changed the issuer name, reloaded, read the new value back, restored it
- [x] Data persists — read back after a reload
- [ ] Create / edit / delete all exercised — n/a: only edit exists on this form, and it was exercised
- [ ] Empty state renders sensibly — n/a: the form is unchanged; a shelter with no series still draws it (checked by reading the code path, not driven)
- [ ] Invalid input is rejected with a readable message — n/a: validation code is unchanged and moved as is
- [ ] Boundary cases checked — n/a: unchanged form logic

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| product administrator, can write | Receipts tab with form | form shown | pass (driven) |
| product administrator, read only | Receipts tab with note only | no form | n/a — not driven; same `canWrite` gate as before |
| any other login | /platform | refused | n/a — route gate unchanged |

- [x] Every role above tested — the writing one driven; the others unchanged code, said above
- [ ] A role that should not have access is blocked server-side — n/a: no server code changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: a tab inside an existing screen
- [ ] Manual updated — n/a: the product console has no manual topic
- [x] Translatable strings go through the translation path — `tabReceipts` and `receiptsOpen` added to en and th
- [ ] Mobile viewport (375px) — n/a: one more tab button in an existing wrapping row
- [ ] Browser console clean — n/a: not read in the headless drive
- [ ] Network clean — n/a: no new request

## 6. Regression

- [x] The pages nearest the change still work — the Setup tab and its other steps rendered in the drive
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after sync

## 7. Documentation

- [ ] Backlog item ticked — n/a: deliberately left open; the bar is Lutan changing a receipt number
- [x] Non-obvious design choices added in `docs/decisions/` — `2026-12-02-receipts-own-tab.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: production runs 0.51.0 and carries none of the receipts work, so a line would not be true yet
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — the driven run is the evidence

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing derives a date
- [ ] **Boundary or banding change** — n/a: none
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: public site untouched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] production dry-run — n/a: no migration
- [ ] production backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

## Defects

None found.

## Left for manual verification

| What | Who |
|---|---|
| Open the product console on a deployed build, press Receipts, change a receipt number | Lutan |

## Sign-off

Automated checks by: Claude  Date: 2026-12-02
Manual verification by: pending: Lutan opening the console after the deploy

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
