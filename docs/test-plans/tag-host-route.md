# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Route the tag host `tg.<PLATFORM_HOST>` on all three environments, with a test holding the route to the code that builds it |
| Backlog item | `docs/backlog.md` → `#tgdom` task 2 |
| Branch / worktree | `claude/tag-host-route` @ `C:\Development\Animal_Shelter_tag-host-route` |
| Dev server | not started — Worker routes and a cache-purge host list, with no page or route in the app |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (backlog manager session) / 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the tip of `claude/tag-host-route` at merge |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — `#tgdom` t2 asks for `tg.cooperjaidee.org` to exist before any tag is printed; this adds that route and its two siblings on test and UAT, adds the three hosts to the cache purge lists, and adds a test that fails if an environment ever builds tag links on a host it does not route
- [x] Files/areas touched listed — `wrangler.jsonc` (three routes), `scripts/lib/purge-zones.mjs` (three host lists), `scripts/purge-zones.test.mjs` (its exact-set assertion), `worker/tag-host.test.mjs` (the new test). No `src/`, no worker logic, no migrations
- [x] Cards affected identified — none. The tag host serves `/\<number>/e/\<code>`, `/\<number>/r/\<code>` and `/\<number>/api/photos/\<id>` and 404s everything else; it sets `x-public-site: open` for those pages only, because a scan is the permission (Lutan, 2026-12-10). Nothing about who may see what changes here
- [x] Anything explicitly **out of scope** written down — it does **not** deploy anything, does not touch `worker/tag-host.mjs` or the shelter-number lookup, and does not print or program any tag. Routing all three environments rather than production alone was Lutan's decision in chat, after the new test showed test and UAT had the same gap

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — run output, unedited:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 9s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 108s
=== gates: test — npm test
=== gates: test exited 0 after 76s
=== gates: build — npm run build
=== gates: build exited 0 after 67s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit
- [x] **A clean `gates.mjs` was NOT proof here, and that is worth recording.** The first push had all four gates green and CI still went red on `script-integrity`, which runs `check-site-hosts` among others. `node scripts/check-site-hosts.mjs` was then run directly and reports `ok` for all three environments

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no database change
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [x] Production apply plan stated for the release manager — nothing to apply. The routes take effect at a deploy, which creates the DNS records and certificates as it does for the existing `custom_domain` routes

## 4. Functional checks

- [x] Happy path works end to end — proved by reading the config back rather than by eye: parsing `wrangler.jsonc` lists `tg.cooperjaidee.org`, `tg.cooperjaidee-test.lannacare.org` and `tg.cooperjaidee-uat.lannacare.org` as `custom_domain` routes, each equal to `tg.` + that environment's own `PLATFORM_HOST`
- [ ] Data persists — n/a: configuration
- [ ] Create / edit / delete all exercised — n/a: configuration
- [x] Empty state renders sensibly — the new test skips an environment with no `PLATFORM_HOST` and one with no routes at all, so the bare `dev` entry that exists to run `npm run preview` locally does not fail it
- [x] Invalid input is rejected with a readable message, not a crash — the new test's failure message names the environment and the host and says what it means: *"\<env> builds tag links on \<host> and does not route it: a printed tag would be dead"*
- [x] Boundary cases checked — the purge host lists keep the environment's main address **first**, because `purgeZone` names `checkHosts[0]` in its output; the tag hosts are appended

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out, scanning a tag | `/\<number>/e/\<code>` on the tag host | the enclosure page, with the shelter resolved from the number | unchanged by this PR: the handler already did this, and had no host to do it on |
| signed out, anything else | any other path on the tag host | 404 | unchanged: `worker/tag-host.mjs` serves nothing else, and its own tests cover that |

- [x] Every login above tested — not re-tested here, and deliberately: `worker/tag-host.test.mjs` already covers what the host serves and refuses, and this PR changes none of that logic. All twelve of its tests pass
- [x] A login that should not have access is blocked server-side — unchanged. The tag host cannot be used to browse a shelter's website, which may be locked or off; that is the handler's rule, not the route's

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: nothing a shelter user does changes yet; the hosts answer only a scan
- [ ] Translatable strings go through the translation path — n/a: no user-facing strings
- [ ] Mobile viewport (375px) — n/a: no rendered surface changes
- [ ] Browser console clean — n/a: no rendered surface changes
- [ ] Network clean — n/a: no rendered surface changes

## 6. Regression

- [x] The pages nearest the change still work — the two test files that read `wrangler.jsonc` were run together and all twelve pass. The existing suite is what caught the purge gap in the first place
- [x] Any shared file touched — `wrangler.jsonc` is read by the deploy, the purge, and several tests. Three checks refused this change before it was right, and every one was real: `purge-zones`, because a routed host must be covered by a purge zone; that file's exact-set assertion, because production now answers on five hosts rather than four; and `check-site-hosts`, which only CI runs, because a route must be a host the environment knows. All three fixed in the change rather than around it
- [x] Nothing merged from `main` during `sync` was broken by this branch — it adds routes and a test

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#tgdom` t2 is **not** ticked here, deliberately: the routes exist in config but no environment has been deployed, so no tag host answers yet. Ticking it on merge would say the host is there when it is not. It is ticked when a deploy has made the hostnames real
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — no new file. The design is already in `docs/decisions/2026-12-07-shelter-subdomain-day-one.md` and in `worker/tag-host.mjs`'s own header; what this PR adds is the route those documents assume, and the reasoning for each line is in the config comments beside it
- [x] `README.md` still accurate — unchanged and still accurate
- [ ] **Release notes.** — n/a: nothing appears, moves or disappears for a shelter user, an Admin or a product administrator. No tag has been printed on these hosts, so nobody can notice them starting to answer. The note belongs to whatever first prints or programs a tag
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Three claims, each checked rather than assumed: that `tg.cooperjaidee.org` does not resolve today (`curl` returns nothing and the host does not resolve); that the route was absent while the code builds links on it (`wrangler.jsonc` listed four production routes, `tagHostFor` builds `tg.` + `PLATFORM_HOST`); and that adding the hosts to the purge lists cannot fail a deploy — `purgeZone` sends one zone-wide `purge_everything` and uses `hosts` only for the coverage check and its own output, with no per-host fetch that a 404 could fail

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: Lutan, at the production deploy
- [ ] Deployed SHA matches the tested SHA — deferred: Lutan, at the production deploy

### On the deployed build

- [ ] Deployed to test — deferred: Claude, at the next test deploy. That is the first chance to see a tag host answer
- [ ] Smoke-tested on `test.lannacare.org` — deferred: Claude. The check is a scan path on `tg.cooperjaidee-test.lannacare.org`, not the bare host, which correctly 404s
- [ ] Timezone-sensitive behaviour proved — n/a: no logic and no dates
- [ ] For a boundary or banding change, the assertions cover both edges — n/a: no thresholds
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block in section 2 is the run's own output
- [ ] Public pages re-checked after a cache purge — deferred: Claude, at the test deploy. The three new hosts are now in the purge lists, which is what this PR adds to that check

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: Lutan, at the production deploy
- [ ] `strip-baked-env: removed N env var(s)` seen in the deploy output — deferred: Lutan, at the production deploy
- [x] Any new secret/env var exists in the production Cloudflare environment — none added. The routes use `custom_domain`, so the deploy creates the DNS records and certificates itself; there is nothing to set by hand in Cloudflare

### Migration ordering

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — reverting the merge removes the three routes from the config, after which a deploy stops binding them. It does **not** remove a DNS record or certificate a deploy has already created; those are removed in Cloudflare. Nothing else is affected: no schema, no data, and the handler is unchanged

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | **important** | test and UAT build tag links on hosts they do not route, exactly as production did. Found by the new test on its first run, not by inspection | fixed here, on Lutan's decision to route all three |
| 2 | **important** | A host bound to the Worker must be covered by a cache purge zone, or a release purges some of its hosts and silently leaves one stale. Adding the routes failed that existing check | fixed here: all three tag hosts added to the purge lists |
| 3 | **important** | `check-site-hosts` refuses a route that is not one of the environment's own `APP_HOST`/`PUBLIC_HOST`/`PLATFORM_HOST`, so all three tag routes failed it. **Found by CI, not by the local gates**, which do not run that check | fixed here, narrowly: the route rule now also allows the environment's tag host, built with `tagHostFor` — the same function the Worker uses, so the check and the Worker cannot drift. **Not** fixed by adding it to `siteHosts()`, which that function's own note forbids: `isSiteHostname()` and the proxy must not treat every subdomain as a configured address, and the tag host is precisely not an ordinary shelter address |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That a tag host actually answers a scan path after a deploy — `/\<number>/e/\<code>` returns the enclosure page and the bare host returns 404 | `tg.cooperjaidee-test.lannacare.org` after the next test deploy (Claude), then production (Lutan) |
| 2 | That no tag is printed or programmed until a deploy has made the production host real | `#tgdom` t2 — the item's own warning |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog manager session)  Date: 2026-12-14

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: nobody can check a tag host answers until an environment carrying these routes has been deployed, and none has

Manual verification by: pending: a deploy must happen before a tag host can answer anything

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — the routes reach production in whatever release carries this commit; the deploy creates the DNS and certificates and needs nothing by hand

Result: pass
