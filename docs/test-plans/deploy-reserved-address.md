# Feature test plan

## Header

| | |
|---|---|
| Feature | A deploy skips a reserved (RFC 2606) host instead of passing it to Cloudflare |
| Backlog item | `docs/backlog.md` → `#a5qfb` |
| Branch / worktree | `claude/deploy-reserved-address` @ `C:\Development\Animal_Shelter_deploy-reserved-address` |
| Dev server | not used: a deploy-script change, no page renders it |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | 548048705 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `scripts/lib/attached-hosts.mjs`, `scripts/deploy.mjs`, `scripts/attached-hosts.test.mjs`, docs
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — n/a: a deploy script; no card, page or login reads it
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — the console accepting a reserved host is reported in the decision file, not fixed

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.**

```
=== gates: typecheck exited 0 after 168s
=== gates: lint exited 0 after 412s
=== gates: test exited 0 after 75s
=== gates: build exited 0 after 286s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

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

- [x] Happy path works end to end — a flagged `a5qfb-proof.invalid` row on dev; `deploy.mjs --env test --plan` printed the SKIPPING line, the summary counted it as skipped, and the wrangler command had no `--domain`
- [x] Data persists — reload the page and the change is still there — the proof row was deleted afterwards and read back absent
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: the script only reads the flag
- [x] Empty state renders sensibly (no rows yet) — unit test: no flagged rows gives no `--domain` and nothing skipped
- [x] Invalid input is rejected with a readable message, not a crash — each reserved host gets a one-line reason naming RFC 2606 and the fix
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — unit tests: bare `localhost`, upper case with a trailing dot, nested subdomains, and look-alikes (`invalid.lannacare.org`, `myexample.com`, `example.co`) that must NOT be skipped

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | n/a: deploy script, no login | n/a |
| signed out | n/a | n/a: deploy script, no login | n/a |

- [ ] Every login above tested — n/a: no page or login involved
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no page or login involved

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no UI
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no user-facing behaviour
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: console output of a deploy script
- [ ] Mobile viewport (375px) — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — the existing `attached-hosts` tests pass with the new return shape; `deploy.mjs` is the only caller (grep)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared UI file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a deploy script's console output; no shelter user, Admin or product administrator sees anything change
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager; the `--env test --plan` run on this branch is the proof the item asked for
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here reads a date
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: not a boundary or banding change
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or variable

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — revert the PR; nothing in the database changed

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The console can map and attach a reserved host (`.invalid`) | deferred to backlog (for the planner to file; see decision file) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-01

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: a deploy script with no screen; the proof is the scripted --plan run

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file, which is the checklist
- [ ] Handed to the production release manager — pending: the next release's pre-deploy pass

Result: pass with accepted defects

Release manager acknowledgement: pending: next release
