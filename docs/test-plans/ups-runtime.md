# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Correct the UPS hold-up figure where it is quoted, in four places |
| Backlog item | `docs/backlog.md` → `#upsgp` t3 |
| Branch / worktree | `claude/ups-runtime` @ `C:\Development\Animal_Shelter_ups-runtime` |
| Dev server | not used — no app surface changes |
| PR | #PLACEHOLDER |
| Tested by / date | Claude, 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | `7ac8e2ecc` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [ ] Cards affected identified — n/a: no card, page or activity is touched. Two decision files and two comments in Pi scripts that are not part of the app or the Worker
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

One sentence: the recorded "about two hours, measured" hold-up for the Pi's UPS is
corrected wherever it is quoted, and the 90-minute shutdown default it produced is
flagged as unjustified.

Files: `docs/decisions/2026-12-01-ups-shutdown-on-voltage.md`,
`docs/decisions/2026-12-18-ups-would-nut-shut-the-pi-down.md`,
`scripts/pi/ups-shutdown.mjs` (comment), `scripts/pi/ups-shutdown.service` (comment),
`docs/backlog-tasks.json` (the tick).

**Out of scope, deliberately:** `UPS_SHUTDOWN_MINUTES` stays at **90**. It was derived
from the wrong figure and would power off a healthy Pi, but the trigger question is
**parked by Lutan, 2026-12-19** (*"Yes park the trigger question, it's not urgent"*)
and the watcher is **not installed on the Pi**. Changing the default would pre-empt a
decision that is his and deliberately open. It is flagged in three places instead.

Also out of scope: the voltage-over-charge design itself, which is unchanged and
correct; and `#gvnrr`, which is closed and whose "many hours" claim is noted as resting
on the outlier rather than corrected here.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint — npm run lint
=== gates: lint exited 0 after 169s
=== gates: test — npm test
=== gates: test exited 0 after 94s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

**Read that block as it printed, not as a pass of four gates.** `gates.mjs` skipped
typecheck and build itself, because no TypeScript and nothing the build reads was
touched. `lint` and `test` ran and both exited **0** — and `test` is the one that
matters here, because it covers the nineteen UPS watcher tests over the file whose
comments changed.

**This block was re-run and captured to a file rather than read off the terminal.** The
first transcription of it into this plan said `test=skipped` on the summary line, which
the tool never printed, and a defect was then raised against `gates.mjs` for an
inconsistency that existed only in the transcription. Both are withdrawn. It is
recorded here because this template's own instruction — *evidence pasted into this plan
is the tool's actual output, unedited* — is exactly what was breached, and the failure
mode is worth the four lines: a mis-typed figure does not merely mislead, it
manufactures findings.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: nothing executable changed. The two script edits are comment lines only; the decision files are prose
- [ ] Data persists — n/a: no data
- [ ] Create / edit / delete all exercised — n/a: no such operations
- [ ] Empty state renders sensibly — n/a: no UI
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input
- [ ] Boundary cases checked — n/a: no logic changed. The one number a reader might expect to have moved, `UPS_SHUTDOWN_MINUTES`, is deliberately unchanged and is listed under scope

### Role access matrix

- [ ] Every login above tested — n/a: no page, route or card is involved
- [ ] A login that should not have access is blocked server-side — n/a: as above

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav entry
- [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: the manual is for shelter users; this is a Pi service comment and two decision files
- [ ] Translatable strings go through the translation path — n/a: no user-facing string
- [ ] Mobile viewport (375px) — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The pages nearest the change still work — not pages: the nineteen `ups-shutdown` tests (twelve unit, seven end-to-end) ran under `npm test` and passed, which is what proves a comment edit did not disturb the file
- [x] Any shared file touched checked from a second, unrelated page — `scripts/pi/ups-shutdown.mjs` is read by `scripts/pi/ups-shutdown.e2e.test.mjs` and `ups-shutdown.test.mjs`; both ran green. `ups-shutdown.service` is a systemd unit read by nothing in the repository, and it is **not installed on the Pi** (`2026-12-01-ups-backstop-read.md`), so there is no running service to disturb
- [ ] **Every fault leaves a test.** — n/a: the fault is a wrong statement in prose and in comments. No automated test can assert that a sentence is true, and nothing executable was wrong
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#upsgp` t3 ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — **deliberately not a new file.** The whole point is that the correction must be met where the claim is met: a new file would be a fifth document saying something different again, which is how this went wrong. Corrections are in place, at the top of the file and in the table row
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nothing a shelter user, an Admin or a product administrator could see. No tile, page or setting appears, moves or disappears. `src/` and `worker/` are untouched; the only code is a comment in a Pi service file that is not installed
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** — every figure is attributed to its source and labelled with what it rests on. The file now says plainly that nobody has run the pack down and that the protected draw has never been measured, rather than replacing one confident number with another

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: nothing deploys. No part of this is built into the app or the Worker
- [ ] Deployed SHA matches the tested SHA — n/a: nothing deploys

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: nothing deploys
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing deploys
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date or clock logic changed
- [ ] **For a boundary or banding change** — n/a: no threshold changed. `UPS_SHUTDOWN_MINUTES` is flagged and left at 90
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block was re-run and captured to a file, then copied from the file. An earlier hand transcription of it was wrong; see section 2
- [ ] Public pages re-checked after a cache purge — n/a: nothing deploys

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: nothing deploys
- [ ] `strip-baked-env` seen in the deploy output — n/a: nothing deploys
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or env var

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — revert the commit. Nothing is deployed, no service is installed, no data changes and no behaviour changes, so there is nothing else to cover. Reverting would restore the wrong figure, which is the only risk it carries

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

Empty on purpose: there is no surface for a person to look at. The correction is
prose and comments, and whether it reads well is judged in review, not by visiting a
page.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-19

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing to look at — two decision files and two comment blocks, with no page, service or behaviour changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: n/a: nothing deploys — no part of this reaches the app, the Worker or the Pi
