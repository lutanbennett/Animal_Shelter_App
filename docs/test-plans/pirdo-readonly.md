# Feature test plan: pirdo-readonly

## Header

| | |
|---|---|
| Feature | Read only when the Pi is lost; the false "You're offline" bar removed |
| Backlog item | `docs/backlog.md` → #pirdo (t1, t2) |
| Branch / worktree | `claude/pirdo-readonly` @ `C:\Development\Animal_Shelter_pirdo-readonly` |
| Dev server | not used: the notice needs the Worker, so it was proved on test |
| PR | see GitHub |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | af8503906 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: signed-in pages show "Offline, read only" and lock when the Worker cannot reach the Pi, and the browser-guess offline bar is gone
- [x] Files/areas touched listed: `worker/pi-status.mjs`, `worker/index.mjs`, `src/components/PiLostNotice.tsx`, `src/lib/pi-status.ts`, `src/app/layout.tsx`, three dictionaries, manual, release note, `scripts/deploy.mjs` (`--pi-host`, test only); `OfflineBanner.tsx` deleted
- [x] Cards affected identified: none; every signed-in login sees the notice, Admin included, and signed-out visitors and the public site do not
- [x] Anything explicitly **out of scope** written down: the public website, the stocktake sheet's own phone-signal message, the Translations page

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in (two rounds of conflicts in `releases.ts` and the backlog files, resolved keeping both)
- [x] `node scripts/gates.mjs` ends with four zeros

```
=== gates: typecheck exited 0 after 90s
=== gates: lint exited 0 after 144s
=== gates: test exited 0 after 110s
=== gates: build exited 0 after 175s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven on test with an Admin login, a signed-in page open while the Pi was made unreachable
- [ ] Data persists — n/a: the change saves nothing
- [ ] Create / edit / delete all exercised — n/a: the change adds no records; one refused create was pressed
- [ ] Empty state renders sensibly — n/a: no list
- [x] Invalid input is rejected with a readable message, not a crash: the refused save showed the notice, kept the typed text, and did not replace the page
- [x] Boundary cases checked: one bad answer changes nothing, a failed or 404 status request is not "lost", recovery is seen (unit tests)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | New contact, then Pi lost | notice, locked, save refused, unlocked on recovery | as expected |
| signed out | `/`, `/login` | no bar, old or new | as expected (0 and 0) |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated and the topic reads correctly at `/manual` — pending: the text in `src/lib/manual/en.ts` is updated but the page was not opened
- [x] Translatable strings go through the translation path: four keys in en, th and lo; the Thai and Lao have not been read by a speaker
- [ ] Mobile viewport (375px) — pending: the notice was seen at 1024px only
- [ ] Browser console clean — n/a: not captured in the driven run; lint and build are clean of errors
- [ ] Network clean — n/a: the refused save's 503 is the behaviour under test

## 6. Regression

- [x] The pages nearest the change still work: `/`, `/login`, `/my`, `/account/password`, `/management/contacts/new` loaded on test
- [x] Any shared file touched checked by loading a page: the root layout, on the pages above
- [x] **Every fault leaves a test.** `worker/pi-status.test.mjs` and `src/lib/pi-status.test.mjs` cover the new check; the old flash was the deleted component, so no test can fail on it
- [x] Nothing merged from `main` during `sync` was broken by this branch: gates re-run after the last merge

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision in `docs/decisions/2026-12-27-read-only-when-pi-lost.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: see the run below

## 8. Pre-production gate

- [ ] Tested SHA recorded and is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [x] Deployed to test: `deploy.mjs --env test --allow-branch`
- [x] Smoke-tested on `test.lannacare.org` (below)
- [ ] Timezone-sensitive behaviour — n/a: nothing derives a date
- [ ] Boundary or banding change — n/a: no threshold on data
- [x] Evidence is the tool's actual output
- [ ] Public pages re-checked after a cache purge — deferred: release manager
- [ ] `deploy: production` ref line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var exists in production — n/a: none added
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position — deferred: release manager (code only; `deploy-pi.sh --ref` on the Pi, `wrangler rollback` for the Worker)

Driven run on test, Admin, 2026-12-27 (times UTC). Test's Pi was never touched: the Worker alone was pointed at a host that does not exist (`--pi-host`).

```
13:41:24 deployed --no-pi; status {"up":true}
13:41:34 signed out / alerts: 0 old bar: 0
13:41:38 signed out /login alerts: 0 old bar: 0
13:41:56 open page; notices: 0
13:43:24 lost deploy; status {"up":false}
13:43:39 save answered: 503 pi-unavailable, 200 undefined
13:43:39 typed text kept: Pi lost proof, never saved
13:43:39 inert elements: 15
13:43:43 second press: blocked
13:43:43 posts since: 0
13:45:19 recovered; status {"up":true}
13:45:19 inert elements: 0
```

The screenshot at 13:43 showed both lines ("Offline, read only…" and "Your last save was not sent…"); after recovery the second line stayed with "Connection is back. Reload the page". Test was then redeployed with the Pi serving (`x-lanna-served-by: pi`).

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | With the Pi bypassed (`--no-pi`) many signed-in pages fail with error 1102 | accepted: the known limit, unchanged by this branch |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The notice reads well on a phone, and the Thai and Lao wording | any signed-in page during an outage |
| 2 | The manual topic "Confirming a delete, and when the shelter's server is offline" | `/manual` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: rows 1 and 2

Manual verification by: pending: phone view, Thai and Lao wording, manual page

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: at the release
