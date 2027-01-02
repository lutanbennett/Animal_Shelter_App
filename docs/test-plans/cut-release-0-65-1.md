# Feature test plan — cut-release-0-65-1

## Header

| | |
|---|---|
| Feature | Cut release `0.65.1`, **minor, no email**: move the `unreleased` notes into a new register entry and bump the version to match |
| Backlog item | none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-65-1` @ `C:\Development\Animal_Shelter_cut-release-0-65-1` |
| Dev server | `next start` on 3012 behind a relay on 3013, for the page sweep only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2027-01-02 |
| Carries a migration? | no — but **3 migrations** (`0687`–`0689`) sit between `main` and both production and UAT |
| Tested at SHA | `5aa36039b` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — *"Let's do a minor release no email take note of gaps in test"*
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), the version fields of `package.json` and `package-lock.json`, `docs/deferred-notes-settled.json`, this plan
- [x] Cards affected identified — none changes behaviour in this PR
- [x] Anything explicitly **out of scope** written down — the production Worker deploy (Lutan's), the migrations' apply, the release record and handover

**The version follows from the email answer**: `major: false` and the last-number bump, `0.65.0 → 0.65.1`.

**Deferred notes.** `dclck-photos` and `jyorg-schema` are answered by `0.65.0`'s own notes; `pimem-memory` is a build setting nobody sees. All three are written down as settled.

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: cut from `origin/main` at `5aa36039b`, and merges are held
- [x] The four gates of `scripts/gates.mjs`, run as the same four npm commands, the first three side by side, each with its own exit code read

```
test exited 0 after 167s
typecheck exited 0 after 185s
lint exited 0 after 244s
build exited 0 after 174s
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/cut-release.mjs 0.65.1 2027-01-02 minor --verify` — all 17 assertions passed (`5 vs 5`)
- [x] **Mail ABSENCE asserted** — `majorReleasesSince("0.65.0")` is empty, with a control from further back that still finds `0.65.0`
- [x] `node scripts/check-release-guards.mjs` — every line ok
- [x] `node scripts/check-deferred-notes.mjs` — every candidate answered, see §1
- [x] `node scripts/check-test-plan.mjs --base e355a0db4 --finished` — 6 lines named, all the template's own guidance text left in a finished plan, none an unfilled field
- [x] `npm run audit:register` — one high advisory (`GHSA-5j98-mcp5-4vw2`, `glob`), registered and still unreachable

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status` reviewed for production and UAT — 3 pending on each, none applied without a file; test has all of them
- [x] `--dry-run` reviewed for production and UAT — all three ok on both
- [x] Production apply plan stated — all three before the production Pi build; neither release-order guard has anything pending

## 4. Functional checks

- [x] The register loads and answers — newest entry `0.65.1`, `major: false`, 5 notes, `unreleased` empty
- [x] Every page opened as Admin on this build, on dev data — 256 addresses, two at a time; 250 opened first time. Four only forward to another page, one is a blank address of the script's own, and `/admin/security` said *Couldn't load* once and opened both times on the retest
- [x] Then 55 record pages by address, no fault: both timelines for a living, a deceased, a hospitalised, a fostered and two adopted animals, with Years and Weeks; procedures, re-home, prescriptions, weight, the edit forms, and Photos to approve
- [x] A procedure's note edited, removed, found under Show removed and restored, each read back after a reload
- [x] Three timelines at phone width: nothing runs off the side
- [x] Downloads — residents, vet costs, expenses and tax pack return their spreadsheet
- [ ] Photos to approve with hundreds waiting — pending: dev holds at most 17 on a tab, production had 324; to be looked at on production after the deploy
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
- [ ] **Release notes.** — n/a: a cut empties `unreleased` into the `0.65.1` entry, so it cannot gain a line
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Project ref and `strip-baked-env` lines read in the deploy output — deferred: release manager
- [x] `--env production --dry-run` clean — all three ok
- [x] Fresh production backup exists — 1 January 20:00 UTC, 14 held
- [x] Rollback position stated — the migrations replace one view, add three empty columns and two indexes, so `0.65.0`'s code runs over them; it would show a procedure archived meanwhile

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

Automated checks by: Claude (release manager session)  Date: 2027-01-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the row above

Manual verification by: pending: the row above; only the person who looked may tick it

### Result

- [x] Open defects are either fixed or explicitly accepted above

Result: pass with accepted defects
