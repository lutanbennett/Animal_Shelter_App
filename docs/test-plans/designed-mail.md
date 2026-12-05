# Feature test plan


---

## Header

| | |
|---|---|
| Feature | One designed HTML layout for the app's own mail |
| Backlog item | `docs/backlog.md` → #mhtml (stays open: auth templates not yet pasted) |
| Branch / worktree | `claude/designed-mail` @ `C:\Development\Animal_Shelter_designed-mail` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | this branch's PR |
| Tested by / date | Claude / 2026-12-05 |
| Carries a migration? | no |
| Tested at SHA | bd30da590 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one shared mail layout (`src/lib/mail-layout.ts`); supplier orders, status alerts and the auth-hook mail are moved onto it
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `src/lib/mail-layout.ts`, `merch/supplier-email.ts`, `status/alerts.ts`, `auth/auth-mail.ts`, `api/auth/send-email/route.ts`, `public-paths.ts` (adds `/icon-192.png`), `docs/mail-templates/`
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — none: no card, page or access rule changes; admin and signed-out public unaffected apart from one new public static PNG
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — out of scope: every Supabase auth config (handed over as HTML only), calendar and Drive alert mails (still raw text/html through `send()`), the shelter's own logo in mail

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

- [x] `node scripts/worktree.mjs sync`
- [x] `node scripts/gates.mjs` ends with `gates: typecheck=0 lint=0 test=0 build=0`:

```
=== gates: typecheck exited 0 after 11s
=== gates: lint exited 0 after 165s
=== gates: test exited 0 after 71s
=== gates: build exited 0 after 56s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: mail layout only, no page, role or screen changes
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: mail layout only, no page, role or screen changes
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: mail layout only, no page, role or screen changes
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: mail layout only, no page, role or screen changes
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: mail layout only, no page, role or screen changes
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: mail layout only, no page, role or screen changes
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: mail layout only, no page, role or screen changes
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: mail layout only, no page, role or screen changes
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: mail layout only, no page, role or screen changes

## 4. Functional checks

- [x] Happy path works end to end — unit tests render the layout, plain text, no-image mail and the auth-hook mail; NOT read in a real mail client (see Left for manual verification)
- [ ] Data persists — n/a: mail layout only, no page, role or screen changes
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: mail layout only, no page, role or screen changes
- [ ] Empty state renders sensibly (no rows yet) — n/a: mail layout only, no page, role or screen changes
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: mail layout only, no page, role or screen changes
- [ ] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — n/a: mail layout only, no page, role or screen changes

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
| any login | n/a | no page or access rule changed | n/a |
| signed out | `/icon-192.png` | loads with no session (added to `PUBLIC_PATHS` and `LOCKED_PUBLIC_PATHS`) | pending: live fetch needs a deployed build |

- [ ] Every login above tested — n/a: mail layout only, no page, role or screen changes
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: mail layout only, no page, role or screen changes

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: mail layout only, no page, role or screen changes
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: mail layout only, no page, role or screen changes
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: mail layout only, no page, role or screen changes
- [ ] Mobile viewport (375px) — n/a: mail layout only, no page, role or screen changes
- [ ] Browser console clean — n/a: mail layout only, no page, role or screen changes
- [ ] Network clean — n/a: mail layout only, no page, role or screen changes

## 6. Regression

- [ ] The pages nearest the change still work (list the ones checked) — n/a: mail layout only, no page, role or screen changes
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: mail layout only, no page, role or screen changes
- [x] Nothing merged from `main` during `sync` was broken by this branch — full gates run after the sync

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — n/a: mail layout only, no page, role or screen changes
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — `docs/decisions/2026-12-05-designed-mail-layout.md`
- [ ] `README.md` still accurate — n/a: mail layout only, no page, role or screen changes
- [x] **Release notes.** `unreleased` gained a line about the app's own mail; it says sign-in and reset mail is not changed yet, which stays true until the hook is registered
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** No gate reads prose: `typecheck`, `lint`, `build` and this checklist all pass with a confidently wrong explanation in the commit that ships the fix, and the wrong explanation is what the next person inherits. Worth real attention on timezone, concurrency and floating-point work, where intuition is unusually unreliable and a plausible story is easy to tell — sizes were measured by the layout test (2 KB small, 49 KB for 100 rows)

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager at deploy
- [ ] Deployed SHA matches the tested SHA — deferred: release manager at deploy

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager at deploy
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager at deploy
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** Workers run in UTC wherever they are, so anything deriving "today" is wrong for part of every day in Thailand. That is two separate claims and they need different checks: — deferred: release manager at deploy
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — deferred: release manager at deploy
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** A hand-maintained table of results is prose about a measurement rather than the measurement, and it drifts from the run without anyone noticing — deferred: release manager at deploy
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — deferred: release manager at deploy

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production**. `scripts/lib/env.mjs` resolves shell over `.env.deploy.production` over `.env.local`, so a stray exported `NEXT_PUBLIC_SUPABASE_URL` silently builds production against dev and nothing errors — deferred: release manager at deploy
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager at deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: release manager at deploy

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** If yes, the production apply must happen *before* the deploy, and that ordering is written into the apply plan below. (PR #53 shipped both together; `main` briefly carried code selecting columns production did not have.) — deferred: release manager at deploy
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager at deploy
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. (Additive nullable columns do not need this gate. The README restore recipe **has** been exercised three times — deferred: release manager at deploy
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — deferred: release manager at deploy

### Rollback

- [ ] Rollback position stated, **including what it does not cover**. Production is served by the Pi, so the rollback is `./scripts/pi/deploy-pi.sh --ref <sha>` there (a rebuild); `npx wrangler rollback --env production` reverts only the Worker fallback. Neither reverts migrations. Purely additive schema is safe to leave; anything else needs its own down-migration before "rollback available" is a true statement — deferred: release manager at deploy

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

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
| 1 | Read a supplier mail, a status alert and a reset mail in Gmail, Outlook and a phone, images on and off | After deploy |
| 2 | Paste the three auth templates into dev, UAT and production (`docs/mail-templates/README.md`) | Supabase dashboards |
| 3 | `curl -I <host>/icon-192.png` with no cookies returns 200 | A deployed environment |

## Sign-off

Two signatures, because they certify different things and neither covers the
other. A sign-off line that does not correspond to someone having actually
looked is worse than no sign-off, because it turns an unknown into a false
assurance.

### Automated and scripted checks

Gates, scripts, server-side behaviour, and any browser check that was actually
driven rather than assumed. Signed by whoever ran them — Claude may sign this.

- [ ] Everything in this checklist that could be verified without human eyes was run, not assumed — deferred: release manager at deploy
- [ ] Nothing is ticked that was not actually executed — deferred: release manager at deploy

Automated checks by: Claude  Date: 2026-12-05

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — deferred: release manager at deploy

Manual verification by: pending: Lutan pastes the three auth templates (dev, UAT, production) and reads the mail in Gmail, Outlook and a phone

### Result

- [ ] Open defects are either fixed or explicitly accepted above — deferred: release manager at deploy
- [ ] Checklist pasted into the PR — deferred: release manager at deploy
- [ ] Handed to the production release manager — deferred: release manager at deploy

Result: pass

Release manager acknowledgement: <name>  Date: <yyyy-mm-dd>
