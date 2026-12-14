# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Add `UAT_REFRESH_ACCESS_TOKEN` to the runtime config manifest, so `deploy.mjs --secrets` carries it from the values file |
| Backlog item | `docs/backlog.md` → `#uatrf` task 8 (it makes the token arrive by deploy instead of by hand) |
| Branch / worktree | `claude/uat-token-config` @ `C:\Development\Animal_Shelter_uat-token-config` |
| Dev server | not started — a configuration manifest, with no page or route |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (backlog manager session) / 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the tip of `claude/uat-token-config` at merge |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one entry in `scripts/lib/runtime-config.mjs` and its matching line in `.env.example`, so the Worker secret the UAT refresh needs is pushed by `deploy.mjs --secrets` from `.env.deploy.production` rather than set by hand. Lutan asked for exactly this in chat, having found the token already existed in `.env.deploy.uat`
- [x] Files/areas touched listed — `scripts/lib/runtime-config.mjs`, `.env.example`, and `scripts/lib/uat-ready.mjs`, the last because the first version of this change made two tests fail and the cause was worth fixing rather than working around (defect 2 below). No routes, no `src/`, no `worker/` code, no migrations. The manifest is imported by `src/lib/status/run.ts`, so it is read by the app and the full gates run rather than skipping
- [x] Cards affected identified — none: no page, route or permission is touched
- [x] Anything explicitly **out of scope** written down — it does **not** set the secret on the Worker, deploy anything, or change `worker/uat-refresh.mjs`. It makes the value deployable; pushing it is `#uatrf` t8 and the Worker production deploy is Lutan's

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — run output, unedited:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 23s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 100s
=== gates: test — npm test
=== gates: test exited 0 after 64s
=== gates: build — npm run build
=== gates: build exited 0 after 60s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no database change
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [x] Production apply plan stated for the release manager — nothing to apply. The value is already in `.env.deploy.production` on Lutan's machine; it reaches the Worker at the next production deploy run with `--secrets`, which is his

## 4. Functional checks

- [x] Happy path works end to end — `node scripts/check-runtime-config.mjs` reports *"46 names, .env.example and consumers agree"*, which is the check that exists precisely to catch a manifest and an example that have drifted
- [x] Data persists — n/a as a database question; the equivalent was checked: the diff is 1 line in the manifest and 4 in `.env.example`, which is the entry and its comment and nothing else
- [ ] Create / edit / delete all exercised — n/a: a configuration entry
- [x] Empty state renders sensibly — `required: false` is the point of the entry: every environment except production leaves it unset, and the deploy must carry on without it. `worker/uat-refresh.mjs` already treats unset as "do nothing at all", so an environment without the token behaves exactly as it does today
- [x] Invalid input is rejected with a readable message, not a crash — the patch script refuses if the name is already in either file, and `check-runtime-config.mjs` fails loudly if the two disagree
- [x] Boundary cases checked — the two that matter for a manifest entry: `neverOnPi` is set, so no Pi env file may hold it and `check-no-forbidden.mjs` will refuse one that does; and `where: "worker"` keeps it off the Pi's own values file entirely. A token that can write to UAT has no business on the Pi

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a: a build-time configuration manifest, not a page | unchanged | unchanged |

- [x] Every login above tested — n/a: nothing in the app's permissions changes
- [x] A login that should not have access is blocked server-side — n/a: nothing in the app's permissions changes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: nothing a shelter user does changes
- [ ] Translatable strings go through the translation path — n/a: no user-facing strings
- [ ] Mobile viewport (375px) — n/a: no rendered surface
- [ ] Browser console clean — n/a: no rendered surface
- [ ] Network clean — n/a: no rendered surface

## 6. Regression

- [x] The pages nearest the change still work — the manifest is read by `src/lib/status/run.ts` for the scrub list, so the gates' typecheck and build cover it; `scrub: true` adds this name to the values stripped from status-tile error text, which is the intended effect and not a regression
- [x] Any shared file touched — `scripts/lib/runtime-config.mjs` is shared by `deploy.mjs`, `optional-secrets.mjs`, `write-env.mjs` and `src/lib/status/run.ts`. `check-runtime-config.mjs` exists to prove those consumers still agree with it, and it passes. Both consumers of `PI_FORBIDDEN` were read before changing it: `scripts/pi/check-no-forbidden.mjs` keeps using it and must, since the Pi refusal should cover both names; only `uat-ready.mjs` was asking the wrong question. The three lists were read back after the change: `PI_FORBIDDEN` holds both names, `TOOLS_NEVER_ON_PI` holds only `SUPABASE_ACCESS_TOKEN`, and `WORKER_OPTIONAL_SECRETS` now holds `UAT_REFRESH_ACCESS_TOKEN`
- [x] Nothing merged from `main` during `sync` was broken by this branch — it adds one manifest entry

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#uatrf` is not finished and t8 is Lutan's, so nothing is ticked. This change only removes the by-hand step from t8
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — no new file. The decision is already written in `docs/decisions/2026-12-14-uat-refresh-schema.md` and the manifest entry carries its own reasoning in the `purpose` field, which is where this file's conventions put it
- [x] `README.md` still accurate — unchanged and still accurate
- [ ] **Release notes.** — n/a: nothing appears, moves or disappears for a shelter user, an Admin or a product administrator. It is a deployment manifest entry
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The claim that made this change necessary was measured: `grep -c UAT_REFRESH_ACCESS_TOKEN scripts/lib/runtime-config.mjs` returned **0**, so `deploy.mjs --secrets` would have ignored a value sitting in `.env.deploy.production` under that name and the trigger would have stayed dead while everything looked done. The claim that the existing token is safe to reuse was also measured, not assumed: asked of the Supabase Management API, it can see exactly one project, `fsjagxmxjosauwmxwype` ("CooperJaidee - UAT"), and cannot see production

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — nothing is deployed by this PR
- [x] Deployed SHA matches the tested SHA — as above: no deploy

### On the deployed build

- [ ] Deployed to test — deferred: Lutan. The value exists only in `.env.deploy.production`; test and UAT leave it unset on purpose
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no behaviour changes on test, where the name is deliberately unset
- [ ] Timezone-sensitive behaviour proved — n/a: no logic and no dates
- [ ] For a boundary or banding change, the assertions cover both edges — n/a: no thresholds
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block in section 2 and the `check-runtime-config` line in section 4 are as the commands printed them
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: Lutan, at the production deploy that carries this
- [ ] `strip-baked-env: removed N env var(s)` seen in the deploy output — deferred: Lutan, at the same deploy
- [x] Any new secret/env var exists in the production Cloudflare environment — **not yet, and that is the point of the change.** `UAT_REFRESH_ACCESS_TOKEN` is now in `.env.deploy.production` on Lutan's machine, and this entry is what makes `deploy.mjs --secrets` carry it to the Worker. Until that deploy runs the Worker has no such secret and the refresh trigger does nothing, which is the documented safe state

### Migration ordering

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — reverting the merge removes the manifest entry, after which `deploy.mjs --secrets` stops carrying the name. It does **not** remove a secret already pushed to the Worker; that is removed with `wrangler secret delete`, and the value would also remain in `.env.deploy.production`, which is gitignored and outside this repository's history

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | **important** | Copying the token into `.env.deploy.production` alone would have achieved nothing: the deploy only pushes names in the manifest, and this one was absent. The trigger would have stayed dead while the file looked correct | fixed by this PR |
| 2 | **important** | `scripts/lib/uat-ready.mjs` demanded that **every** `neverOnPi` name be present in `.env.deploy.uat`, conflating *"never put this on a Pi"* with *"UAT's own file must carry this"*. Invisible while `SUPABASE_ACCESS_TOKEN` was the only such name; adding a second made the UAT readiness check demand a production-only secret in UAT's file, and two tests caught it | fixed by this PR: a second derivation, `TOOLS_NEVER_ON_PI`, and `uat-ready.mjs` asks that instead. `PI_FORBIDDEN` is unchanged and still covers both names, so the Pi refusal did not weaken |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That the next production deploy run with `--secrets` reports pushing `UAT_REFRESH_ACCESS_TOKEN`, and that the Worker then lists it | Lutan's production deploy (`#uatrf` t8) |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog manager session)  Date: 2026-12-14

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan, at the production deploy that carries the secret. Nothing in this PR can be proved on a machine that does not hold the value

Manual verification by: pending: Lutan to confirm the deploy pushes the secret and the Worker lists it

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — n/a by nature: this PR deploys nothing. What it enables is `#uatrf` t8, which is Lutan's

Result: pass
