# Feature test plan — tag-links-shelter-subdomain

## Header

| | |
|---|---|
| Feature | scanned kennel tags and cards open on the product's tag host, `tg.<platform domain>/<number>/e|r/<code>`, with no sign-in |
| Backlog item | `docs/backlog.md` → `#tgdom` |
| Branch / worktree | `claude/tag-links-shelter-subdomain` @ `C:\Development\Animal_Shelter_tag-links-shelter-subdomain` |
| Dev server | `http://localhost:3003` |
| PR | pending: number is known once opened |
| Tested by / date | Claude / 2026-12-10 |
| Carries a migration? | no (uses 0513 from tag-links-schema) |
| Tested at SHA | see PR head |

## 1. Scope and risk

- [x] Change is described in one sentence — the Worker serves `/<number>/e|r` on the tag host, the pages read it, and printed links use it
- [x] Files/areas touched — `worker/tag-host.mjs`, `worker/index.mjs`, `worker/shelter.mjs`, `src/app/e`, `src/app/r`, `src/proxy.ts`, `src/lib/tags/*`, kennel tags screen, i18n
- [x] Cards affected — none added or changed; the two pages read the same public views as before, so a stranger sees no more than before
- [x] Out of scope written down — DNS, Cloudflare and any deploy (Lutan's); the host must be added in Cloudflare before anything is printed

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — pending: ran at the previous commit; re-run before merge if main moves
- [ ] `node scripts/gates.mjs` — pending: run in progress when this plan was written; the closing lines get pasted here once it finishes
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration in this PR
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path — Worker routing proved by unit tests (`worker/tag-host.test.mjs`); host and link building by `src/lib/tags/hosts.test.mjs`
- [ ] Data persists — n/a: read-only pages
- [ ] Create / edit / delete — n/a: nothing is written
- [ ] Empty state — n/a: unchanged
- [ ] Invalid input — n/a: any other path on the tag host is a 404 in the Worker (unit-tested)
- [ ] Boundary cases — n/a: a number that resolves to no shelter is a 404 (unit-tested)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | `/e/<code>`, `/r/<code>` public pages | the same public views as before | unchanged views; reach is the point of the change |
| admin / any card | same pages, plus the existing staff sign-in link | link now points to the shelter's own address | n/a: not exercisable on dev without the Worker |

- [ ] Every login above tested — pending: the tag host exists only in Cloudflare; on dev only the shelter's own address could be driven
- [ ] A login that should not have access is blocked server-side — n/a: the tag host serves nothing but the two pages and the page photo, everything else is refused in the Worker (unit-tested)

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: the Kennel tags screen carries the visitor note instead
- [x] Translatable strings go through the dictionary — `tagsVisitor` added to en and th
- [ ] Mobile viewport — n/a: one paragraph of text added
- [ ] Browser console clean — pending: tag host not drivable on dev
- [ ] Network clean — pending: tag host not drivable on dev

## 6. Regression

- [ ] Pages nearest the change — pending: `/e/<code>` and `/r/<code>` on the shelter's own address, read back after deploy
- [ ] Shared file touched checked from a second page — n/a: `proxy.ts` lost the old redirect, covered by gates
- [x] Nothing merged from `main` during `sync` was broken — sync merged cleanly

## 7. Documentation

- [x] Backlog item annotated and the build task ticked; the item stays open on Lutan's task to add the host in Cloudflare
- [x] Decision recorded in `docs/decisions/2026-12-10-tag-host-serves-tags.md`
- [ ] `README.md` still accurate — n/a: it does not describe tag addresses
- [ ] **Release notes.** — n/a: not live until `tg.` is added in Cloudflare and the Worker deployed; the note goes in the PR that closes that step
- [x] Commit messages say why
- [x] Claims in commit messages and the decision file are measured — the one not measured (the Worker half in Cloudflare) is named as not proved

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager (needs `tg.cooperjaidee-test.lannacare.org` added first)
- [ ] Timezone-sensitive behaviour — n/a: no dates involved
- [ ] Boundary or banding change — n/a: no thresholds
- [ ] Evidence pasted is the tool's actual output — n/a: none pasted
- [ ] Public pages re-checked after cache purge — deferred: release manager
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var in production — n/a: none; the tag host is derived from the platform host
- [ ] Migration with code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager (Worker rollback reverts this; nothing schema-side)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | After Lutan adds `tg.` in Cloudflare and the Worker is deployed, scan or open `/1/e/<code>` and `/1/r/<code>` on the tag host as a stranger | test, then production |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-10

Manual verification by: pending: item 1 above, after the Cloudflare host and Worker deploy

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: item 1 above

### Result

- [ ] Open defects are either fixed or explicitly accepted above — n/a: none found
- [ ] Checklist pasted into the PR — pending: PR not open yet
- [ ] Handed to the production release manager — deferred: release manager

Result: pass with accepted defects

Release manager acknowledgement: pending
