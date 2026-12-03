# Feature test plan

---

## Header

| | |
|---|---|
| Feature | `0474` — the platform front door belongs to nobody again: production's two `cooperjaidee.org` rows are emptied of their shelter |
| Backlog item | `docs/backlog.md` → `#cjlgn` |
| Branch / worktree | `claude/product-host-no-shelter` @ `C:\Development\Animal_Shelter_product-host-no-shelter` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3005` |
| PR | #2060 |
| Tested by / date | Claude Opus 5 / 2026-12-03 |
| Carries a migration? | yes — `0474_product_host_belongs_to_nobody.sql` |
| Tested at SHA | `30842d8da` — the tree the gates ran against (migration + the `origin/main` merge). Every commit after it is documentation only: this plan and the decision file. CI re-runs the same four gates on the PR head |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — *one `update` setting `shelter_id` to null on `cooperjaidee.org` and `www.cooperjaidee.org`, so the platform front door is owned by nobody rather than by a customer.* `#cjlgn` asked for exactly this, having first asked for production's mapping to be read; it was read on 2026-12-03 and both rows do point at `lanna`
- [x] Files/areas touched listed — `supabase/migrations/0474_product_host_belongs_to_nobody.sql` (new), `docs/decisions/2026-12-03-product-host-belongs-to-nobody.md` (new), this plan. **No code, no route, no `worker/`, no shared lib**
- [x] Cards affected identified — **none.** No card's behaviour changes, no card gates a front-door row, and nothing in the catalogue reads `shelter_hosts`. Admin is unaffected (it sits outside the card system). The signed-out public **is** affected on one page only: `cooperjaidee.org/login`'s heading, once the release carrying PR #2001 is live
- [x] Anything explicitly **out of scope** written down — the wording of the product `/login` page (answered by PR #2001), Lanna's stored `short_name` (`#shnm8`), `trial-1.cooperjaidee.org`'s names (`#trlbr`), and the production apply itself, which is a release step and is stated in section 8

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (`ort` strategy, 3 files, no conflicts; pushed)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — four gates, every exit code `0`. Pasted from the run's own log, which was written to a file rather than piped, so a stuck run could not have passed as an empty one:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 108s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 380s
=== gates: test — npm test
=== gates: test exited 0 after 71s
=== gates: build — npm run build
=== gates: build exited 0 after 212s

gates: typecheck=0 lint=0 test=0 build=0
```

  Lint at 380s against a usual 236s and build at 212s: four other worktrees were live while this ran, which is a slow machine rather than a slow branch
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `node scripts/check-migration-numbers.mjs --base origin/main` reports `ok — 0474_product_host_belongs_to_nobody.sql (highest 0473_cards_for_seven_ungranted_activities.sql)`. `gh pr list` showed one open PR (#2058, `claude/trial-signin-hosts`) and `gh pr diff --name-only` showed it carries no migration
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — `475 applied, 0 pending` after the apply; `0474` is the one file applied here with no file on `origin/main` yet, which is the expected state for an unmerged branch
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0474_product_host_belongs_to_nobody.sql … ok`, with the one expected consumer warning (`src/lib/shelter-names-default.ts differs from release 0.52.1`), which is correct and harmless here: a null row and an unregistered address read identically in that file, so applying before the code is live changes nothing a user sees
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0474_product_host_belongs_to_nobody.sql … ok`. It changed **0 rows there**, because dev's two front-door rows are already null; the file is recorded so the numbering stays honest
- [x] File is re-runnable — the `update` carries `and shelter_id is not null`, so a second run matches nothing. Asserted, not assumed: harness assertion 4 reports `row_count = 0` on the second pass
- [x] Existing rows still read correctly after the change (checked against real dev data) — harness assertion 3: Lanna still holds her own addresses after the update. Her two `lannacareforanimals.org` rows and dev's `test.lannacare.org` are outside the `where` clause by host name
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — five assertions against dev's real rows, with the two front-door rows first set to Lanna to recreate production's shape (dev's are already null, so applying it there proves nothing). Asserted: **(1)** both front-door rows end with `shelter_id` null; **(2)** both rows **still exist** — the assertion that separates this change from `product_admin_unmap_host`, which deletes; **(3)** Lanna keeps her own addresses; **(4)** a second run touches 0 rows; **(5)** the primary guard raises its own message rather than a check-constraint error. The rollback was then proved by reading both rows back: `shelter_id=NULL is_primary=false`, exactly as before the run. Two constraints were found doing this and are recorded in the decision file: `shelter_hosts_one_primary` and `shelter_hosts_primary_has_shelter` (`0428`) together put the guarded state two constraints away, so the guard is belt-and-braces rather than load-bearing
- [x] Down-migration written, or the reason one is not needed is stated — the file's own `TO UNDO` is a one-line `update` pointing both hosts back at `lanna`. No schema changes, so nothing structural to reverse
- [x] Production apply plan stated for the release manager — stated in section 8: `0474`, project `dbkodyyxxhtygxcxmfcu`, **after** the deploy that carries PR #2001, because the visible outcome depends on that code being live and the migration is harmless before it

## 4. Functional checks

- [x] Happy path works end to end — the happy path here is the `update` itself, driven and asserted in the harness above against real rows
- [x] Data persists — reload the page and the change is still there — read back from the database after the statement rather than from the function that wrote it (harness assertions 1–3); and read back again after the rollback to prove the harness kept nothing
- [ ] Create / edit / delete all exercised — n/a: the migration performs one `update` and no create or delete. That it does **not** delete is asserted (assertion 2)
- [ ] Empty state renders sensibly — n/a: no UI in this change. The "empty" case for the data is a front-door row with no shelter, which is the state being created and is the state `cooperjaidee-test.lannacare.org` has run in since 2026-11-27
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input; the statement takes no parameters. The one invalid *state* it could meet (a front-door row flagged primary) raises a named message, asserted as 5
- [ ] Boundary cases checked — n/a: no values, dates, lengths or numbers; the change sets a column to null for two named hosts

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | n/a | n/a: no page, route or RPC changes, so no login's access differs before and after |
| exactly `<no card under test>` | n/a | n/a | n/a: no card's behaviour changes and no card reads `shelter_hosts` |
| product administrator | `cooperjaidee.org/platform*`, `/admin/security/verify` | unchanged — the console pages were already proved to work against a null-shelter product host by `#plsso`'s test rehearsal | listed for manual verification: cannot be driven on dev, because `next dev` sends `DEV_SHELTER_ID` and never resolves the shelter from the host |
| signed out | `cooperjaidee.org/login` | heading becomes `CooperJaidee` once the release carrying PR #2001 is live; `lannacareforanimals.org/login` keeps Lanna's name | listed for manual verification: needs the deployed build |

- [ ] Every login above tested — pending: the two rows that matter need a deployed environment resolving the shelter from the host, which `next dev` does not do; both are in **Left for manual verification**
- [x] A login that should not have access is blocked server-side — unchanged by this PR, and asserted where it touches the data: `product_admin_unmap_host` and `product_admin_map_host` both still demand `is_product_admin()` and `aal2`, and this migration does not alter either function

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no nav change; the file is not touched
- [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: nothing a shelter user does changes, and the manual has no topic on the platform's own host mapping
- [ ] Translatable strings go through the translation path — n/a: no strings added. The heading that changes is the existing `login.heading` token `{shelter}`, filled from data
- [ ] Mobile viewport (375px) — n/a: no UI in this change
- [ ] Browser console clean — n/a: no UI in this change
- [ ] Network clean — n/a: no UI in this change

## 6. Regression

- [x] The pages nearest the change still work — nearest is the data, not a page, and the harness reads it back: Lanna's own addresses still resolve to Lanna, `trial-1.cooperjaidee.org` still resolves to `trial-1`, and both front-door rows still exist. On dev the migration changed 0 rows, so dev's behaviour cannot have moved at all
- [x] Any shared file touched — none. No shared lib, no `NavLinks.tsx`, no `manual/en.ts`; the diff is one migration and two documents
- [x] Nothing merged from `main` during `sync` was broken by this branch — the merge brought in `docs/backlog.md`, one decision file and one test plan, none of which this branch touches, and the gates ran after the merge

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: `#cjlgn` is not closed by this PR. Its own Proof needs production's apply and a re-read of `cooperjaidee.org/login`, so ticking here would claim a thing that has not happened. The item was re-measured and retagged `buildable` on the `backlog` branch instead
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-03-product-host-belongs-to-nobody.md`: the production reading, how `0390` caused it, why the console press is the wrong instrument, what the harness proved, and the one claim read from code rather than driven
- [x] `README.md` still accurate — unchanged by this PR; it describes the environments and does not document the front-door rows
- [ ] **Release notes.** — n/a: the production apply of `0474` is outstanding and is a release step, so nobody sees anything change on the strength of this PR. The heading on `cooperjaidee.org/login` is also a page only a product administrator reaches, and the code half already shipped in PR #2001; the note, if one is wanted, belongs to the PR or release that closes the apply
- [x] Commit messages say why, not just what — the migration's commit records the production reading, the three migrations that caused the state, and why a migration rather than the console press
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the production mapping was read live, not inferred from the rendered page; `product_admin_unmap_host`'s `delete` was read in `0414`/`0421` rather than assumed from its name; the two constraints were met by a harness that failed twice before it passed. The one claim that is a **code read and is labelled as one** is the step-up page's behaviour with no shelter, which is in **Left for manual verification** rather than ticked

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager. Note that test's own front-door row is already null, so test cannot demonstrate this change; the state it would show is the state it has had since 2026-11-27
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date, time or "today" anywhere in this change; it sets a column to null for two named hosts
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no threshold, band, rounding rule, retry window, pagination limit or permission cutoff in this change
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block in section 2 is copied from the run's own log file, and the figures quoted in section 3 (`475 applied, 0 pending`, `applying … ok`, `row_count = 0`, `shelter_id=NULL is_primary=false`) are each from a run's printed output. Nothing was typed into an evidence block before the run that produced it had finished
- [ ] Public pages re-checked after a cache purge — deferred: release manager. `cooperjaidee.org/login` is the page that changes, and anonymous GETs are edge-cached, so it needs a purge or a wait before it is read

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: this PR adds no secret and no environment variable

### Migration ordering

- [x] **Does this PR contain both a migration and code that reads it?** — **No.** The migration is alone; the code that reads it (`namesFromRow`, `src/lib/shelter-names-default.ts`) merged separately as PR #2001. So there is no in-PR ordering requirement, and the apply may safely follow the deploy
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager. It cannot be run from this worktree: `worktree.mjs new` copies `.env.local` only, so `.env.deploy.production` is absent here and the command stops with `.env.deploy.production is missing or empty`. It runs from the main checkout at release time
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — pending: this **is** a rewriting migration — it overwrites two rows' `shelter_id` — so the release manager should confirm a fresh backup. It is two rows with a one-line undo stated in the file, so the exposure is small, but it is not additive and must not be ticked as though it were
- [x] Apply plan stated — `0474_product_host_belongs_to_nobody.sql`, production project `dbkodyyxxhtygxcxmfcu`, run with `node scripts/apply-migrations.mjs --env production` from the main checkout, **after** the deploy carrying PR #2001. Before that deploy it is harmless but pointless: a null row and an unregistered address both read as Lanna under the old code. Expected output: `front-door rows emptied of their shelter: 2`

### Rollback

- [x] Rollback position stated, **including what it does not cover** — the data change is reversed by the file's own `TO UNDO`: `update public.shelter_hosts set shelter_id = (select id from public.shelters where key = 'lanna') where host in ('cooperjaidee.org', 'www.cooperjaidee.org')`. No schema changes, so a Worker rollback (`./scripts/pi/deploy-pi.sh --ref <sha>` on the Pi, or `npx wrangler rollback --env production` for the fallback) neither needs nor affects this. **What it does not cover:** nothing else; and note that rolling the code back without reversing the data leaves the heading reading Lanna again, which is the state we started from

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | `#cjlgn` was tagged `waiting:lutan` for a console press that would have **deleted** the front-door row rather than emptying it, turning `check-deployed-hosts --env production` red while the page looked fixed | fixed — the item was retagged `buildable` on the `backlog` branch with the mechanism written down, and this migration is the correct instrument |
| 2 | low | `#plsso` records `/admin/security/verify` redirecting to `/login` on test **because** the product host has a null shelter. The page's own code redirects there only when no user is signed in; the likelier cause is the spent-refresh-token artefact that same item records | accepted — recorded in this PR's decision file and left for manual verification; not this PR's item to re-measure |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A product administrator can still reach the second step and the console with the front door owning no shelter — sign in, open `/admin/security/verify`, step up, and work on `/platform`. Read from code as safe (the page redirects to `/login` only with no signed-in user) but **not driven**: `next dev` sends `DEV_SHELTER_ID`, so it never resolves the shelter from the host | `cooperjaidee.org`, after the apply; or `cooperjaidee-test.lannacare.org`, which has had a null row since 2026-11-27 |
| 2 | `cooperjaidee.org/login` is headed `CooperJaidee` with the product logo, and `lannacareforanimals.org/login` still reads `Lanna Care for Animals` — the item's own Proof, and the only check that tells a nulled row from a deleted one when read together with #3 | the deployed production build, after a cache purge |
| 3 | `node scripts/check-deployed-hosts.mjs --env production` still passes after the apply — this is the check the console press would have broken | the main checkout |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude Opus 5  Date: 2026-12-03

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: all three items need a deployed environment that resolves the shelter from the host, which neither `next dev` nor this worktree provides

Manual verification by: pending: items 1–3 above, at the release that applies `0474`

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — pending: at the release that carries the apply

Result: pass with accepted defects

Release manager acknowledgement: pending: at the release that applies `0474`
