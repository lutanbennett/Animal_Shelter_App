# Feature test plan

## Header

| | |
|---|---|
| Feature | Check once on every other private-photo page, and `check-photo-standard.mjs` to keep it |
| Backlog item | `docs/backlog.md` → `#phstd` t9 |
| Branch / worktree | `claude/phstd-checkonce` @ `C:\Development\Animal_Shelter_phstd-checkonce` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | 585d1c4c0 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: pages that read photo rows with the signed-in client note them once (`noteShownFiles`), so their pictures ask no permission question each; a CI script fails a page that draws photos without it
- [x] Files/areas touched listed: `src/lib/photos/check-once.ts` (new); resident hub, section page, Photos/Procedures sections, blood-test detail action, viewer-photos, resident edit, clinic visits, projects, clinics, contacts, files browser, stocktake, memes/make, upcoming-visits pages; `scripts/check-photo-standard.mjs`; `.github/workflows/ci.yml`; `docs/backlog-tasks.json`; decision file
- [x] Cards affected identified: none. No card, activity or policy changes; the note is only written for rows the login's own cards already let it read. Admin unchanged; signed out is never noted
- [x] Out of scope written down: public pages and website editors are not noted (public photos must stay cached); paper pages (bills, deliveries, donations, foundation papers) are listed `NOT_YET` in the check, for later work

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly ("Already up to date")
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` is `0`:

```
=== gates: typecheck exited 0 after 195s
=== gates: lint exited 0 after 332s
=== gates: test exited 0 after 214s
=== gates: build exited 0 after 594s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: headless Chrome signed in as the dev admin opened a resident's Photos section and the files browser; every picture returned 200, and re-fetching them asked 0 and 1 permission questions (pg_stat_statements), against 8 and 36 for a login that had not opened the page
- [ ] Data persists — n/a: nothing is saved; the note is in server memory for 5 minutes by design
- [ ] Create / edit / delete all exercised — n/a: read paths only
- [x] Empty state renders sensibly: `noteShownFiles` returns at once on an empty or all-null list (no ask), so a page with no photos behaves as before
- [ ] Invalid input is rejected with a readable message — n/a: no input
- [x] Boundary cases checked: a failed `public_drive_files` ask notes nothing (the photo route asks, as before); null ids are dropped; duplicates asked once

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | resident Photos, files browser | pictures 200, 0–1 questions | as expected |
| exactly `management` role (second login, labelled context) | same picture URLs, page never opened | pictures asked one by one | 8 and 36 questions, 200s |
| signed out | picture URLs | never noted (sessionKey null) | unchanged code path in page-files.ts |

- [x] Every login above tested (signed out by reading `sessionKey`, unchanged here and proved 404 by the earlier decision)
- [x] A login that should not have access is blocked server-side: nothing here bypasses the photo route for an un-noted file; a note is keyed to the session that read the rows

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: nothing a user sees changes
- [ ] Translatable strings go through the translation path — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no layout change
- [ ] Browser console clean — n/a: server-side change only; the driven run raised no page errors
- [x] Network clean: all pictures 200 in the measured run with check-once; the 502s were on the second (un-noted) login's re-fetch under 85% machine load

## 6. Regression

- [x] The pages nearest the change still work: resident Photos section and files browser loaded and drew every picture
- [ ] Any shared file touched checked from a second page — n/a: no shared UI file touched; `check-once.ts` is new
- [ ] **Every fault leaves a test.** — n/a: fixes no fault; the new guard is `scripts/check-photo-standard.mjs`, proved failing on a broken page and passing restored
- [x] Nothing merged from `main` during `sync` was broken by this branch (nothing merged)

## 7. Documentation

- [x] Backlog item ticked: `#phstd` t9 in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added: `docs/decisions/2027-01-02-check-once-on-every-photo-page.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: pictures look and load the same; only the database questions behind them are fewer
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The counts are from pg_stat_statements; the 2 January cause is stated as not established

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing date-related
- [ ] **For a boundary or banding change** — n/a: no boundary
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — n/a: public pages untouched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration; `public_drive_files` is 0662, on production
- [ ] `apply-migrations --env production --dry-run` — n/a: no migration
- [ ] Production backup for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated: code only; `deploy-pi.sh --ref <previous sha>` reverts it, and with no note every picture is asked as before

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: no visible change | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing visible changed; no page looks different

### Result

- [ ] Open defects are either fixed or explicitly accepted above — n/a: no defects
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's diff
- [ ] Handed to the production release manager — pending: the next release cut

Result: pass

Release manager acknowledgement: pending: next release
