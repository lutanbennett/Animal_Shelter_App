# Feature test plan

## Header

| | |
|---|---|
| Feature | Privacy notice says what is not recorded about signed-in staff |
| Backlog item | `docs/backlog.md` → `#notrk` |
| Branch / worktree | `claude/privacy-no-staff-tracking` @ `C:\Development\Animal_Shelter_privacy-no-staff-tracking` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-11-29 |
| Carries a migration? | no |
| Tested at SHA | 1fd6d759e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the signed-in section of `/privacy` now says the app records what you change, not what you read, and the date moved
- [x] Files/areas touched listed: `src/lib/i18n/dictionaries/en.ts`, `th.ts` (privacy keys only), `src/lib/releases.ts`, `docs/decisions/2026-11-29-no-tracking-of-signed-in-staff.md`, `docs/backlog.md`
- [x] Cards affected identified: none; `/privacy` is a static public page read by anyone, signed in or out, and Admin sees the same text
- [x] Anything explicitly **out of scope** written down: the dead-card count is recorded as decided-if-needed, not built; the "Visiting the website" section is unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — all four exit codes 0, closing lines pasted below

```
=== gates: typecheck exited 0 after 55s
=== gates: lint exited 0 after 205s
=== gates: test exited 0 after 49s
=== gates: build exited 0 after 174s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: `/privacy` reached by clicking the footer link from `/` in the browser pane at 1024x768; the English page shows "Last updated 29 November 2026" and the new sentence; after pressing ไทย it shows "ปรับปรุงล่าสุด 29 พฤศจิกายน 2569" and the Thai sentence
- [ ] Data persists — n/a: static text, nothing is saved
- [ ] Create / edit / delete all exercised — n/a: no actions on this page
- [ ] Empty state renders sensibly — n/a: static text, no rows
- [ ] Invalid input is rejected — n/a: no input on this page
- [ ] Boundary cases checked — n/a: no input on this page

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | `/privacy` | public page, new sentence shown | as expected |

- [ ] Every login above tested — n/a: public static page, the same text for every login; signed out was read
- [ ] A login that should not have access is blocked server-side — n/a: the page is public by design

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe the privacy notice's wording
- [x] Translatable strings go through the translation path: both strings live in the dictionaries and `check-thai-dictionary.mjs` passes
- [ ] Mobile viewport (375px) — n/a: one paragraph added to an existing list of paragraphs, no layout change
- [ ] Browser console clean — n/a: text-only change; not separately inspected
- [ ] Network clean — n/a: text-only change; not separately inspected

## 6. Regression

- [x] The pages nearest the change still work: `/` and `/privacy` in both languages
- [ ] Any shared file touched checked from a second, unrelated page — n/a: only the privacy keys of the dictionaries changed, and `/` was loaded from the same dictionaries before clicking through
- [x] Nothing merged from `main` during `sync` was broken by this branch: sync reported already up to date

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: README does not cover the privacy notice wording
- [x] **Release notes.** One line added to `unreleased`, for every user: staff reading the notice would notice it
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned:** the sentence and date were read back from the rendered page

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date logic, the date is a fixed string
- [ ] **For a boundary or banding change** — n/a: no boundary or banding
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: no new secret or env var

### Migration ordering — *skip if no migration*

- [ ] Migration and code in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Production backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated: text-only; `./scripts/pi/deploy-pi.sh --ref <previous sha>` restores the old wording, no migration to revert

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Thai sentence reads naturally to a Thai reader (written by Claude, not a Thai speaker) | `/privacy` in Thai, "การเข้าสู่ระบบ" section; the weekly Thai read, #y1dqu |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-29

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai wording to be confirmed in the next weekly read (#y1dqu)

Manual verification by: pending: Thai wording to be confirmed in the next weekly read (#y1dqu)

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — pending: at the next release

Result: pass
