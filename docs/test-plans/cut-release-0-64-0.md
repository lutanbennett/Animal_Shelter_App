# Feature test plan — cut-release-0-64-0

## Header

| | |
|---|---|
| Feature | Cut release `0.64.0`, **major, and it emails the admins**: move the `unreleased` notes into a new register entry and bump the version to match |
| Backlog item | none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-64-0` @ `C:\Development\Animal_Shelter_cut-release-0-64-0` |
| Dev server | `next start` on 3012 behind a relay on 3013, for the page sweep only |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-31 |
| Carries a migration? | no — but **7 migrations** (`0670`–`0676`) sit between `main` and both production and UAT |
| Tested at SHA | `1242d5c75` + this branch's commits |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — *"Let's do a major release, email to be sent and take note of gaps in test. Please also note there is a final stream merging which should make it into this release"* (the stream was `crshd-errors`, #3000, merged before the cut)
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json` and `package-lock.json` (version fields and the `ws` override), `docs/deferred-notes-settled.json`, `docs/advisory-register.json`, a decision file, this plan
- [x] Cards affected identified — none changes behaviour in this PR
- [x] Anything explicitly **out of scope** written down — the production Worker deploy (Lutan's), the migrations' apply, the release record and handover

**The version follows from the email answer**: *email to be sent* is `major: true` and the middle-number bump, `0.63.1 → 0.64.0`.

**Three notes changed their label, not their words.** They describe the CooperJaidee console, which a shelter's admins cannot open, and were marked `admin`; they are now `platform`, as `releases.ts` asks. `--verify` ran against a base of `origin/main` plus exactly those three labels.

**The `ws` override moved to 8.23.4.** The audit step found four high advisories published overnight. `docs/decisions/2026-12-31-ws-override-8-23-4.md`.

**Deferred notes.** `onelk-reports-schema` is closed by #2978, which wrote the note; `y1dqu-queue` waits on its own screen (`#y1dqu` t6) and is recorded as waiting.

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: cut from `origin/main` at `1242d5c75`, and merges are held
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 59s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 112s
=== gates: test — npm test
=== gates: test exited 0 after 98s
=== gates: build — npm run build
=== gates: build exited 0 after 165s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/cut-release.mjs 0.64.0 2026-12-31 major --verify --base <base with the three labels>` — all 17 assertions passed (`44 vs 44`)
- [x] **Mail PRESENCE asserted** — `majorReleasesSince("0.63.1")` is exactly `["0.64.0"]`, with a control from further back that still finds `0.63.0`
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-deferred-notes.mjs` — every candidate answered, see §1
- [x] `node scripts/check-test-plan.mjs --base 0acf52d58 --finished` — three plans flagged (`onelk-reports-schema`, `onelk-reports`, `updct-words`), each the template's own guidance on a ticked gates line, not an unfilled field; left as merged
- [x] `npm run audit:register` — exit 0 after the `ws` move: one high advisory (`GHSA-5j98-mcp5-4vw2`, `glob`), registered and still unreachable

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration in this PR
- [x] `node scripts/apply-migrations.mjs --status` reviewed for production and UAT — 670 applied, 7 pending on each, none applied without a file
- [x] `--dry-run` reviewed for production and UAT — all seven ok on both
- [x] Production apply plan stated — all seven before the production Pi build. `0676` must precede the Worker, whose translator now filters on the column it adds. `0674` sends origin photos already filed back to waiting, once; no page showed them publicly before

## 4. Functional checks

- [x] The register loads and answers — newest entry `0.64.0`, `major: true`, 44 notes, `unreleased` empty
- [x] Every page opened as Admin on this build, on dev data — 255 addresses, two at a time, through the relay that names the shelter. 248 opened first time. The rest were opened again: four only forward to another page, one is the bills export (which needs `?list=`), and Admin security showed *Couldn't load* once when a call to the dev sign-in service failed on the network, then opened. 16 record pages the first pass had no example of were opened by address: edit, move, hospital, re-home, deceased, archive files and adoption updates for one animal, diet and prescription edit, a visiting vet, a role's home, a website page and an animal's origin
- [x] What `crshd-errors` left undriven — the bills list and shop pages open, and the residents, bills, utilities, vet-cost, expenses and tax-pack downloads all return their spreadsheet. A nonsense filter shows no database wording. **Not covered:** a real database failure on those pages
- [ ] Data persists, CRUD, empty state, invalid input — n/a: static data compiled into the build
- [ ] Role access matrix — n/a: this PR changes no access

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no screen changes in this PR

## 6. Regression

- [x] Any shared file touched checked — `src/lib/releases.ts` is also read by `scripts/deploy.mjs` for the email; exercised through `majorReleasesSince` in §2
- [ ] **Every fault leaves a test.** — n/a: this PR fixes no fault in the app; the advisory register fails if one of the four returns

## 7. Documentation

- [ ] Backlog item ticked — n/a: a cut closes no backlog item
- [x] Decision file — `docs/decisions/2026-12-31-ws-override-8-23-4.md`
- [ ] **Release notes.** — n/a: a cut empties `unreleased` into the `0.64.0` entry, so it cannot gain a line
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed to test and smoke-tested — deferred: release manager
- [ ] Project ref and `strip-baked-env` lines read in the deploy output — deferred: release manager
- [x] `--env production --dry-run` clean — all seven ok
- [ ] Fresh production backup exists — deferred: release manager, read before the apply
- [x] Rollback position stated — the migrations add columns, functions and a view and tighten one read rule, so the code can go back to `0.63.1` over them; origin photos would stay unapproved, which that code does not read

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

Automated checks by: Claude (release manager session)  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the row above

Manual verification by: pending: the row above; only the person who looked may tick it

### Result

- [x] Open defects are either fixed or explicitly accepted above

Result: pass with accepted defects
