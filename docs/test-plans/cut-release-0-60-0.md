# Feature test plan — cut-release-0-60-0

## Header

| | |
|---|---|
| Feature | Cut release `0.60.0`, **major, and it emails the admins**: move the 34 `unreleased` notes into a new register entry and bump the version to match |
| Backlog item | `docs/backlog.md` → none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-60-0` @ `C:\Development\Animal_Shelter_cut-release-0-60-0` |
| Dev server | not started — this PR changes register data, not the app |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-24 |
| Carries a migration? | no — but **18 migrations** (`0604`–`0621`) sit between production and `main`; UAT lacked two (`0620`, `0621`), applied before this cut |
| Tested at SHA | `55b26d0ce` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — *"Lets do a major release, email to be sent and take note of testing gaps"*, with `xprpt-drill` to be let in first; it merged as #2726 before the cut
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json`, `package-lock.json` (version fields), this plan, `docs/deferred-notes-settled.json` (four answers), and unfilled header fields in two merged plans (`logo-proxy`, `ostry-resident-story`)
- [x] Cards affected identified — none changes behaviour in this PR. Of the 34 notes, 29 are card-tagged, 2 are `admin: true`, 3 are plain, none is `platform: true`
- [x] Anything explicitly **out of scope** written down — the production Worker deploy (Lutan's), the migrations' apply, the release record and handover

**The version follows from the email answer**, as the runbook requires: *email to be sent* is `major: true` and the middle-number bump, `0.59.3 → 0.60.0`.

**Deferred notes.** Three were carried because their `0.59.3` answers were given on the command line and never written to the settled file: `drop-th-columns`, `time-zone-step-4`, `uat-drive-placeholder-unique`. All three are now recorded there as never owed. `pi-swap` (new in this range) is recorded the same way: a Pi set-up script nobody using the app sees.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — n/a: the worktree was cut from `origin/main` at `55b26d0ce`; only a planner handover (documents) merged after it
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 119s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 116s
=== gates: test — npm test
=== gates: test exited 0 after 68s
=== gates: build — npm run build
=== gates: build exited 0 after 197s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/cut-release.mjs 0.60.0 2026-12-24 major --verify` — all 17 assertions passed, including every note carried across character-identical (`34 vs 34`)
- [x] **Mail PRESENCE asserted** — `majorReleasesSince("0.59.3")` is exactly `["0.60.0"]`, with a control from further back that still finds `0.59.0`
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-deferred-notes.mjs` — every candidate answered, see §1
- [x] `node scripts/check-test-plan.mjs --base aaccc17ab --finished` — four unfilled template fields in two plans, filled in this PR
- [x] `npm run audit:register` — exit 0: one high advisory (`GHSA-5j98-mcp5-4vw2`, `glob`), registered and still unreachable

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status --env production` reviewed — 604 applied, 18 pending (`0604`–`0621`), none applied without a file
- [x] UAT read the same way — 620 applied, 2 pending; both applied and read back with `assert-schema.mjs --env uat` exit 0
- [ ] `--dry-run` reviewed for production — pending: the apply step
- [ ] Applied to **dev** — n/a: no migration in this PR
- [x] Production apply plan stated — all 18 before the production Pi build, because the new code reads columns they add. Every file was searched for drops: none drops a column or table

## 4. Functional checks

- [x] Happy path works end to end — `releases` loaded the way `scripts/deploy.mjs` loads it: newest entry `0.60.0`, `major: true`, 34 notes, `unreleased` empty
- [ ] Data persists, CRUD, empty state, invalid input — n/a: static data compiled into the build
- [ ] Role access matrix — n/a: this PR changes no access

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no screen changes in this PR

## 6. Regression

- [x] Any shared file touched checked — `src/lib/releases.ts` is also read by `scripts/deploy.mjs` for the email; exercised through `majorReleasesSince` in §2

## 7. Documentation

- [ ] Backlog item ticked — n/a: a cut closes no backlog item
- [ ] Decision file — n/a: no design choice; the deferred-note answers are in `docs/deferred-notes-settled.json`
- [ ] **Release notes.** — n/a: a cut empties `unreleased` into the `0.60.0` entry, so it cannot gain a line
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Project ref and `strip-baked-env` lines read in the deploy output — deferred: release manager
- [ ] `--env production --dry-run` clean — deferred: release manager
- [x] Fresh production backup exists — newest dump 9 hours old, in both Drive and R2
- [x] Rollback position stated — the migrations add; `0605` recreates two views and `0608` replaces one function. Rolling the **code** back to `0.59.3` would bring back defect 1 below, so forward is the only good direction

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | **`0.59.3` broke the animal page and its Edit page on production.** `0600` dropped `residents.colour_th` and the code shipped with it still selected that column (`git grep colour_th aaccc17ab`). Fixed on `main` by #2674 | fixed by this release |
| 2 | medium | 22 of the 67 plans added in this range are `pending:` on a person looking; none is a `Result: fail` | accepted and listed in the release record, as asked |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | An animal's page and its Edit page open | a person signed in on production, after the deploy |
| 2 | The 22 pending plans, listed by name in the release record | the people each plan names |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-24

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the two rows above

Manual verification by: pending: the two rows above; only the person who looked may tick them

### Result

- [x] Open defects are either fixed or explicitly accepted above

Result: pass with accepted defects
