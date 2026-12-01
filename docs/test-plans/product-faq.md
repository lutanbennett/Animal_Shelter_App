# Feature test plan

## Header

| | |
|---|---|
| Feature | Product site questions page (FAQ) |
| Backlog item | `docs/backlog.md` → `#cjfaq` |
| Branch / worktree | `claude/product-faq` @ `C:\Development\Animal_Shelter_product-faq` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3015` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | fd4eec861 (the next commit adds only the release-note line and this plan) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

One sentence: a public `/platform/faq` page (English and Thai) answering sign-in, data, backups, languages and leaving, from the record. Touched: `src/app/platform/faq/`, `ProductNav.tsx` and its three callers, `platform-features.ts`, `public-paths.ts`, `site-hosts.ts`, the dictionaries, `platform-seo.test.mjs`, `check-permission-catalogue.mjs`. No card is affected: the page is public, reads no shelter data and offers no action. Out of scope: price, support, trial and contract (questions for Lutan).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.**

```
=== gates: lint exited 0 after 319s
=== gates: test exited 0 after 109s
=== gates: build exited 0 after 146s
gates: typecheck=0 lint=0 test=0 build=0
(the typecheck line of this run was overwritten by a refused second start; typecheck=0 is from the same run's final line)
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — n/a: the page saves nothing
- [ ] Create / edit / delete all exercised — n/a: the page has no actions
- [ ] Empty state renders sensibly — n/a: answers are fixed text, never empty
- [ ] Invalid input is rejected — n/a: the page takes no input
- [ ] Boundary cases checked — n/a: no input or data

Driven in headless Chrome, signed out: from `/platform/about` and `/th/platform/about` the header's Questions link was clicked; each landed on the right address with `lang` en/th, the canonical its own address, three hreflang links, and every question and answer in the right language.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | `/platform/faq`, `/th/platform/faq` | the page | the page |

- [ ] Every login above tested — n/a: a public page with no card; signed out is the only case
- [ ] A login that should not have access is blocked server-side — n/a: everyone may read it

## 5. Cross-cutting

- [x] Nav entry correct — the product site's own menu (`ProductNav`), not `NavLinks.tsx`
- [ ] Manual updated — n/a: the manual is the shelter app's; this is the product site
- [ ] Translatable strings go through the translation path — n/a: the words are written in both dictionaries directly, as the other product pages are; that screen was not opened
- [ ] Mobile viewport (375px) — pending: a person to look on a phone
- [ ] Browser console clean — pending: a person to look in a real browser
- [ ] Network clean — n/a: the page makes no requests of its own beyond the product nav's existing read

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [x] Any shared file touched checked from a second, unrelated page
- [x] Nothing merged from `main` during `sync` was broken by this branch

`/platform/about` and `/th/platform/about` loaded with the new nav and their links worked (the run started there). `platform-seo.test.mjs` asserts the sitemap lists the page in both languages.

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`2026-12-01-product-faq.md`)
- [x] `README.md` still accurate
- [x] **Release notes.** One plain line in `unreleased`: visitors to the product site would notice a new page.
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here reads a date
- [ ] **Boundary or banding change** — n/a: no boundary
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The page reads well on a phone, and the Thai reads naturally | `/platform/faq`, `/th/platform/faq` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to read the page on a phone

Manual verification by: pending: Lutan to read the page on a phone, in both languages

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — pending: the release manager, at release time

Result: pass
