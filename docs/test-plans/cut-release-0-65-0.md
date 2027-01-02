# Feature test plan — cut-release-0-65-0

## Header

| | |
|---|---|
| Feature | Cut release `0.65.0`, **major, and it emails the admins**: move the `unreleased` notes into a new register entry and bump the version to match |
| Backlog item | none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-65-0` @ `C:\Development\Animal_Shelter_cut-release-0-65-0` |
| Dev server | `next start` on 3012 behind a relay on 3013, for the page sweep only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2027-01-01 |
| Carries a migration? | no — but **10 migrations** (`0677`–`0686`) sit between `main` and both production and UAT |
| Tested at SHA | `915c9dad0` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — *"Batch 3 has merged, major release with email. Take note of gaps in test"*
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), the version fields of `package.json` and `package-lock.json`, `docs/deferred-notes-settled.json`, this plan
- [x] Cards affected identified — none changes behaviour in this PR
- [x] Anything explicitly **out of scope** written down — the production Worker deploy (Lutan's), the migrations' apply, the release record and handover

**The version follows from the email answer**: `major: true` and the middle-number bump, `0.64.0 → 0.65.0`.

**One note changed its label, not its words.** "System status now shows how many emails have gone out today" describes a tile only the CooperJaidee console draws (`CHECK_SCOPE.releaseMail` is `platform`); it was marked `admin` and is now `platform`. `--verify` ran against `origin/main` plus exactly that label.

**All mail now goes through Resend, and production's Worker had no Resend key.** Found before the cut by listing the secret names. With Lutan's yes, `RESEND_API_KEY` alone was added to production and read back (28 names, then 29). UAT's Worker has none either and was left so: it holds copies of real people.

**Deferred notes.** `spfav-schema` and `onelk-reports-schema` are answered by their app halves' own notes, and are written down as settled.

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: cut from `origin/main` at `915c9dad0`, and merges are held
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 84s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 158s
=== gates: test — npm test
=== gates: test exited 0 after 137s
=== gates: build — npm run build
=== gates: build exited 0 after 211s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/cut-release.mjs 0.65.0 2027-01-01 major --verify --base <base with the one label>` — all 17 assertions passed (`34 vs 34`)
- [x] **Mail PRESENCE asserted** — `majorReleasesSince("0.64.0")` is exactly `["0.65.0"]`, with a control from further back that still finds `0.64.0`
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-deferred-notes.mjs` — every candidate answered, see §1
- [x] `node scripts/check-test-plan.mjs --base fcab88035 --finished` — exit 0, nothing to fix
- [x] `npm run audit:register` — exit 0: one high advisory (`GHSA-5j98-mcp5-4vw2`, `glob`), registered and still unreachable

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status` reviewed for production and UAT — 10 pending on each, none applied without a file; test has all of them
- [x] `--dry-run` reviewed for production and UAT — all ten ok on both
- [x] Production apply plan stated — all ten before the production Pi build; neither release-order guard has anything pending

## 4. Functional checks

- [x] The register loads and answers — newest entry `0.65.0`, `major: true`, 34 notes, `unreleased` empty
- [x] Every page opened as Admin on this build, on dev data — 255 addresses, two at a time, through the relay that names the shelter; 250 opened first time and no server error was logged. The rest: four old addresses that only forward (each lands on its new page) and one blank address of the script's own. Then 37 record pages by address, the first pass having no example: every tab of a living and of a deceased animal, edit, move, hospital, re-home, deceased and undo, archive files, diet and prescription edit, a role's home and a website page
- [x] Downloads — residents, vet costs, expenses and tax pack return their spreadsheet; `/bills/export` needs `?list=` and says so
- [ ] The Happy endings journey and origin pages with real data — n/a: dev holds no recent adoption or published origin story, so neither page was opened here; `jyorg-story`'s own plan covers them
- [ ] Data persists, CRUD, empty state, invalid input — n/a: static data compiled into the build
- [ ] Role access matrix — n/a: this PR changes no access

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no screen changes in this PR

## 6. Regression

- [x] Any shared file touched checked — `src/lib/releases.ts` is also read by `scripts/deploy.mjs` for the email; exercised through `majorReleasesSince` in §2
- [ ] **Every fault leaves a test.** — n/a: this PR fixes no fault in the app

## 7. Documentation

- [ ] Backlog item ticked — n/a: a cut closes no backlog item
- [ ] Decision file — n/a: nothing was decided here that the release record does not hold
- [ ] **Release notes.** — n/a: a cut empties `unreleased` into the `0.65.0` entry, so it cannot gain a line
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Project ref and `strip-baked-env` lines read in the deploy output — deferred: release manager
- [x] `--env production --dry-run` clean — all ten ok
- [ ] Fresh production backup exists — deferred: release manager, read before the apply
- [x] Rollback position stated — the migrations add columns, tables and functions and relax rules, so `0.64.0`'s code can run over them; its buttons for a deceased animal would stay hidden while the database allows more

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | Production's Worker had no Resend key, so no release email or trial notice could have gone out | fixed before the cut, with Lutan's yes |
| 2 | medium | Plans in this range are `pending:` on a person; none is a `Result: fail` | accepted and listed in the release record, as asked |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The pending plans, listed by name in the release record | the people each plan names |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2027-01-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the row above

Manual verification by: pending: the row above; only the person who looked may tick it

### Result

- [x] Open defects are either fixed or explicitly accepted above

Result: pass with accepted defects
