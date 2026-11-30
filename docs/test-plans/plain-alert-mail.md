# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Plain-English status alert mail with a call to action and a Thai section |
| Backlog item | `docs/backlog.md` → `#mlpln` |
| Branch / worktree | `claude/plain-alert-mail` @ `C:\Development\Animal_Shelter_plain-alert-mail` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-11-30 |
| Carries a migration? | no |
| Tested at SHA | 9da7908b8 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: every one of the twelve health checks now has a plain meaning (English and Thai) and a call to action from a fixed set, both required by the type, with the technical detail kept below them and the Thai section after the English
- [x] Files/areas touched listed: `src/lib/status/alerts.ts`, `src/lib/i18n/dictionaries/en.ts` and `th.ts` (`admin.status.alertMail`), `src/lib/releases.ts`, `docs/decisions/2026-11-30-plain-alert-mail-and-thai.md`, `docs/backlog.md` (tick). No route, no `worker/` file, no migration
- [ ] Cards affected identified — n/a: no card is involved; this changes the words of a mail and grants or denies nothing. The mail's recipients (a shelter's admins, the product administrators) are chosen exactly as before (`#stspl`)
- [x] Anything explicitly **out of scope** written down: the other mails named in `#mlpln` (clinic calendar notice, dead-Drive-token mail, trial notice, release mail, supplier mail, Shelter Friends mail) are not touched; the five product-administrator checks with no `ADVICE` get no new technical first step

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (brought in `worker-subrequest-budget`; no conflict)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — every `<N>` is `0`:

```
=== gates: typecheck exited 0 after 93s
=== gates: lint exited 0 after 211s
=== gates: test exited 0 after 62s
=== gates: build exited 0 after 192s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration; `status_alert_checks` and `status_alert_runs` are read and written exactly as before
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: on the dev database with `STATUS_ALERT_SIMULATE_FAIL` set to all twelve checks, two `POST /api/status/alerts` runs; the second mailed (to the dev server log) one product-administrator mail with the eleven platform checks and one shelter mail with `drive`, both in the new layout, English then Thai
- [x] Data persists: `status_alert_runs` recorded both runs, with `failed` naming all twelve on the second; the next run that was not red (12:45 UTC) recorded all twelve as `recovered` and cleared `alerted_at`
- [ ] Create / edit / delete all exercised — n/a: a mail has none
- [x] Empty state renders sensibly: a mail with only recovered lines, and a recovered line with no last error, rendered by calling the real exported `buildMail` (no detail line is printed when there is no error)
- [ ] Invalid input is rejected with a readable message — n/a: no input; a missing reason still prints "No reason given."
- [x] Boundary cases checked: a check missing from `MAIL_ACTION` fails `tsc` (TS2741, *Property 'credentials' is missing*); a check missing from `en.ts` fails `tsc` in `alerts.ts` and `th.ts`. Each was tried and reverted. The shelter half of `driveMirror` (title suffix in both languages) rendered by the real `buildMail`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| no login: a mail goes to an address | the mail | n/a: no page | n/a: no page |

- [ ] Every login above tested — n/a: no page, route or action is added or changed; the route's bearer check is untouched
- [ ] A login that should not have access is blocked server-side — n/a: no new access; `POST /api/status/alerts` still refuses without the service-role bearer

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: the manual does not describe the alert mail's wording
- [x] Translatable strings go through the translation path: they are in `en.ts`/`th.ts`, so `scripts/list-thai-added.mjs` lists them for the weekly Thai read
- [ ] Thai read by a Thai speaker — pending: Thai unreviewed. Claude drafted it; the weekly Thai read (`docs/thai-read-routine.md`) picks it up as `new`
- [ ] Mobile viewport (375px) — n/a: no page; the HTML mail is a plain list with no width set
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work: the route `POST /api/status/alerts` answered 200 three times on this branch, and recorded every run
- [x] Shared file touched (`en.ts`, `th.ts`) checked at runtime, not by reading: the existing tile titles (`admin.status.tiles.*.title`) and Settings labels appear in the rendered mail as before; the `build` gate prerenders every page that reads the dictionaries
- [x] Nothing merged from `main` during `sync` was broken by this branch: all four gates ran after the sync
- [x] **The product administrator's advice is unchanged.** No diff hunk falls inside `ADVICE`; all six of its entries appear verbatim as "What to do" in a render of the twelve-check platform mail (checked string for string by script)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added: `docs/decisions/2026-11-30-plain-alert-mail-and-thai.md`
- [ ] `README.md` still accurate — n/a: the README does not describe the alert mail's wording
- [x] **Release notes.** A line was added to `unreleased` as `{ text, admin: true }`: the mail reaches a shelter's admins and the product administrators, both of whom are Admin
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned**: the type refusal was proved by deleting an entry and running `tsc`; the verbatim `ADVICE` by a string comparison against a real render; the 15-minute figure is `ALERT_INTERVAL_MINUTES` passed into the words

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager (the test Worker's cron is the one that really mails; `Send a test alert` on System status does not use this layout)
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing derives a date
- [ ] **For a boundary or banding change** — n/a: no threshold changed; `FAIL_RUNS_BEFORE_MAIL` and `ALERT_INTERVAL_MINUTES` are read, not changed
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — n/a: the gate lines above are pasted from the run; no table of results is kept here
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: no new secret or variable

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager (code only; reverting the commit restores the old wording, no data involved)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The Thai section ended with a bare label ("Technical detail (English, above)") rather than a sentence | fixed in `e1bbc03ef` |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That someone who does not work in software can say what to do from the mail (the item's last clause, Lutan's reading) | the mails quoted in the PR body |
| 2 | That the Thai reads correctly | the weekly Thai read, `admin.status.alertMail` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan's reading of the mail and the Thai read

Manual verification by: pending: Lutan to read the mail; Thai unreviewed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: linked from the PR body
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: next release
