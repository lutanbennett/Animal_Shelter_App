# Feature test plan

## Header

| | |
|---|---|
| Feature | The wording is data, loaded when a page needs it |
| Backlog item | `docs/backlog.md` → `#cfsiz` (t4, t2) |
| Branch / worktree | `claude/cfsiz-wording-lazy` @ `C:\Development\Animal_Shelter_cfsiz-wording-lazy` |
| Dev server | port 3008 |
| PR | #2854 |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | 2c45fc30b (the test deploy and driven checks ran at 60cbfa700; since then only `status/alerts.ts`, covered by the gates) |

## 1. Scope and risk

- [x] Change is described in one sentence: the three dictionaries are written as data at build time and read when needed, so no language is in the program, and no phrase shows anything different
- [x] Files/areas touched listed: `src/lib/i18n/`, `scripts/lib/dictionary-data.mjs`, `scripts/build-content.mjs`, and every server file that imported a dictionary's values (exports, alert mail, platform pages, assistant page list, playing cards, website page editor)
- [x] Cards affected identified: none; no permission, card or route check changes
- [x] Out of scope: the donation seal image held twice, and the Worker fallback's CPU limit

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, all four exit 0

```
=== gates: typecheck exited 0 after 16s
=== gates: lint exited 0 after 122s
=== gates: test exited 0 after 92s
=== gates: build exited 0 after 78s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (test deploy served by the Worker: login and reset page signed out, home, residents and manual signed in, English and Thai, reached by click)
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: nothing is written
- [ ] Empty state — n/a: no new screen
- [x] Invalid input: a phrase using a construct the data form does not know fails the build (`dictionary-data.test.mjs`)
- [x] Boundary cases: every key in en, th and lo rendered from source and from data with varied arguments, each choice taken both ways

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | the pages above, both CSV exports | unchanged | as expected, apart from defect 1 |
| signed out | login, reset password | unchanged | as expected |

- [ ] Every login above tested — n/a: no permission changes; admin and signed out were enough to read the wording
- [ ] A login without access is blocked server-side — n/a: no access check touched

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual updated — n/a: nothing a user does changes
- [ ] Translatable strings — n/a: no string added or changed
- [ ] Mobile viewport — n/a: no layout change
- [x] Browser console: no new errors on the driven pages (a blocked Cloudflare beacon under the security policy, and defect 1)
- [x] Network: only `/_content/` refused (404, on purpose), local Drive photo 502s, and defect 1

## 6. Regression

- [x] Nearest pages: playing cards, website page editor, Cooper's page (local server), residents CSV and expenses CSV (test)
- [x] Shared files checked by loading pages in both languages, not by reading
- [ ] Every fault leaves a test — n/a: no user fault fixed
- [x] Nothing merged from `main` during `sync` was broken (already up to date)

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision: `docs/decisions/2026-12-27-wording-as-data.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: no screen, wording or control changes for anyone; only the size of the program
- [x] Commit messages say why
- [x] Claims were measured: sizes from test deploys, CPU failures from `wrangler tail` on both builds

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [x] Deployed to test (`--allow-branch`), Worker 23,683 KiB against 31,517 KiB for `main`
- [x] Smoke-tested on `test.lannacare.org` with `--no-pi` so the Worker served the pages
- [ ] Timezone — n/a: no date logic changed
- [ ] Boundary or banding — n/a: none
- [x] Evidence figures are the deploy script's own output
- [ ] Public pages after cache purge — n/a: `PUBLIC_SITE` is off on test
- [ ] Production deploy lines — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — deferred: release manager (rebuild the previous commit on the Pi; no data or schema changes)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | With the Pi bypassed, the Worker returns Cloudflare 1102 (CPU limit) on some signed-in requests: 5 of 19 on this branch, 5 of 18 on `main` | accepted: not caused by this change, `docs/pi-hosting.md` |
| 2 | — | First build kept an unreachable `import()` and saved nothing | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [ ] The manual list above is empty — n/a: nothing in it, the wording is compared by test

Manual verification by: n/a: no visible change for a person to look at

### Result

- [x] Open defects are fixed or accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release

Result: pass with accepted defects
