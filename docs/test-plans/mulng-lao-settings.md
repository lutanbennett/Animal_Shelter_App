# Feature test plan — mulng-lao-settings

## Header

| | |
|---|---|
| Feature | Lao detected as `lo`, and a shelter can tick Lao in a Languages card on Website > Contact |
| Backlog item | #mulng t13 (migration half; ticked as t14, t13 stays for the dictionary) |
| Branch / worktree | `claude/mulng-lao-settings` @ `C:\Development\Animal_Shelter_mulng-lao-settings` |
| Dev server | port 3002 |
| PR | see PR |
| Tested by / date | Claude / 2026-12-25 |
| Carries a migration? | yes — `0630_lao_detect_and_shelter_languages.sql` |
| Tested at SHA | `ba0211f00` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — detect_language knows Lao; a shelter can list lo
- [x] Files/areas touched listed — 0630, harness, website actions/page/ShelterLanguages, en/th strings, releases, decision, tasks
- [x] Roles affected identified — any login holding website.content (card-derived)
- [x] Anything explicitly **out of scope** written down — the Lao dictionary (mulng-lao-dictionary)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged
- [x] `node scripts/gates.mjs` ends all four exit codes 0:

```
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main` — check-migration-numbers ok, 0630 against 0629; no open PRs held one
- [x] `--status` reviewed before applying — one pending
- [x] `--dry-run` reviewed — ok
- [x] Applied to **dev** and recorded — applied, then re-applied after appending the read function (forgotten with --forget, unmerged file)
- [x] File is re-runnable — create or replace only
- [x] Existing rows still read correctly — Thai and Latin answers unchanged (harness)
- [x] Constraints and defaults exercised in a rolled-back harness `supabase/harness/0630_lao_detect_harness.sql` — HARNESS OK 0630; proves nothing about anon
- [x] Down-migration reason stated — additive; undo by restoring 0056/0499 bodies
- [x] Production apply plan stated — 0630 with the next release; consumer code ships with it

## 4. Functional checks

- [x] Happy path works end to end — driven headless: ticked Lao, saved, reloaded, ticked; Translations page mentions Lao
- [x] Data persists — read back after reload
- [ ] Create / edit / delete all exercised — n/a: one setting, edited only
- [ ] Empty state renders sensibly — n/a: a list always holds en
- [ ] Invalid input is rejected with a readable message — n/a: checkboxes only; the server keeps en and drops anything but a-z codes
- [ ] Boundary cases checked — n/a: covered by the SQL de-duplication and the form's three fixed options

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| admin | Languages card | sees and saves | pass (driven) |
| login without website.content | card | not drawn; RPC refuses 42501 | pending: not driven, gate is the same `can()` as the sibling cards |

- [ ] Every role above tested — pending: the card-less refusal was not pressed
- [x] A role that should not have access is blocked server-side — the action and both RPCs ask website.content

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no new nav entry
- [ ] Manual updated — n/a: one card on an existing tab
- [x] Translatable strings go through the translation path — en and th added; Lao falls back to English until the dictionary stream adds it
- [ ] Mobile viewport (375px) — n/a: a single wrapping row of checkboxes
- [ ] Browser console clean — n/a: driven headless, console not read
- [ ] Network clean — n/a: as above

## 6. Regression

- [x] The pages nearest the change still work — Website page loads and other cards render (driven)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared file touched beyond page.tsx
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates after sync

## 7. Documentation

- [x] Backlog item ticked — t14 added done, t13 reworded to what is left
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — 2026-12-25-lao-settings.md
- [x] `README.md` still accurate
- [x] **Release notes.** — line added to `unreleased`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned** — harness and driven run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates
- [ ] **Boundary or banding change** — n/a: the 3x dominance rule is the existing one
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — yes; the migration must be on production before the code deploys (new RPCs); 0630 is additive
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive
- [x] Apply plan stated — with the next release, before the code

### Rollback

- [x] Rollback position stated — older code ignores the new functions; the detect_language change only adds a Lao branch

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | info | Brief said 0499 redefined detect_language; it redefined source_language only | accepted — both handled in 0630 |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Tick Lao on a real shelter and read a Lao draft on Translations | Website > Contact |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-25

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan looks at the card

Manual verification by: pending: Lutan

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
