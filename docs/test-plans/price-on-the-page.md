# Feature test plan
## Header

| | |
|---|---|
| Feature | Product pages state the price: ฿200 a month, ฿2,400 a year, waiver (copy only) |
| Backlog item | `docs/backlog.md` → `#pcost` (stays open) |
| Branch / worktree | `claude/price-on-the-page` @ `C:DevelopmentAnimal_Shelter_price-on-the-page` |
| Dev server | `http://localhost:3006` |
| PR | pending: opened after this commit |
| Tested by / date | Claude / 2026-12-05 |
| Carries a migration? | no |
| Tested at SHA | `353be8b1f` |

## 1. Scope and risk

- [x] Change is described in one sentence: the About cost section and the FAQ now state ฿200 a month, ฿2,400 a year, the waiver and that a transfer is arranged after an enquiry
- [x] Files/areas touched: `src/lib/i18n/dictionaries/en.ts`, `th.ts`, `src/lib/releases.ts`, `docs/decisions/2026-12-05-price-on-the-page.md`
- [x] Cards affected: none; public pages, no permission changed
- [x] Out of scope: any payment mechanism, account details, console rows, tax and receipts (`#pcost` stays open)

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

- [x] `node scripts/worktree.mjs sync` — branch cut from current `origin/main` today; nothing to merge in
- [x] `node scripts/gates.mjs`: typecheck=0 lint=0 build=0; test=1 on `scripts/pi/ups-shutdown.e2e.test.mjs` (a real-socket timing test unrelated to this change, failed under build load) and that file re-run alone passed 7 of 7; 1207 of 1208 passed in the gates run
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: copy-only change, nothing for this line to test
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: copy-only change, nothing for this line to test
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: copy-only change, nothing for this line to test
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: copy-only change, nothing for this line to test
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: copy-only change, nothing for this line to test
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: copy-only change, nothing for this line to test
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — the `do $$ … $$` block CLAUDE.md describes under "Database migrations", whose `raise exception` assertions surface as errors. Say what was asserted, not merely that it ran: typically that checks reject invalid values, that `null` means "not set" rather than zero, that values round-trip at full precision, and that nothing was silently back-filled. This is usually the most valuable single thing done to a migration, and it signs under **Automated checks** — it is scripted and repeatable, not a person looking at a screen — n/a: copy-only change, nothing for this line to test
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: copy-only change, nothing for this line to test
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: copy-only change, nothing for this line to test

## 4. Functional checks

- [x] Happy path: `/platform/about` on dev read back the cost section with the new sentences and the ฿200 / ฿2,400 line
- [ ] Data persists — n/a: static dictionary copy, nothing is saved
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: copy-only change, nothing for this line to test
- [ ] Empty state renders sensibly (no rows yet) — n/a: copy-only change, nothing for this line to test
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: copy-only change, nothing for this line to test
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: copy-only change, nothing for this line to test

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
| admin | `/platform/about`, `/platform/faq` | same public copy | n/a: public pages, no permission involved |
| signed out | `/platform/about` | cost section with the price | read on dev |

- [ ] Every login above tested — n/a: copy-only change, nothing for this line to test
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: copy-only change, nothing for this line to test

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: copy-only change, nothing for this line to test
- [x] Translatable strings: Thai written in `th.ts` beside each English string; typecheck holds the shapes
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: copy-only change, nothing for this line to test
- [ ] Browser console clean — n/a: not read; copy-only change
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: copy-only change, nothing for this line to test

## 6. Regression

- [x] The pages nearest the change still work: `/platform/about` loaded; the FAQ shares the dictionary block and the build prerendered it
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — **by loading that page, not by reading the file**. Reading proves only that you did not edit it; loading proves the value it still supplies at runtime is the one the other page expects. The weaker reading is the tempting one — n/a: copy-only change, nothing for this line to test
- [x] Nothing merged from `main` during `sync` was broken: nothing was merged

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#pcost` stays open on purpose (what receiving money obliges); its tail is updated on the `backlog` branch
- [x] Non-obvious design choices: `docs/decisions/2026-12-05-price-on-the-page.md`
- [x] `README.md` still accurate — it does not mention price
- [x] **Release notes.** One line added to `unreleased`, written for a shelter reader
- [x] Commit messages say why, not just what
- [ ] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell — n/a: copy-only change, nothing for this line to test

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand. That is two separate claims and they need different checks: — deferred: release manager
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — deferred: release manager
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production` over `.env.local`, so a stray exported `NEXT_PUBLIC_SUPABASE_URL` silently builds production against dev and nothing errors — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. (PR #53 shipped both together; `main` briefly carried code selecting columns production did not have.) — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README restore recipe **has** been exercised three times — deferred: release manager
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` there (a rebuild); `npx wrangler rollback --env production` reverts only the Worker fallback. Neither reverts migrations. Purely additive schema is safe to leave; anything else needs its own down-migration before "rollback available" is a true statement — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | minor | `scripts/pi/ups-shutdown.e2e.test.mjs` failed once in the gates run (timing under build load); passes alone | accepted: unrelated to this change |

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
| 1 | The Thai wording reads naturally to a Thai reader, and the cost paragraph reads well | `/th/platform/about`, `/th/platform/faq` |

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

Automated checks by: Claude  Date: 2026-12-05

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty — n/a: one wording read-through is left for a person

Manual verification by: pending: the Thai wording read-through under Left for manual verification

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release PR list

Result: pass with accepted defects

Release manager acknowledgement: n/a: not yet released
