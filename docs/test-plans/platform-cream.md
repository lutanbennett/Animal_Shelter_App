# Feature test plan

## Header

| | |
|---|---|
| Feature | The product's five signed-out marketing pages wear Cooper's coat instead of the app's dark default |
| Backlog item | `docs/backlog.md` → none: asked for directly in chat, 2026-12-02 ("It's still a dark theme I was expecting something a bit lighter", then "With coopers colors") |
| Branch / worktree | `claude/platform-cream` @ `C:\Development\Animal_Shelter_platform-cream` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3013` |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude, 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | the branch head this plan is committed with |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the five signed-out `/platform` pages take the website's palette rebuilt from Cooper's sampled coat; there is no backlog item, the request was made directly in chat and is quoted in the header
- [x] Files/areas touched listed — `src/app/globals.css` (one new scoped token block), the five pages' `<main>` (`about`, `cooper`, `enquire`, `faq`, `features/[slug]`), `src/app/platform/layout.tsx` (docblock only), `src/lib/releases.ts` (one note). No routes, no `worker/`, no migrations, no shared libs
- [x] Cards affected identified — **none.** These are signed-out pages reached without a session; no `can(...)` call, no RPC and no card gates what they show. Admin and the signed-out public see the same thing, which is the point of the change
- [x] Anything explicitly **out of scope** written down — every shelter's own public website (`--site-*` unchanged); the signed-in screens under the same shell (`/platform`, `/platform/shelters`, `/platform/content`) keep the app's look on purpose; `DEFAULT_THEME` stays `"dark"`, so no signed-in person's theme changes

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (`Already up to date`)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck exited 0 after 8s
=== gates: lint exited 0 after 222s
=== gates: test exited 0 after 70s
=== gates: build exited 0 after 142s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — `/platform/about` on `localhost:3013` renders with `data-product-site` present, `color-scheme: light`, and the ground, ink, button and heading font all at the intended values
- [x] Data persists — reload the page and the change is still there — colours come from CSS; reloaded and re-read, same values
- [ ] Create / edit / delete all exercised — n/a: the change writes nothing; these are read-only marketing pages
- [ ] Empty state renders sensibly — n/a: no rows are read on these pages
- [ ] Invalid input is rejected with a readable message — n/a: no input on four of the five pages; the enquiry form's validation is untouched by a colour change
- [x] Boundary cases checked — the two environment states are the boundary here: with `data-env="dev"` the ground is `#f0e2d0` and the button `rgb(15, 107, 99)` (teal, so dev is still unmistakable); with `data-env` removed, ground `rgb(240, 226, 208)`, ink `#492e1a`, button `rgb(138, 84, 41)`, headings Fraunces

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | all five pages | the pages render, in Cooper's cream | pass — read in a browser on `/platform/about` |
| admin | the same five pages | identical to signed out; no card changes what is shown | pass by construction: no `can(...)` or RPC on these pages, verified by reading the five files and the layout |

- [ ] Every login above tested — pending: only `/platform/about` was opened in a browser; the other four inherit the palette from the same scope rule but were not individually loaded
- [x] A login that should not have access is blocked server-side — n/a by design: these pages are deliberately public, and this change grants nothing. No access check was added, removed or weakened

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: not touched; these pages are outside the app nav
- [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: the manual is for shelter staff using the app; it does not document the product's own marketing pages
- [ ] Translatable strings go through the translation path — n/a: no strings were added or changed; colours and one docblock only
- [ ] Mobile viewport (375px) — no overflow, controls reachable — pending: not checked. The change alters colour tokens only and adds no layout, but it does switch the heading font to Fraunces, which sets type differently and could affect wrapping at 375px
- [x] Browser console clean — no errors or React warnings — clean on `localhost:3013/platform/about`. (On production the same page logs one CSP refusal for Cloudflare's own beacon script, which predates this change and is unrelated)
- [x] Network clean — no unexpected 4xx/5xx on the feature's pages — `/platform/about` answered 200 throughout

## 6. Regression

- [x] The pages nearest the change still work — `/platform/about` loaded and read; the header, the product-pages nav and both content bands render
- [x] Any shared file touched checked from a second, unrelated page — `globals.css` is shared by everything, so this was the real risk. The new block is scoped to `:root:has([data-product-site])`, a marker that exists on five pages and nowhere else (`grep` confirms `/platform/content` and `/platform/shelters` have none), and it adds no rule that applies without it. `node scripts/check-theme-contrast.mjs` passed, which re-reads every theme's tokens out of that same file and would have caught a stray edit to the shared blocks
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` reported `Already up to date`, so nothing was merged

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: there is no item; the work was asked for directly in chat. Two things this change *found* are being filed on the `backlog` branch instead: the contrast script's blindness to the two scoped blocks, and the blank hero photograph for signed-out visitors
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-02-product-pages-wear-the-website-palette.md`, which also records that the first diagnosis (the dark default read as a fault) was wrong, since `#cjcol` chose it deliberately
- [x] `README.md` still accurate — unaffected; it documents neither the themes nor the product pages' colours
- [x] **Release notes.** A product administrator opening a screen under Platform sees these pages change from near-black to cream, so `unreleased` gained a line in this PR, written for a person and tagged `admin: true`. It says plainly that only colours and headings changed, and that their own shelter's website and working screens are untouched. **No step is outstanding before anyone can see it** — the change is in the build, needs no deploy of its own beyond the ordinary release, and no hand edit
- [x] Commit messages say why, not just what — both carry Lutan's own words and the measurement that disproved the deploy theory
- [x] **Claims in commit messages and decision files were measured, not reasoned.** The deploy claim was checked three ways (version endpoint, ancestry of PR #2013, the live stylesheet's hex values) rather than argued; every contrast figure was computed from the hex pairs, not estimated; both environment states were read from the rendered page rather than predicted from the CSS

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager. **Worth a specific look:** on test the button must still be TEAL. A brown button there would mean the environment tint has stopped arriving
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing in this change derives a date or a time
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no threshold, band, rounding rule or cutoff is involved
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block above is the closing lines of the run as it printed them; the colour values are quoted from the browser's own computed styles
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — deferred: release manager. **This one matters more than usual here:** `/_next/static/` is served `immutable` for a year, so a visitor holding the old stylesheet keeps the dark pages. That is exactly how this change came to be reported as "not deployed" in the first place

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or environment variable

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — `./scripts/pi/deploy-pi.sh --ref <sha>` on the Pi returns the pages to the previous build; `npx wrangler rollback --env production` reverts only the Worker fallback. Nothing here is stateful, so a rollback is complete for this change: no migration, no stored value, no written row. The one thing it does not undo is a visitor's cached stylesheet, which expires on its own

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The hero photograph on `/platform/about` is a blank bordered box for signed-out visitors on production: `/api/photos/…` redirects to `/login`, so the one image on the shop window never loads for the people it is for | deferred to backlog — predates this change and is unrelated to it |
| 2 | low | `scripts/check-theme-contrast.mjs` cannot see this block or the public website's: it reads `:root` and `:root[data-theme="…"]` only, and its token regex matches literal hex, not `var(--site-action)` | deferred to backlog — the site palette has always been in the same position, with its contrast as a measured comment in `globals.css`, which this change follows |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The other four pages look right, not just the Overview — they take the palette from the same scope rule, but none was opened | `/platform/cooper`, `/platform/faq`, `/platform/enquire`, `/platform/features/residents` |
| 2 | Phone width, 375px. The change switches headings to Fraunces, which sets type differently from the app's sans, so a long heading could wrap or overflow where it did not before | the five pages on a real phone, or at 375px |
| 3 | Whether the cream is the one he wants. He asked for "a bit lighter" and then "with coopers colors"; this is the second attempt and the values were chosen from the sample, not from a preference he stated | `/platform/about` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: three items, all needing someone to look at a screen

Manual verification by: pending: the four unopened pages, 375px with the new heading font, and whether the cream is the one he wants

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: goes with the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: goes with the next release
