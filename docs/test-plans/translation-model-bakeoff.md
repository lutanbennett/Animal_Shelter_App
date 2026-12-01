# Feature test plan

## Header

| | |
|---|---|
| Feature | Translation model bake-off: two models' Thai side by side, blind, for the managers |
| Backlog item | `docs/backlog.md` → `#u2bo6` (retitled, not ticked) |
| Branch / worktree | `claude/translation-model-bakeoff` @ `C:\Development\Animal_Shelter_translation-model-bakeoff` |
| Dev server | n/a: a script, no page |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | d1ae24212 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a script that runs both models over the same texts and writes a blind, printable comparison to the Desktop
- [x] Files/areas touched listed: `scripts/translation-bakeoff.mjs`, `scripts/translation-bakeoff/worker.mjs` (never deployed), `docs/backlog.md` (#u2bo6 retitled), the decision file
- [x] Cards affected identified: none. No app code, card or page changes; admin and the signed-out public are unaffected
- [x] Out of scope written down: the machine-tier schema (waits on the managers' choice), the production run (Lutan's), ticking #u2bo6

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly ("Already up to date")
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck exited 0 after 123s
=== gates: lint exited 0 after 248s
=== gates: test exited 0 after 39s
=== gates: build exited 0 after 141s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration; the script only reads
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: on dev it read 8 distinct bios and 8 distinct clinical texts, ran both models (0 refused, 0 failed for each) and wrote both pages to the Desktop
- [x] Data persists — the two HTML files exist on the Desktop after the run; nothing is written to any database, by design
- [ ] Create / edit / delete all exercised — n/a: the script creates two files and nothing else
- [ ] Empty state renders sensibly — n/a: with no texts the script exits 1 saying "No texts to compare"; that was read in the code, not run
- [x] Invalid input is rejected with a readable message: an unavailable model (Gemma 3, Qwen3) produced "The program could not be reached for this item: <reason>" on the page, not a crash
- [x] Boundary cases checked: `--count 2` and `--count 3` runs gave the expected number of items; a short bio below 40 characters is excluded in SQL

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a: no page | n/a | n/a |
| signed out | n/a: no page | n/a | n/a |

- [ ] Every login above tested — n/a: no page or action in the app changed
- [ ] A login that should not have access is blocked server-side — n/a: no page or action in the app changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: nothing a shelter user sees
- [ ] Translatable strings go through the translation path — n/a: no app strings
- [ ] Mobile viewport (375px) — n/a: no app page; the comparison page stacks its columns below 40rem
- [ ] Browser console clean — n/a: no app page
- [ ] Network clean — n/a: no app page

## 6. Regression

- [x] The pages nearest the change still work: `node scripts/check-translate-worker.mjs` runs in the test gate, unchanged, and passed
- [ ] Any shared file touched checked from a second page — n/a: no shared app file touched; `worker/translate-engines.mjs` is imported, not edited
- [x] Nothing merged from `main` during `sync` was broken by this branch (nothing was merged; gates green)

## 7. Documentation

- [ ] Backlog item ticked — n/a: deliberately not ticked; it waits on Lutan's production run and the managers, and its title and tail were rewritten to say so
- [x] Non-obvious design choices added as `docs/decisions/2026-12-01-translation-model-bakeoff.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a developer script and a paper comparison; no shelter user, Admin or product administrator sees anything appear, move or disappear
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned**: the dev counts, the model errors (5018, 5028) and the classifier refusal are quoted from runs

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header — n/a: nothing deploys; the script runs from a checkout
- [ ] Deployed SHA matches the tested SHA — n/a: nothing deploys

### On the deployed build

- [ ] Deployed to test — n/a: nothing deploys
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing deploys
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date logic
- [ ] **Boundary or banding change** — n/a: none
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — n/a: the only pasted evidence is the gates block, copied from the run
- [ ] Public pages re-checked — n/a: no public page changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: nothing deploys
- [ ] `strip-baked-env` seen — n/a: nothing deploys
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `--env production --dry-run` run — n/a: no migration
- [ ] Production backup fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: nothing deploys; deleting the script undoes it

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `--reading` prints its full output and then Node exits with a Windows teardown assertion (`UV_HANDLE_CLOSING`), a known noise case | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Lutan runs the comparison on production's real texts and hands `comparison.html` to the two managers | main checkout, `node scripts/translation-bakeoff.mjs --env production` |
| 2 | The two managers mark the comparison; whether the Thai reads well can only be judged by a Thai speaker | printed copies |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (translation-model-bakeoff stream)  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan's production run and the two managers' marking

Manual verification by: pending: Lutan's production run and the managers' marking

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass with accepted defects

Release manager acknowledgement: n/a: nothing is deployed
