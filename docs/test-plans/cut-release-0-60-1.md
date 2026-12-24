# Feature test plan — cut-release-0-60-1

## Header

| | |
|---|---|
| Feature | Cut release `0.60.1`, **minor, no email of its own**: move the 2 `unreleased` notes into a register entry and bump the version |
| Backlog item | none — the release-cut step in `docs/release-procedure.md` §4 |
| Branch / worktree | `claude/cut-release-0-60-1` @ `C:\Development\Animal_Shelter_select-trailing-comma` (the fix's worktree, reused) |
| Dev server | not started — this PR changes register data, not the app |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-24 |
| Carries a migration? | no, and none is pending on production, UAT or dev |
| Tested at SHA | `739c642a9` + this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — *"Yes, ship 0.60.1"*, answering a question that said *with no email*
- [x] Files/areas touched listed — `src/lib/releases.ts` (data only), `package.json`, `package-lock.json`, this plan
- [x] Cards affected identified — none changes behaviour; the 2 notes are tagged `view_medical`/`medical_records` and `residents`
- [x] Out of scope written down — the deploys, the two release records and the handover

**The production Worker is still on `0.59.3`**, because `0.60.0`'s deploy was withdrawn before it ran. So the deploy that carries this release **does send the `0.60.0` email** Lutan asked for: `majorReleasesSince("0.59.3")` is `["0.60.0"]`, read from this tree. This release adds nothing to it.

## 2. Automated gates

- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 11s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 97s
=== gates: test — npm test
=== gates: test exited 0 after 74s
=== gates: build — npm run build
=== gates: build exited 0 after 76s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit
- [x] `node scripts/cut-release.mjs 0.60.1 2026-12-24 minor --verify` — all 17 assertions passed (`2 vs 2` notes)
- [x] Mail ABSENCE for this release asserted — `majorReleasesSince("0.60.0")` is `[]`, with a control that still finds `0.60.0`
- [x] `node scripts/check-release-guards.mjs` — exit 0
- [x] `node scripts/check-deferred-notes.mjs` — no candidate and nothing carried

## 3. Schema and data — *skip if no migration*

- [ ] Migration — n/a: none in the range

## 4. Functional checks

- [ ] CRUD, empty state, invalid input, access — n/a: static data; the fix itself is proved in `docs/test-plans/select-trailing-comma.md`

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile — n/a: no screen changes in this PR

## 6. Regression

- [x] `src/lib/releases.ts` is also read by `scripts/deploy.mjs` for the email — exercised above

## 7. Documentation

- [ ] **Release notes.** — n/a: a cut empties `unreleased` into its entry, so it cannot gain a line
- [x] Commit messages say why, not just what

## 8. Pre-production gate

- [ ] Deployed and verified on production, test and UAT — deferred: release manager
- [x] Rollback position stated — code only; rolling back to `0.60.0` brings the two faults back and nothing else

## Defects found

None in this PR.

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Feed Special Diets lists the animals, and an animal's Edit page names its enclosure | production, signed in, after the deploy |

## Sign-off

- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-24

Manual verification by: pending: the row above

### Result

Result: pass
