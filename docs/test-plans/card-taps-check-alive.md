# Feature test plan


---

## Header

| | |
|---|---|
| Feature | card-taps-check-alive: give check-card-taps.mjs its shelter |
| Backlog item | `docs/backlog.md` → #ctaps |
| Branch / worktree | `claude/card-taps-check-alive` @ `C:DevelopmentAnimal_Shelter_card-taps-check-alive` |
| Dev server | n/a — no dev server needed; script run against the dev database |
| PR | pending: opened with this commit |
| Tested by / date | Claude / 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | e6d280b6a0365d41f472b56d495fc2c655a09e71 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

## 2. Automated gates

Run in the feature worktree, after `node scripts/worktree.mjs sync`, with
`node scripts/gates.mjs`. It exists because of the traps below: it runs all four
gates (typecheck, lint, test, build) even when one fails, prints each one's own exit code, and refuses to start
on a half-installed `node_modules`.

**Tick these on the exit code, not on output that looks plausible.** Two ways a
gate reads green without having run: `npm run build | tail` reports the exit
status of `tail`, not of the build; and in a worktree where `npm ci` has not
finished linking `node_modules/.bin`, every script fails with "'next' is not
recognized" — which scrolls past as noise. Check each command's own status, and
wait for `worktree.mjs new` to exit before trusting the tree. A gate ticked
because nothing looked wrong is worse than one left unticked, because it is
indistinguishable from one that passed.

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape the gates summary line — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.** Run it yourself and paste its closing lines **exactly as your run printed them**, in a fenced block under this line: the the per-gate `exited` line line for each gate as well as the final `gates:` line. **Never type the final line from this description or copy it from another plan.** The shape here is deliberately not a line you could paste: the per-gate `after <S>s` timings are the part only a real run has. `check-test-plan.mjs` cannot tell a pasted run from a typed one, so this wording is the only guard (`docs/decisions/2026-11-02-gates-line-four-gates.md`). They are the evidence, and running the script again regenerates them

```
=== gates: typecheck exited 0 after 14s
=== gates: lint exited 0 after 251s
=== gates: test exited 0 after 68s
=== gates: build exited 0 after 76s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — the `do $$ … $$` block CLAUDE.md describes under "Database migrations", whose `raise exception` assertions surface as errors. Say what was asserted, not merely that it ran: typically that checks reject invalid values, that `null` means "not set" rather than zero, that values round-trip at full precision, and that nothing was silently back-filled. This is usually the most valuable single thing done to a migration, and it signs under **Automated checks** — it is scripted and repeatable, not a person looking at a screen — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: dev-only script change; no UI, schema, route or page touched

## 4. Functional checks

- [ ] Happy path works end to end — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Data persists — reload the page and the change is still there — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Empty state renders sensibly (no rows yet) — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: dev-only script change; no UI, schema, route or page touched

### Role access matrix

Sign in as each login that matters and record what they see. Unauthorised access
must be refused by the server, not merely hidden in the UI — hit the URL
directly rather than checking whether the nav entry is hidden. That distinction
is what found the cashflow money bug: the page redirected correctly, and the RPC
behind it did not.

Analyse by CARD, not by role (`CLAUDE.md`, *All analysis is by CARD, never by role*): roles are
a transient grouping of cards and get rebuilt, so a row naming one stops being true. Test a
login holding exactly the card under test (`node scripts/dev-signin.mjs --cards <card> --port <yours>`,
card keys, not activity names), plus admin (outside the card system) and signed out. Where a page
needs two cards together, put both on one row. Do not name `staff` (retired, `0173`) or `resident`
(not a role: a resident is an animal). Read card keys from `/admin/who-does-what`.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | n/a | no page or permission touched | n/a |

- [ ] Every login above tested — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: dev-only script change; no UI, schema, route or page touched

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Browser console clean — no errors or React warnings — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: dev-only script change; no UI, schema, route or page touched

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, not by reading the file**. Reading proves only that you did not edit it; loading proves the value it still supplies at runtime is the one the other page expects. The weaker reading is the tempting one — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: dev-only script change; no UI, schema, route or page touched

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [ ] `README.md` still accurate — n/a: dev-only script change; no UI, schema, route or page touched
- [ ] **Release notes.** — n/a: a dev-only check script; no shelter user or Admin sees anything change
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell

## 8. Pre-production gate

Owned jointly with the release manager. **The three hosts, as they stand since
2026-11-08:**

| Host | What it is | Database |
|---|---|---|
| `lannacareforanimals.org` | **production** | `dbkodyyxxhtygxcxmfcu` |
| `test.lannacare.org` | **test** | the **dev** project, `qxkmhwybjggxvsfxsxbd` |
| `uat.lannacare.org` | **UAT**, the customer's acceptance-test site | its own project, `fsjagxmxjosauwmxwype`, on a second Supabase account |

**`lannacare.org` is now a 301 to production and is a check of nothing.** It was
production until 2026-11-05 and UAT from then until 2026-11-08, so a plan written
from this template before today may name it as either, and both readings were
correct when written. **UAT is deployed on every release since 2026-11-08**
(`docs/release-procedure.md`, step 6), last of the three.

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager (dev-only script, no deploy)
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target projec — deferred: release manager (dev-only script, no deploy)

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager (dev-only script, no deploy)
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Work — deferred: release manager (dev-only script, no deploy)
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Work — deferred: release manager (dev-only script, no deploy)
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band  — deferred: release manager (dev-only script, no deploy)
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand — deferred: release manager (dev-only script, no deploy)
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache pu — deferred: release manager (dev-only script, no deploy)

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches pr — deferred: release manager (dev-only script, no deploy)
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deplo — deferred: release manager (dev-only script, no deploy)
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager (dev-only script, no deploy)

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the pr — deferred: release manager (dev-only script, no deploy)
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — i — deferred: release manager (dev-only script, no deploy)
- [ ] For a **destructive or rewriting** migration only: a production backup exists an — deferred: release manager (dev-only script, no deploy)
- [ ] Apply plan stated: which file, which project, and whether it runs before or afte — deferred: release manager (dev-only script, no deploy)

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is se — deferred: release manager (dev-only script, no deploy)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| — | — | none: all 12 assertions pass | n/a |

## Left for manual verification

Anything above that Claude could not honestly verify, listed here so it is a
short, concrete handover rather than a vague "please check it". Empty is a valid
answer when the change has no surface a person needs to look at.

**Do not repeat a section 8 deploy-time check here.** Applying a migration,
reading the deploy output, smoke-testing the deployed build and running
`--drift production` all have their own state in section 8 — `deferred: <owner>` —
which passes the checker and names who picks it up. Listing them again in this
table gives them a second home that nothing ever closes: the check gets done at
deploy time, section 8 is satisfied, and this row stays open for good. Five
release-cut plans accumulated permanently-open rows exactly that way before it
was noticed (2026-09-27).

The test for whether something belongs here: **would a person have to go and look
at it, separately from deploying?** A doctor's view of a page, a real phone, whether
wording reads well — yes. Anything the deploy itself performs — no, that is
section 8's.

| # | What to check | Where |
|---|---|---|
| — | nothing | n/a |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it

Manual verification by: n/a: nothing for a person to look at; the check's own output is the evidence

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: not yet at this commit, a dev-only script with no deploy
- [ ] Handed to the production release manager — n/a: not yet at this commit, a dev-only script with no deploy

Result: pass

Release manager acknowledgement: pending: not yet read by the release manager
