# Feature test plan

## Header

| | |
|---|---|
| Feature | Alert run's after-count read on a real test tick; every shelterNames() caller guarded |
| Backlog item | `docs/backlog.md` → `#gbfki`, `#g5z6q` (the two gaps PR #1962 left) |
| Branch / worktree | `claude/alert-run-after-count` @ `C:\Development\Animal_Shelter_alert-run-after-count` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | 833969ca8 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — n/a: no card or access changes; a source-guard test and documents only
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

Scope: `src/lib/clinics/cron-names-own-shelter.test.mjs` (a new test that fails on any unreviewed caller of
`shelterNames()`), the decision file, the two backlog titles. Out of scope: the three scaling options (not needed at
2 per connected shelter), `scripts/check-status-alerts.mjs` (not given `--env`, on purpose), production's dead
calendar token (filed separately).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.** Run it yourself and paste its closing lines **exactly as your run printed them**, in a fenced block under this line: the `=== gates: <name> exited <N> after <S>s` line for each gate as well as the final `gates:` line. **Never type the final line from this description or copy it from another plan.** The shape here is deliberately not a line you could paste: the per-gate `after <S>s` timings are the part only a real run has. `check-test-plan.mjs` cannot tell a pasted run from a typed one, so this wording is the only guard (`docs/decisions/2026-11-02-gates-line-four-gates.md`). They are the evidence, and running the script again regenerates them

```
=== gates: typecheck exited 0 after 66s
=== gates: lint exited 0 after 276s
=== gates: test exited 0 after 43s
=== gates: build exited 0 after 92s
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
- [ ] Data persists — reload the page and the change is still there — n/a: no page; the reading is a heartbeat row, quoted in the decision file
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no create, edit or delete
- [ ] Empty state renders sensibly (no rows yet) — n/a: no screen
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)
- [ ] A tick with a SECOND Drive-connected shelter read on test — pending: Lutan's Google grant (press Connect Drive on a second dev shelter); dev has only Test Shelter 2 connected
- [ ] A real calendar cancellation driven for a non-fallback shelter — pending: a working calendar connection on a non-fallback dev shelter; composed from the real functions instead (decision file, section 3)

Happy path: test Worker deployed from this branch; its next tick's heartbeat read with
`check-production.mjs calendar-cron --env test` and compared with the pre-#1962 tick on the same environment.
Boundary: the guard test asserts it found at least six callers, so a scan that looks in the wrong place fails rather
than passing empty.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| any | n/a: no page or action changed | n/a | n/a |

- [ ] Every login above tested — n/a: no page, action or permission changed
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no access changed

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no user-visible behaviour
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no new strings
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no UI
- [ ] Browser console clean — no errors or React warnings — n/a: no UI
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no pages; the tick's stages answered 200 (decision file)

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: no shared UI file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

Checked: the test Worker's whole cron tick after the deploy (every stage in the heartbeat line).

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — n/a: neither ticked; each is left open on one clause (a second connected shelter; a real cancellation), and both titles were rewritten to say only that
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nobody would notice; a test and documents only, and the names fix reaches users only after the production Worker deploy, which is Lutan's
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [x] Deployed to test: `npm run deploy:test`
- [x] Smoke-tested on `test.lannacare.org`
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: nothing derives a date
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** — n/a: no boundary or band
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: no public page touched

Test deploy: `node scripts/deploy.mjs --env test` (after `--plan`), 2026-12-01 ~06:47Z, version `fff54f5b`, built from
`dc94cb269`; no release mail. Smoke: the next cron tick's heartbeat, in the decision file.

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or variable

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. — n/a: no migration
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: no migration

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. — deferred: release manager; a test file and documents, nothing to roll back

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it

Manual verification by: n/a: no screen changed; the evidence is a heartbeat row and a test

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: done when the PR is opened
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: at the next release
