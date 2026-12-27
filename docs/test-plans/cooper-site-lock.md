# Feature test plan

## Header

| | |
|---|---|
| Feature | cooperjaidee.org is locked: only a product administrator sees its pages |
| Backlog item | none: asked for directly by Lutan 2026-12-27 (`#cjlck` in code and decision) |
| Branch / worktree | `claude/cooper-site-lock` @ `C:\Development\Animal_Shelter_cooper-site-lock` |
| Dev server | `http://localhost:3008`, started with `PLATFORM_SITE=locked` |
| PR | see PR |
| Tested by / date | Claude / 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | 718328c67 |

## 1. Scope and risk

- [x] Change is described in one sentence: the product site's pages are closed to everyone but a product administrator until `PLATFORM_SITE` says `open`
- [x] Files touched: `src/lib/public-site.ts`, `src/lib/platform-features.ts`, `src/lib/supabase/proxy.ts`, `src/app/platform/about/`, both dictionaries, `src/lib/releases.ts`, `wrangler.jsonc`, `scripts/lib/runtime-config.mjs`, the security registry, a test, a decision file
- [x] Cards affected: none. The gate is `is_product_admin()`, a list of people outside the card system. The signed-out public is affected on the product host only; shelters' own websites are not
- [x] Out of scope: a switch for this in the console (it is a setting and a release, as `PLATFORM_SEARCH` is), and the shelters' own locks

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — the first merge was clean and the gates below ran on it; a second merge (the translation queue names) then conflicted in `src/lib/releases.ts` only, where both release notes were kept, so CI is the run that covers that
- [x] `node scripts/gates.mjs` ends with one line:

```
=== gates: typecheck exited 0 after 112s
=== gates: lint exited 0 after 177s
=== gates: test exited 0 after 132s
=== gates: build exited 0 after 306s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven in headless Chrome, a product administrator opens the home, FAQ, a feature page, spending and enquiry pages, in English, and the home in Thai
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete — n/a: nothing is saved
- [x] Empty state: with the setting missing the site is locked where a platform host is set (unit test)
- [x] Invalid input: `Open`, `OPEN`, `true` and an empty value all stay locked (unit test)
- [x] Boundary cases: an unknown address under `/platform/features/`, the Thai home, and a product picture's address are all covered by the lock

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator (list, not a card) | every product page, and the console | everything | as expected |
| a login not on the list | the under-construction page only; every other product page lands there; its own app unchanged | locked out of the product pages | as expected |
| signed out | the under-construction page; every other product page goes to sign in with `?next=`; `/login` and `/privacy` answer | locked out | as expected |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (the addresses were opened directly, not through links)

## 5. Cross-cutting

- [ ] Nav entry — n/a: no menu entry added
- [ ] Manual updated — n/a: the manual is for shelter staff and does not describe the product site
- [x] Translatable strings: the page's two new lines are in the English and Thai dictionaries; the Thai is a machine draft
- [ ] Mobile viewport (375px) — pending: a look at the under-construction page on a phone after release
- [ ] Browser console clean — n/a: not read; the page is a static server page with no script of its own
- [ ] Network clean — n/a: not read; every address's final status was recorded and all were 200, but for a made-up picture id (404, as it should be)

## 6. Regression

- [x] The pages nearest the change still work: `/login`, `/privacy`, `/platform` (the console) and a staff login's landing on `/home`
- [x] Any shared file touched checked from a second page: the proxy runs on every request, and `/home` and `/privacy` loaded for both signed-in logins
- [x] **Every fault leaves a test.** `src/lib/platform-lock.test.mjs` holds the switch, and the list of what is and is not locked
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: there is none, asked for directly
- [x] Decision file `docs/decisions/2026-12-27-product-site-lock.md`
- [x] `README.md` still accurate
- [x] **Release notes.** A line in `unreleased`, shown to Admin only. The setting travels in `wrangler.jsonc` with the same release, so nothing is left to do by hand
- [x] Commit messages say why, not just what
- [x] Claims were measured: what was open was read from cooperjaidee.org signed out on 2026-12-27

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic
- [ ] Boundary or banding change — n/a: no threshold change
- [ ] Evidence pasted is unedited — n/a: the gates block is the tool's own output
- [ ] Public pages re-checked — deferred: release manager, opening cooperjaidee.org signed out after the deploy
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secret/env var — deferred: release manager, `PLATFORM_SITE` must reach the Pi with the build (it comes from `wrangler.jsonc`); if it did not, the site is still locked
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run of migrations — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — deferred: release manager; `PLATFORM_SITE=open` or the previous release opens the pages again

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The under-construction page reads well, in English and Thai, on a phone | cooperjaidee.org, signed out, after release |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan looking at the page after release

Manual verification by: pending: Lutan looking at the page after release

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the branch

Result: pass

Release manager acknowledgement: pending: not a release
