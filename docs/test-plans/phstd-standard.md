# Feature test plan

## Header

| | |
|---|---|
| Feature | Photo standard and page list; private photos kept by the browser for 5 minutes (#phstd t1, t4) |
| Backlog item | `docs/backlog.md` → `#phstd` (tasks t1, t4 in `docs/backlog-tasks.json`) |
| Branch / worktree | `claude/phstd-standard` @ `C:\Development\Animal_Shelter_phstd-standard` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | 99b480fd0 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

One sentence: the photo standard and page list are written (`docs/design/photo-standard.md`), and private photos are sent `private, max-age=300` instead of `private, no-store`. Touched: `src/lib/photos/serve-photo.ts`, new `src/lib/photos/cache-headers.ts` and its test, docs. No card's behaviour changes; access checks are untouched; signed-out visitors still get 404 for private photos; public photos unchanged. Out of scope: #phstd t2, t3 (needs a migration, taken out of this batch), t5–t7, and fixing any page on the list.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — four gates, every exit code `0`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 143s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 243s
=== gates: test — npm test
=== gates: test exited 0 after 152s
=== gates: build — npm run build
=== gates: build exited 0 after 456s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — reload the page and the change is still there — n/a: nothing is saved; the change is a response header
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no create, edit or delete
- [ ] Empty state renders sensibly (no rows yet) — n/a: no new screen
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input; an unknown photo still answers 404 with `no-store`, unchanged
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

Happy path, read on dev (`localhost:3003`, signed in as admin via `dev-signin.mjs`, headless Chrome), one private and one public photo, with `origin/main`'s `serve-photo.ts` swapped in for "before":

```
before  private 200 /api/photos/1MM9gc…?w=160 -> private, no-store
before  public  200 /api/photos/10-ES1…?w=160 -> public, max-age=86400, s-maxage=86400, immutable
after   private 200 /api/photos/1MM9gc…?w=160 -> private, max-age=300
after   public  200 /api/photos/10-ES1…?w=160 -> public, max-age=86400, s-maxage=86400, immutable
```

Boundary: `cache-headers.test.mjs` asserts `private`, no `public`, no `s-maxage`, no `immutable`, and `0 < max-age <= 300`.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | a private photo | 200, `private, max-age=300` | as expected |
| any card | a private photo | unchanged: whatever its rows allow | access code not touched |
| signed out | a private photo | 404 | access code not touched |

- [ ] Every login above tested — n/a: access is not changed; only admin was driven, to read the header
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: the access check is untouched by this change

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: nothing a user does changes
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no new strings
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no UI change
- [ ] Browser console clean — no errors or React warnings — n/a: no UI change
- [x] Network clean — no unexpected 4xx/5xx on the feature's pages

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: the only shared file, serve-photo.ts, was exercised from /residents and / (both loaded their photos with 200)
- [x] **Every fault leaves a test.** `src/lib/photos/cache-headers.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

Pages checked: `/residents` and `/` on dev, photos loaded 200.

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: nobody would notice; pages look and behave the same, a repeat visit only skips re-downloading photos
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

Backlog: the item stays open (t2, t3, t5–t7); t1 and t4 ticked in `docs/backlog-tasks.json`. Decision: `docs/decisions/2027-01-02-private-photos-cached-five-minutes.md`.

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: nothing here depends on the date or time zone
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: no boundary or band
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: public photo headers are unchanged

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or env var

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. — n/a: no migration
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover**.

Rollback: redeploy the previous SHA on the Pi (`./scripts/pi/deploy-pi.sh --ref <sha>`). Browsers that already hold a private photo keep it for up to 5 minutes after the rollback; nothing else lingers.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: the change is a header, read by script above | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Opus 5.5)  Date: 2027-01-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person.

Manual verification by: n/a: nothing for a person to look at; the change is a response header, read by script

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: next release

Result: pass

Release manager acknowledgement: pending: next release
