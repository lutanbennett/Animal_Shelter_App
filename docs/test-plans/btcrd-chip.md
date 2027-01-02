# Feature test plan

## Header

| | |
|---|---|
| Feature | One status chip on the resident's Blood Tests card |
| Backlog item | `docs/backlog.md` → `#btcrd` t1 |
| Branch / worktree | `claude/btcrd-chip` @ `C:\Development\Animal_Shelter_btcrd-chip` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | 6fb4653f7 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

One sentence: the Blood Tests card on a resident's page shows one chip (Never done, Overdue with its due date, Out of range, In range) by the rules of `#btcrd` t1.
Files: `src/lib/medical/blood-status.ts` (+ test), `src/app/residents/[id]/page.tsx`, `ResidentHub.tsx`, `src/components/StatCard.tsx` (optional `chip` prop), en/th/lo dictionaries, `src/lib/manual/en.ts`, `src/lib/releases.ts`.
Cards: whichever card opens the Blood Tests tile (`SECTION_READS["blood-tests"]`); the chip is computed only when it is open. Admin sees it; signed-out public is not affected.
Out of scope: reconciling `blood_test_next_due` (counts any type) with this chip (counts a CBC) — recorded in the decision file.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — four gates, each exit code 0; closing lines pasted exactly as the run printed them:

```
=== gates: typecheck exited 0 after 190s
=== gates: lint exited 0 after 208s
=== gates: test exited 0 after 163s
=== gates: build exited 0 after 258s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end
- [x] Data persists — reload the page and the change is still there
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: read-only chip, no create, edit or delete
- [x] Empty state renders sensibly (no rows yet)
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input on this change
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

Driven headless on dev (admin), en and th, 1440 and 375 px, one animal per state: never "Never done"; overdue "Overdue since 10 Mar 2026" (a CBC seeded on dev dated 2025-03-10, 12-month interval); overdue with no CBC "Overdue: no CBC yet"; out of range "Out of range"; in range "In range"; in date with no values, deceased, adopted: no chip. Thai: ยังไม่เคยตรวจ / เลยกำหนดตั้งแต่ 10 มี.ค. 2569 / เลยกำหนด: ยังไม่เคยตรวจ CBC / นอกช่วงค่าปกติ / อยู่ในช่วงปกติ. Boundaries (due today not overdue, month-end clamp, older day's bad value ignored, same-day chemistry counted) in `blood-status.test.mjs`.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | resident page, Blood Tests card | chip shown per rules | pass |
| signed out | no resident page | sign-in | unchanged by this PR |

- [ ] Every login above tested — n/a: the chip adds no access; it is drawn inside a card that already follows its card, and computed only when `show["blood-tests"]` is true
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no new route or action

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual`
- [x] Translatable strings go through the translation path, checked at `/management/translations`
- [x] Mobile viewport (375px) — no overflow, controls reachable
- [ ] Browser console clean — no errors or React warnings — n/a: not captured in the headless run
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: not captured in the headless run

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, not by reading the file**.
- [ ] **Every fault leaves a test.** — n/a: a new feature, not a fault fix; the rule order has its own unit test anyway
- [x] Nothing merged from `main` during `sync` was broken by this branch

Checked: the resident page's other cards on the Medical tab (375 px screenshot: Immunizations, Clinic Visits, Prescriptions, Weight, Procedures all render; StatCard's new prop is optional and unused elsewhere).

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [x] **Release notes.** Would a shelter user notice this change?
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [x] **Timezone-sensitive behaviour proved, not observed at a convenient hour.**
- [x] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary.**
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched
- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or env var
- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — deferred: release manager

Timezone: "today" is `todayIso(now)`, the shelter's day (Asia/Bangkok), not the runtime's; the due comparison is on date strings.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing | — |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Opus 5.5)  Date: 2027-01-02

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: nothing left for a person to check; every state was driven in a real browser

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed beside the change and linked from the PR
- [ ] Handed to the production release manager — n/a: the release manager reads it from the repo at release time

Result: pass
