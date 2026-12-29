# Feature test plan — cut-release-0-63-0

## Header

| | |
|---|---|
| Feature | Cut release `0.63.0`, **major, and it emails the admins**: move the `unreleased` notes into a new register entry and bump the version to match |
| Backlog item | none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-63-0` @ `C:\Development\Animal_Shelter_cut-release-0-63-0` |
| Dev server | `next start` on 3002, for the page sweep only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-29 |
| Carries a migration? | no — but **9 migrations** (`0651`–`0659`) sit between `main` and both production and UAT |
| Tested at SHA | `fca27028d` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — *"Let's do a major release, email to be sent, take note of gaps in test"*
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json`, `package-lock.json` (version fields), `docs/deferred-notes-settled.json`, this plan, and one unfilled template field in a merged plan (`vtmod-multi`)
- [x] Cards affected identified — none changes behaviour in this PR
- [x] Anything explicitly **out of scope** written down — the production Worker deploy (Lutan's), the small logo and photo Worker's production deploy (Lutan's), the migrations' apply, the release record and handover

**The version follows from the email answer**: *email to be sent* is `major: true` and the middle-number bump, `0.62.0 → 0.63.0`.

**One note was added**, owed since `0.62.0`: the shelter's logo loads quickly wherever a page or an email shows it. `--verify` ran against a base of `origin/main` plus exactly that note.

**Deferred notes.** `phfst-cache` waits on the small Worker's production deploy, which must follow the app Worker's; `wlcme-video` is covered by the note `wlcme-panel-video` wrote. Both, and the logo pair, are answered in `docs/deferred-notes-settled.json`.

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: cut from `origin/main` at `fca27028d`, and merges are held
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 53s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 108s
=== gates: test — npm test
=== gates: test exited 0 after 104s
=== gates: build — npm run build
=== gates: build exited 0 after 165s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/cut-release.mjs 0.63.0 2026-12-29 major --verify --base <base with the one added note>` — all 17 assertions passed (`22 vs 22`)
- [x] **Mail PRESENCE asserted** — `majorReleasesSince("0.62.0")` is exactly `["0.63.0"]`, with a control from further back that still finds `0.62.0`
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-deferred-notes.mjs` — every candidate answered, see §1
- [x] `node scripts/check-test-plan.mjs --base e29b6f29c --finished` — two plans held a template placeholder: `vtmod-multi` is filled in this PR; `stpie-count` line 43 is the template's own guidance on a ticked gates line, not a field, and is left as merged
- [x] `npm run audit:register` — exit 0: one high advisory (`GHSA-5j98-mcp5-4vw2`, `glob`), registered and still unreachable

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status` reviewed for production and UAT — 651 applied, 9 pending on each, none applied without a file
- [x] `--dry-run` reviewed for production and UAT — all nine ok on both
- [x] Production apply plan stated — all nine before the production Pi build

## 4. Functional checks

- [x] The register loads and answers — newest entry `0.63.0`, `major: true`, 22 notes, `unreleased` empty
- [x] Every page opened as Admin on this build — 225 pages. The first pass lost its sign-in after 103, for a reason not established; all 99 pages that then landed on sign-in opened on a second pass without losing it. The code that decides who is signed in (`src/lib/supabase/proxy.ts`) did not change in this range. Diets, Purchasing and Cashflow showed a database time-out only while several heavy pages loaded at once; each opened alone, and `diet_forecast` and `medication_forecast` measured 20 to 60 ms warm on UAT and dev. Pages under `/platform` were not covered, and 11 record pages had no example row
- [ ] Data persists, CRUD, empty state, invalid input — n/a: static data compiled into the build
- [ ] Role access matrix — n/a: this PR changes no access

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no screen changes in this PR

## 6. Regression

- [x] Any shared file touched checked — `src/lib/releases.ts` is also read by `scripts/deploy.mjs` for the email; exercised through `majorReleasesSince` in §2
- [ ] **Every fault leaves a test.** — n/a: this PR fixes no fault

## 7. Documentation

- [ ] Backlog item ticked — n/a: a cut closes no backlog item
- [ ] Decision file — n/a: no design choice
- [ ] **Release notes.** — n/a: a cut empties `unreleased` into the `0.63.0` entry, so it cannot gain a line
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Project ref and `strip-baked-env` lines read in the deploy output — deferred: release manager
- [x] `--env production --dry-run` clean — all nine ok
- [x] Fresh production backup exists — last night's dump, on the Pi and in R2
- [x] Rollback position stated — the migrations add columns, a table, functions and looser name rules, so the code can go back to `0.62.0` over them

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | Plans in this range are `pending:` on a person; none is a `Result: fail` | accepted and listed in the release record, as asked |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The pending plans, listed by name in the release record | the people each plan names |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the row above

Manual verification by: pending: the row above; only the person who looked may tick it

### Result

- [x] Open defects are either fixed or explicitly accepted above

Result: pass with accepted defects
