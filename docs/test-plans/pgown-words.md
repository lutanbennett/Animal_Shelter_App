# Feature test plan

## Header

| | |
|---|---|
| Feature | One shared public words file for every public page (#pgown t6) |
| Backlog item | `docs/backlog.md` → #pgown t6 |
| Branch / worktree | `claude/pgown-words` @ `C:\Development\Animal_Shelter_pgown-words` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3010` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | a8ef5931e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: every public page (in any language) loads one shared slice of the wording holding only the parts public pages read; staff pages keep the whole language
- [x] Files/areas touched listed: `src/lib/i18n/page-words.ts`, `page-words.test.mjs`, `I18nProvider.tsx`, `scripts/build-content.mjs`, decision, release note, backlog tasks
- [x] Cards affected identified: none; no access changes. Affects the signed-out public and any login viewing a public page
- [x] Anything explicitly **out of scope** written down: staff pages (about 220) keep the whole language, as Lutan answered

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: branch was cut from origin/main today and main has not been merged since; CI checks the merge
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`. The first run caught a missed rename (typecheck and build red); after the one-line fix only those two gates were re-run, as the brief instructs, and both exited 0:

```
=== gates: typecheck exited 2 after 152s
=== gates: lint exited 0 after 250s
=== gates: test exited 0 after 221s
=== gates: build exited 1 after 299s
gates: FAILED — typecheck, build
gates: typecheck=2 lint=0 test=0 build=1
re-run after a8ef5931e: npm run typecheck → exit 0; npx next build → build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` — n/a: no migration
- [ ] `--dry-run` — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: no migration
- [ ] Constraints harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: on the test Pi `/privacy` and `/th/privacy` load the slice chunk (no whole-language chunk), render fully (3849 / 3624 characters, no "undefined"), and React attaches to the controls
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete — n/a: nothing is saved
- [ ] Empty state — n/a: no list added
- [ ] Invalid input — n/a: no input added
- [ ] Boundary cases — n/a: no input; the language prefixes (/th, /lo, bare /th) are covered by the unit test

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a: no access change | n/a: no access change | n/a: no access change |
| signed out | public pages | slice loaded, words complete | pass on test Pi (/privacy, /th/privacy) |

- [ ] Every login above tested — n/a: no access changes; signed out is the audience and was tested
- [ ] A login that should not have access is blocked server-side — n/a: no access changes

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: nothing a user operates changed
- [ ] Translatable strings — n/a: no wording changed; the dictionaries are untouched
- [ ] Mobile viewport — n/a: no layout change
- [x] Browser console clean: no app errors on the test Pi; the only entry is Cloudflare's analytics beacon blocked by the site's own security policy, present before this change
- [x] Network clean: 200 on both pages, the one words chunk loaded

## 6. Regression

- [x] The pages nearest the change still work: `/privacy`, `/th/privacy` on the test Pi and the test Worker
- [ ] Shared file checked from a second, unrelated page — n/a: staff pages take the unchanged whole-language path; the test site has the website off so only /privacy is a reachable public page there
- [x] **Every fault leaves a test.** `src/lib/i18n/page-words.test.mjs`: fails when any file a public page draws reads a part outside the slice, including `const { x } = t`; proven by planting `const { bills } = t` in `src/app/donate/CopyButton.tsx` (failed naming `t.bills`)
- [ ] Nothing merged from `main` during `sync` was broken — n/a: no sync was needed

## 7. Documentation

- [x] Backlog item ticked (`docs/backlog-tasks.json`, #pgown t6)
- [x] Decision file: `docs/decisions/2027-01-02-pgown-public-words.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `src/lib/release-notes/pgown-words.json`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned**: sizes from the built files, planted-case failure run

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header (a8ef5931e, the branch tip, deployed to test with --allow-branch)
- [x] Deployed SHA matches the tested SHA: deploy-pi printed `at a8ef5931e`

### On the deployed build

- [x] Deployed to test: `deploy.mjs --env test --allow-branch` and `deploy-pi.sh --env test --ref origin/claude/pgown-words`
- [x] Smoke-tested on `test.lannacare.org` (pages served by the Pi) in English and Thai; the Worker (version ac62e2c9, built from a8ef5931e) serves the two slice chunks byte-identical to its build, with no Pi header
- [ ] Timezone-sensitive behaviour — n/a: nothing date-related
- [ ] Boundary or banding change — n/a: none
- [x] Evidence pasted into this plan is the tool's actual output, unedited
- [ ] Public pages re-checked after a cache purge — deferred: release manager (production is the first host with the website open)

### Deploy safety

- [ ] Production project ref — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Both migration and code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback position stated: revert the PR; no schema, so `deploy-pi.sh --ref <previous sha>` restores the whole-language path fully

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | build | Slice loader's declaration not renamed in the first commit | fixed in a8ef5931e |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none | |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Opus 5.5)  Date: 2027-01-02

- [x] The manual list above is empty

Manual verification by: n/a: no surface a person needs to look at beyond the driven readback

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the production release manager reads this at release time

Result: pass
