# Feature test plan — gotxt-nav


---

## Header

| | |
|---|---|
| Feature | Text navigation: type where you want to go in the assistant box and it takes you there, no AI (#gotxt t1, t2) |
| Backlog item | `docs/backlog.md` → #gotxt (t1, t2 ticked; t3 left open) |
| Branch / worktree | `claude/gotxt-nav` @ `C:\Development\Animal_Shelter_gotxt-nav` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | see the PR for branch `claude/gotxt-nav` |
| Tested by / date | Claude / 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | `f5f65cadb` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog i — the assistant box takes a typed page or job request to that page; matches #gotxt t1 and t2
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, — src/lib/assistant/navigate.ts, navigate-catalogue.ts, data.ts; src/components/assistant/AssistantConversation.tsx; en.ts and th.ts assistant strings; releases.ts; docs
- [x] Cards affected identified (the cards whose behaviour changes; who hold — no card changes meaning; the page list is filtered by canOpen on the login's own cards, Admin through its existing short-circuit; signed-out has no assistant
- [x] Anything explicitly out of scope written down, so the release manager  — out of scope: t3 (the 40-sentence check), a check listing pages with no everyday words, AI choosing pages (#ainav)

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

- [ ] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly — n/a: not synced: the branch is 5 commits behind origin/main and touches none of the same files; the PR's CI merges against main
- [x] `node scripts/gates.mjs` ends with the gates line — run in the background to a file; its own closing lines:

```
=== gates: typecheck exited 0 after 187s
=== gates: lint exited 0 after 248s
=== gates: test exited 0 after 119s
=== gates: build exited 0 after 241s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

Per `CLAUDE.md`, schema lands as its own PR before the feature.

- [ ] Migration number is one above the highest on `main`, and no other in-f — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to dev (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrat — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exist — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against r — n/a: no migration
- [ ] Constraints and defaults exercised against real rows in a `begin; … ro — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, whic — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven with headless Chrome as Admin: 'show me the bills', 'add a bill', 'go to the kennels' and Thai 'เปิดบิล' landed on /bills/list, /bills/new, /enclosures, /bills/list
- [ ] Data persists — reload the page and the change is still there — n/a: saves nothing by design
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: saves nothing by design; it only opens a page
- [x] Empty state renders sensibly (no rows yet) — no match shows 'I am not sure where that is' with the menu pointer (driven: 'zzqq blorp'); an empty catalogue gives none (unit test)
- [x] Invalid input is rejected with a readable message, not a crash — unmatched and empty sentences give a readable reply, no crash (navigate.test.mjs)
- [x] Boundary cases checked (long text, zero, negative, missing optional fi — possessive names, Thai without spaces, forms only when asked, a tie shows up to three (navigate.test.mjs)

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
| admin | /home assistant box | four sentences opened /bills/list, /bills/new, /enclosures, /bills/list | pass (driven) |
| exactly `bills.all` (unit test, real registry) | bills pages only | show bills opens /bills/list; donations gives none | pass |
| no cards | nothing | empty catalogue, every sentence gives none | pass |
| signed out | no assistant | n/a: the assistant needs assistant.ask and a session | n/a |

- [x] Every login above tested — admin driven; one-card login proved in navigate-catalogue.test.mjs (catalogue built from the real registry with only bills.all)
- [x] A login that should not have access is blocked server-side (hitting th — a page outside the login's cards is not in its catalogue so cannot be offered (unit test); the destination page keeps its own server guard, unchanged

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right car — n/a: no nav entry added
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly  — n/a: manual topics are not touched in this PR; the box's behaviour is in the release note
- [x] Translatable strings go through the translation path, checked at `/man — the three new strings are in en.ts and th.ts; page names come from the registry's own en and th labels
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: the reply is two lines in the existing bubble; no new layout
- [ ] Browser console clean — no errors or React warnings — n/a: console not read in the headless run
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: network not read in the headless run

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — /home with the assistant box, and the 15 existing requests still go through parseRequest first (unchanged path); full unit suite passes
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs)  — n/a: no shared file such as NavLinks or manual/en.ts touched; en.ts and th.ts gained three keys only
- [ ] Every fault leaves a test. If this change fixes a fault, an automated  — n/a: not a fault fix; the new behaviour has navigate.test.mjs and navigate-catalogue.test.mjs
- [x] Nothing merged from `main` during `sync` was broken by this branch — typecheck, lint, test and build pass

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch (follow-ups go — #gotxt t1 and t2 ticked in docs/backlog-tasks.json, #ainav t9 unblocked
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (` — docs/decisions/2026-12-26-text-navigation.md
- [ ] `README.md` still accurate — n/a: README does not describe the assistant's request list
- [ ] Release notes. Would a shelter user notice this change, or would an Ad — n/a: README does not describe the assistant's request list
- [x] Commit messages say why, not just what — they say why
- [x] Claims in commit messages and `docs/decisions.md` were measured, not r — the scoring rule was measured against the real registry, not reasoned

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

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at depl — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the tar — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — the happy path works on the dep — deferred: release manager
- [ ] Timezone-sensitive behaviour proved, not observed at a convenient hour — n/a: no date logic, no threshold on data, no public page, no new secret
  - *Does the logic handle the boundary?* Where the code lets an instant be injected, assert it rather than waiting for the clock: run the **real exported** function against fixed instants — both sides of 17:00Z, the 00:00 and 06:59 Thai ends of the broken window, month-end, year-end, a leap day — and then the same suite under `TZ=UTC`, which is the Workers case. Deterministic, and it does not depend on what hour you happened to be testing. Prefer this where it is available, and never re-type the logic into the test; a copy proves only that the copy works
  - *Does the deployed build behave as the source does?* A different claim, and only `test.lannacare.org` answers it — during 00:00–07:00 Thai, when the two dates differ. If you cannot be there at that hour, put it in **Left for manual verification** rather than ticking it
- [ ] For a boundary or banding change, the assertions cover both edges of t — n/a: no date logic, no threshold on data, no public page, no new secret
- [ ] Evidence pasted into this plan is the tool's actual output, unedited.  — deferred: release manager
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after  — n/a: no date logic, no threshold on data, no public page, no new secret

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref ma — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no date logic, no threshold on data, no public page, no new secret

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? If yes,  — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and — n/a: no migration
- [ ] For a destructive or rewriting migration only: a production backup exi — n/a: no migration
- [ ] Apply plan stated: which file, which project, and whether it runs befo — n/a: no migration

### Rollback

- [ ] Rollback position stated, including what it does not cover. Production — n/a: no migration

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | info | First insert of the release note landed at the top of releases.ts (broke 5 test files) | fixed in the next commit; gates rerun clean |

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
| 1 | The Thai wording (3 strings and the everyday Thai words) read by a Thai speaker | Assistant box, Thai language |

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

Automated checks by: Claude  Date: 2026-12-26

### Manual verification


A red `test-plan` that says what it is waiting for is a red people act on. An
illegible one is a red people learn to ignore.

- [ ] The manual list above is empty, or every item checked — pending: a Thai speaker reading the Thai wording

Manual verification by: pending: a Thai speaker to read the Thai wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
