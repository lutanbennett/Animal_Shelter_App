# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Continue with Microsoft beside Continue with Google |
| Backlog item | `docs/backlog.md` → `#othsg` (stays open: the provider is not yet enabled on dev or UAT) |
| Branch / worktree | `claude/microsoft-signin` @ `C:\Development\Animal_Shelter_microsoft-signin` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened from this branch; number on GitHub |
| Tested by / date | Claude (Sonnet 5.5), 2026-11-30 |
| Carries a migration? | no |
| Tested at SHA | 0a74eef3e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the sign-in provider becomes an allow-listed choice (Google default) and a Continue with Microsoft button appears beside Google wherever the Azure provider is switched on
- [x] Files/areas touched listed: `src/lib/auth/sign-in-providers.ts` (+ test), `src/lib/auth/offered-providers.ts`, `src/app/login/actions.ts`, `src/app/login/LoginForm.tsx`, `src/app/login/page.tsx`, `src/app/login/request/page.tsx`, `src/app/auth/callback/route.ts`, `src/app/admin/security/AccessRequests.tsx`, both dictionaries, one manual line, the decision file
- [x] Cards affected identified: none. The provider is not a permission and no card's behaviour changes; Admin and the signed-out public see the same login page as each other, now with a second button where the provider is on
- [x] Anything explicitly **out of scope** written down: no auth configuration was written on any project; enabling Azure (dev, then UAT, then production) is Lutan's dashboard step; alternative storage (`#eqzfp`) untouched; email-link sign-in raised for the planner, not built

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — four gates, each its own exit code, every one `0`. Closing lines of this run:

```
=== gates: typecheck exited 0 after 190s
=== gates: lint exited 0 after 526s
=== gates: test exited 0 after 106s
=== gates: build exited 0 after 344s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end, as far as dev allows: headless Chrome on :3001, pressing Continue with Google sends `…/auth/v1/authorize?provider=google&redirect_to=http://localhost:3001/auth/callback&…&prompt=select_account` (the same request as before) and lands on `accounts.google.com`; `auth_next=/residents` and `auth_provider=google` set on `/auth/callback`. Completing a Google login needs a real Google account and was not done
- [ ] Microsoft press completes a sign-in — pending: Lutan's Azure registration and the dev provider (the action was proved to ask Supabase for `provider=azure&scopes=email&prompt=select_account`; dev answers 400 "provider is not enabled", as expected while it is off)
- [ ] Data persists — n/a: sign-in writes no app data; the only state is the session and two short-lived cookies, read back above
- [ ] Create / edit / delete all exercised — n/a: no record is created, edited or deleted by this change
- [x] Empty state renders sensibly: with Azure off (dev today) the page shows only Continue with Google, no empty space or dead button; `/auth/v1/settings` reported `google: true, azure: false`
- [x] Invalid input is rejected with a readable message: an unknown `provider` value falls back to Google (unit test over `apple`, `GOOGLE`, `Azure`, empty, absent, non-strings); a failed return shows "Google sign-in didn’t complete." or "Microsoft sign-in didn’t complete." by the cookie, both driven in the browser
- [x] Boundary cases checked: unreadable or failing settings reply offers Google alone (unit test over null, `{}`, `external: null`, `azure: "true"`); Google is drawn even if Supabase reports it off

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/admin/security` Access requests | a Microsoft request labelled "Signed in with Microsoft" | page opens at aal2 (dev-signin admin --aal2), Access requests renders; dev holds only email-login requests, so the Microsoft label could not be shown on a real row (pending Lutan’s setup) |
| exactly `<card key>` | n/a | no card's behaviour changed | n/a |
| signed out | `/login`, `/login/request` | Google button, Microsoft only where Azure is on | Google only on dev (Azure off), as expected |

- [x] Every login above tested (signed out driven; admin as recorded in its row)
- [ ] A login that should not have access is blocked server-side — n/a: nothing here grants or refuses access; the callback's existing no-role refusal is unchanged and provider-blind

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry added or changed
- [x] Manual updated (`src/lib/manual/en.ts`): the sign-in step says Continue with Microsoft appears where the shelter has switched it on
- [x] Translatable strings go through the translation path: new labels are in both `en.ts` and `th.ts` dictionaries (typecheck enforces matching keys)
- [x] Mobile viewport (375px) — `/login` and `/login/request` at 375x812 in headless Chrome: `scrollWidth - innerWidth` is 0 on both
- [x] Browser console clean — no console errors or page errors on `/login` and `/login/request` (headless Chrome, 375px)
- [x] Network clean — no unexpected 4xx/5xx on `/login` and `/login/request`; the one 400 seen was Supabase refusing the deliberately forced `azure` request on dev

## 6. Regression

- [x] The pages nearest the change still work: `/login`, `/login/request`, the Google press, `/auth/callback` failure path
- [x] Shared file touched (`manual/en.ts`, dictionaries) checked from a second page by loading it: `/manual` loaded as Admin shows the new sign-in sentence; `/admin/security` (dictionary) loaded and rendered
- [x] Nothing merged from `main` during `sync` was broken by this branch (the sync brought backlog files only; gates run after it)

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#othsg`'s DONE WHEN needs the provider proven on dev and then UAT, which waits on Lutan's two setup steps; left open and said so in the PR
- [x] Non-obvious design choices added as `docs/decisions/2026-11-30-microsoft-signin-beside-google.md`
- [x] `README.md` still accurate (it describes no sign-in buttons)
- [ ] **Release notes.** — n/a: the Microsoft provider is not enabled yet — the note goes in the PR that closes that step; until then no user can see a change (the button is hidden where Azure is off)
- [x] Commit messages say why, not just what

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date
- [ ] **Boundary or banding change** — n/a: no threshold or band
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and matches production — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new env var; the settings read uses the existing public URL and anon key

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Production backup for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager (code only, no schema; a previous build restores the single Google button)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high (found before merge) | A Microsoft button on a project without the Azure provider ends on Supabase's raw "provider is not enabled" page | fixed: the button is drawn only where `/auth/v1/settings` reports Azure on |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | After Lutan enables Azure on dev: the Microsoft button appears, a Microsoft account signs in (or lands as an access request), and its second step reaches aal2 | `test.lannacare.org` or a dev server, `/login` |
| 2 | Thai wording of the two new labels and the request-page step reads naturally | `/login` and `/login/request` in ไทย |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-11-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan's Azure setup, then a Microsoft sign-in and a Thai read-through

Manual verification by: pending: Lutan's Azure registration and dev provider, then the two items above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: next release
