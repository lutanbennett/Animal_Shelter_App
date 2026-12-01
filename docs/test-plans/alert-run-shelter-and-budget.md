# Feature test plan

## Header

| | |
|---|---|
| Feature | Status alerts name their shelter on the cron; alert-run subrequest budget measured |
| Backlog item | `docs/backlog.md` → `#g5z6q` (remainder), `#gbfki` |
| Branch / worktree | `claude/alert-run-shelter-and-budget` @ `C:\Development\Animal_Shelter_alert-run-shelter-and-budget` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | d807df546 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — n/a: no card changes; only the names on alert mails sent to shelter admins, chosen by the roles.is_admin flag as before
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

Scope: `src/lib/status/alerts.ts` (`send()` names argument, dev log From line), `src/lib/clinics/calendar-poll.ts`,
`src/lib/google/shelter-drive-tokens.ts` (names embedded in the credentials read), the source-guard test, and the
decision file. Out of scope: `scripts/check-status-alerts.mjs` was deliberately not given `--env` (it is a DDL harness;
see the decision file). The token-update batching and the probe slicing are priced but not built.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.** Run it yourself and paste its closing lines **exactly as your run printed them**, in a fenced block under this line: the `=== gates: <name> exited <N> after <S>s` line for each gate as well as the final `gates:` line. **Never type the final line from this description or copy it from another plan.** The shape here is deliberately not a line you could paste: the per-gate `after <S>s` timings are the part only a real run has. `check-test-plan.mjs` cannot tell a pasted run from a typed one, so this wording is the only guard (`docs/decisions/2026-11-02-gates-line-four-gates.md`). They are the evidence, and running the script again regenerates them

```
=== gates: typecheck exited 0 after 115s
=== gates: lint exited 0 after 396s
=== gates: test exited 0 after 58s
=== gates: build exited 0 after 182s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — reload the page and the change is still there — n/a: no page; a mail's names, proved by the driven cron run in the decision file
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no create, edit or delete
- [x] Empty state renders sensibly (no rows yet)
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

Happy path: cron route `POST /api/status/alerts` on a dev server whose request shelter is Lanna picked up a test
request from Test Shelter 2's admin and logged `From: Test Shelter 2 status (via CooperJaidee)`. Empty and boundary
cases: no names passed falls back to the request's names (the platform mail), and a shelter row with no `short_name`
falls back per field (`namesFromRow`, unit test). The embedded `shelters(...)` select was read on dev and returns an object.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a: no page or action changed | n/a | n/a |
| signed out | `/api/status/alerts` | 401 without the service-role bearer, unchanged | not changed by this PR |

- [ ] Every login above tested — n/a: no page, action or permission changed; the route's bearer check is untouched
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no access changed

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no user-visible behaviour on today's one live shelter
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no new strings
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no UI
- [ ] Browser console clean — no errors or React warnings — n/a: no UI
- [x] Network clean — no unexpected 4xx/5xx on the feature's pages

The driven cron call answered 200.

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: no shared UI file touched; `send()`'s other callers are covered by the source-guard test and the gates
- [x] Nothing merged from `main` during `sync` was broken by this branch

Checked: the same cron route's whole run (alert run, test requests, Drive tokens) answered 200 on dev.

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — n/a: neither item is ticked; `#g5z6q`'s done-when names a cancelled-visit notice, which was not driven, and `#gbfki`'s after-count is reasoned, not read off a Worker tick; both left to the planner
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nobody would notice; only one shelter is live, so the alert mail's From name was already right for it
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

The one reasoned figure (2 per shelter after the change) is labelled as reasoned in the decision file.

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager; the test Worker's heartbeat should then show status-alerts one lower per Drive-connected shelter
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: nothing derives a date
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** — n/a: no boundary or band
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or variable

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. — n/a: no migration
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: no migration

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. — deferred: release manager; code only, so a redeploy of the previous build reverts it fully

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Cron alert mails took the fallback shelter's From name | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it

Manual verification by: n/a: no screen changed; the mail's names were proved by the driven cron run

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: done when the PR is opened
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: at the next release
