# Feature test plan

## Header

| | |
|---|---|
| Feature | Awaiting a document: speed up its one slow query |
| Backlog item | `docs/backlog.md` → #awdoc t1 |
| Branch / worktree | `claude/awdoc-speed` @ `C:\Development\Animal_Shelter_awdoc-speed` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | yes |
| Tested at SHA | cedec4b03 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

One sentence: two indexes on `attachments` (`0689`) so `records_awaiting_document` checks row rules only on each record's own files. Touched: `supabase/migrations/0689_awaiting_document_attachment_indexes.sql`, the decision file, the backlog. No card's behaviour changes: indexes decide no access, and every row still passes the same policies. Out of scope: the remaining ~120 ms in the bills and bill_lines row rules, and the page's other round trips.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.** Run it yourself and paste its closing lines **exactly as your run printed them**

```
=== gates: typecheck exited 0 after 90s
=== gates: lint exited 0 after 113s
=== gates: test exited 0 after 117s
=== gates: build exited 0 after 196s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: two `create index if not exists` and an `analyze`; the same statements were first run inside a rolled-back transaction on dev with EXPLAIN ANALYZE, which is a stronger check
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`)
- [x] Existing rows still read correctly after the change (checked against real dev data)
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no constraint or default is added; indexes cannot change which rows a query returns. The view returned 1108 rows as a live Admin before and after
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: additive indexes; undo is `drop index` of the two, stated in the file header
- [x] Production apply plan stated for the release manager (which file, which project, when)

Apply plan: `0689` to production with the release; order against the deploy does not matter (no code reads it).

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — reload the page and the change is still there — n/a: the page writes nothing
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: read-only list, no write path changed
- [ ] Empty state renders sensibly (no rows yet) — n/a: the page code is unchanged
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input changed
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: no logic changed, only indexes

Happy path: `/awaiting-documents` loaded four times by `scripts/time-pages.mjs` on port 3001 with a login holding exactly `bills`, no errors.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | view query as a live Admin through claims | 1108 rows, same as before | 1108 rows |
| exactly `bills` | `/awaiting-documents` | page loads | loaded, 4 samples |
| exactly `print_signage` | `/awaiting-documents` | page loads, reads no rows | loaded, 0 rows (before run) |
| signed out | n/a | unchanged | not re-tested: no route or policy changed |

- [ ] Every login above tested — n/a: signed out not re-tested; no route, policy or grant changed
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: access is unchanged; indexes decide nothing

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: not touched
- [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: nothing a user does changes
- [ ] Translatable strings go through the translation path — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI change
- [ ] Browser console clean — n/a: no UI change
- [ ] Network clean — n/a: no UI change; `time-pages.mjs` reported no failed loads

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared file touched
- [ ] **Every fault leaves a test.** — n/a: a speed fault; a timing assertion on a shared dev database would be noise. The plan (index scans on attachments) is recorded in the decision file for the production read
- [x] Nothing merged from `main` during `sync` was broken by this branch

Checked: `/awaiting-documents`, and `records_awaiting_document_counts` (the review hub's counts) at 120 ms.

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [ ] **Release notes.** — n/a: a fraction of a second on one list; nobody would notice it as a change
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: no date logic
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: no boundary
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — deferred: release manager
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: migration only, no code reads it
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: additive indexes
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy

### Rollback

- [x] Rollback position stated, **including what it does not cover**

Rollback: `drop index if exists public.attachments_owner_id_idx, public.attachments_bill_file_idx;` on production. A code rollback does not touch them, and they are harmless to leave.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: no surface a person needs to look at | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: nothing to look at, the change is two database indexes

### Result

- [ ] Open defects are either fixed or explicitly accepted above — n/a: none found
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — pending: the release manager, at the next release

Result: pass
Release manager acknowledgement: pending: release manager
