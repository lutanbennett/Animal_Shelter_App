# Feature test plan

---

## Header

| | |
|---|---|
| Feature | A shelter picks its own sign-in buttons (app half) |
| Backlog item | `docs/backlog.md` → `#prvpk` |
| Branch / worktree | `claude/shelter-providers-app` @ `C:\Development\Animal_Shelter_shelter-providers-app` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3010` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-11-30 |
| Carries a migration? | yes (`0456_sign_in_settings_card.sql`) |
| Tested at SHA | 68f3dbede |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a shelter chooses in Settings → Sign-in buttons which buttons its login and request-access pages draw, intersected with what the environment offers, with Google as the floor
- [x] Files/areas touched listed: `src/lib/auth/` (sign-in-providers, offered-providers, new shelter-sign-in-providers), `src/app/login/` (both pages, LoginForm), new `src/app/admin/sign-in-buttons/`, `src/app/admin/page.tsx` (tile), `src/app/platform/` (actions, ProductAdminPanel), `src/lib/permissions/` (cards, catalogue, routes), `src/lib/write-requests.ts`, both dictionaries, `src/lib/releases.ts`, `scripts/check-cards-count.mjs`, `docs/hard-coded-security-registry.json`, `supabase/migrations/0456_sign_in_settings_card.sql`
- [x] Cards affected identified: new card `sign_in_settings` (exactly `shelter.sign_in_providers`), given to no role. Admin reaches the page through the Admin bypass. The signed-out public sees the login and request-access pages draw the serving shelter's chosen buttons
- [x] Out of scope written down: showing a shelter's current choice on the Platform console (the console only puts every button back); switching Microsoft on in any Supabase project (#othsg, Lutan's)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in; two conflicts resolved (`releases.ts`: main had cut a release, so only this PR's two notes remain; `backlog.md`: main's wording kept, only the `#prvpk` tick re-applied)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` is `0`:

```
=== gates: typecheck exited 0 after 9s
=== gates: lint exited 0 after 155s
=== gates: test exited 0 after 37s
=== gates: build exited 0 after 45s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one (`check-migration-numbers.mjs --base origin/main`: ok, highest 0455)
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (456 applied, 1 pending)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed: first run FAILED on `audit_log.shelter_id` NOT NULL (record_audit() needs a shelter header since 0402); the file now sets one for its own transaction; second dry-run ok
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`on conflict … do update`, `on conflict do nothing`, `create or replace`)
- [x] Existing rows still read correctly after the change: all dev shelters were null and drew Google alone on `/login` before and after
- [ ] Constraints and defaults exercised against real rows in a rollback harness — n/a: 0456 adds no column or constraint; the column's check was harness-proven by 0455's own harness. The new function's refusals for non-product-admins are 0436's shape and were not re-harnessed
- [x] Down-migration not needed: additive; the undo is written in the file's header
- [x] Production apply plan: `0456_sign_in_settings_card.sql` on production (`dbkodyyxxhtygxcxmfcu`) BEFORE the Worker deploy of the release carrying this PR, because the Platform console calls the new function and the catalogue check expects the card

## 4. Functional checks

- [x] Happy path works end to end: driven in headless Chrome as a login holding exactly `sign_in_settings`; ticking Google only and Save read "Saved. The login page now shows the buttons you chose."; the column read back `{google}`; `/login` then drew Google 1, Microsoft 0
- [x] Data persists — the column was read back from the database after each save, not from the page
- [x] Create / edit / delete all exercised: save one, save both (stored as null, read back null)
- [x] Empty state renders sensibly: a shelter with null (every shelter today) shows both boxes ticked
- [x] Invalid input is rejected with a readable message: none ticked → "Tick at least one button…", column unchanged; Microsoft only from a Google-linked login → "You signed in with a button you are trying to hide…", column unchanged
- [x] Boundary cases checked: unit tests cover null, `{}`, `[null]`, unknown names, a login linked to both providers, an email-only login, and the environment offering nothing (floor → Google)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/admin/sign-in-buttons` | page and Save, by the Admin bypass | n/a: not driven; the bypass is `can.ts`'s first line, unchanged |
| exactly `sign_in_settings` | `/admin/sign-in-buttons` | page, Save, both refusals | as expected (driven) |
| exactly `view_residents` | `/admin/sign-in-buttons` by URL | refused | sent to `/no-access`, no Save button |
| signed out | `/login`, `/login/request` | the serving shelter's buttons | Google only on both shelters (Microsoft is off on dev) |

- [x] Every login above tested, except Admin as stated in its row
- [x] A login that should not have access is blocked server-side (hitting the URL directly went to `/no-access`)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: the page is a Settings tile, not a menu entry (`menu: false`, like Correct an intake date)
- [x] Manual updated: new topic Choosing the sign-in buttons (`sign-in-buttons`), with two acceptance-matrix rows
- [x] Translatable strings go through the translation path: every new string is in both `en.ts` and `th.ts`
- [ ] Mobile viewport (375px) — pending: a person to look at Settings → Sign-in buttons on a phone
- [x] Browser console clean — no errors in the dev server log during the driven run
- [x] Network clean — every request in the driven run answered 200

## 6. Regression

- [x] The pages nearest the change still work: `/login` and `/login/request` on two shelters, `/admin/sign-in-buttons`
- [ ] Any shared file touched checked from a second, unrelated page — pending: the dictionaries and `routes.ts` were checked by the typecheck and build gates only; no unrelated page was loaded
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates after the merge)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added as a new file: `docs/decisions/2026-11-30-shelter-picks-its-sign-in-buttons.md`
- [x] `README.md` still accurate (it does not describe the login buttons)
- [x] **Release notes.** Two lines in `unreleased`: one tagged `cards: ["sign_in_settings"]` for the Settings page, one `admin: true` for the Platform console control
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned:** dev's `azure: false` read from `/auth/v1/settings`; the audit NOT NULL failure read from the dry-run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: nothing here reads a date
- [ ] Boundary or banding change — n/a: no threshold or band
- [x] Evidence pasted into this plan is the tool's actual output, unedited
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed; `/login` is not edge-cached

### Deploy safety

- [ ] Production ref line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists — n/a: none added

### Migration ordering — *skip if no migration*

- [x] Both a migration and code that reads it: yes; apply 0456 to production BEFORE the deploy (section 3)
- [ ] `--env production --dry-run` — deferred: release manager
- [ ] Production backup — n/a: additive migration
- [x] Apply plan stated (section 3)

### Rollback

- [x] Rollback position: a Pi rebuild at the previous SHA reverts the code; 0456 is additive and safe to leave

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | 0456's first dry-run failed on `audit_log.shelter_id` NOT NULL | fixed in 0456 before it was applied |

## Left for manual verification

| What | Why Claude could not |
|---|---|
| Two shelters drawing DIFFERENT buttons on one build | Microsoft is off on dev, so every shelter draws Google alone; needs Microsoft switched on in a project (#othsg) |
| Settings → Sign-in buttons on a phone | no person has looked |

## Sign-off

Automated checks by: Claude  Date: 2026-11-30
Manual verification by: pending: a person to look at the page on a phone, and at two shelters once Microsoft is on

Result: pass with accepted defects
