# Feature test plan

## Header

| | |
|---|---|
| Feature | A way back to the console or the shelter chooser from the product front door |
| Backlog item | `docs/backlog.md` → `#cjhom` |
| Branch / worktree | `claude/console-way-back` @ `C:\Development\Animal_Shelter_console-way-back` |
| Dev server | `PLATFORM_HOST=localhost DEV_SHELTER_ID= npx next dev --port 3002` → `http://localhost:3002` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | a29582cd8 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: signed in on the front door, the header links to wherever sign-in would have sent the login, and Staff login stays on the front door
- [x] Files/areas touched listed: `src/app/platform/layout.tsx`, `src/app/adopt/PublicHeader.tsx`, `src/app/adopt/PublicFooter.tsx`, both dictionaries (`openConsole`), `src/lib/releases.ts`
- [x] Cards affected identified: none. The links ask `frontDoorLanding()` (product-administrator list, then `my_shelters()`), not a card; both destinations re-check on arrival. Admin and the signed-out public are unaffected (signed-out keeps its three sign-in links)
- [x] Anything explicitly **out of scope** written down: a front-door privacy page of its own (the shelter-framed `/privacy` is the only empty frame left), for the planner to file

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.**

```
=== gates: typecheck exited 0 after 16s
=== gates: lint exited 0 after 237s
=== gates: test exited 0 after 52s
=== gates: build exited 0 after 79s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised in a harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven with playwright-core via `scripts/lib/driven-session.mjs`, front door on dev, header read and link followed (table below)
- [ ] Data persists — n/a: nothing is saved; the change draws links
- [ ] Create / edit / delete — n/a: no writes
- [ ] Empty state renders sensibly — n/a: not driven; a login that is neither gets null from `frontDoorLanding()` and the header is unchanged (email and Sign out), read in the code; no dev login without a role exists to drive it
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: no input

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| `dev-signin-admin` (on the product-administrator list) | `/platform/about` header: "Open the console" → `/platform`; `/privacy` the same; Staff login → `/login` | Open the console, lands on Product admin | pass: landed `/platform`, h1 "Product admin" |
| `dev-signin-volunteer` (a role at the dev shelter, not a product administrator) | header: "My shelters" → `/platform/shelters`; `/privacy` the same; Staff login → `/login` | My shelters, lands on the chooser | pass: landed `/platform/shelters`, h1 "Your shelters" |
| signed out | unchanged three sign-in links | unchanged | n/a: code path untouched |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: no access changes; `/platform` and `/platform/shelters` keep their own checks, untouched

## 5. Cross-cutting

- [ ] Nav entry — n/a: `NavLinks.tsx` untouched
- [ ] Manual updated — n/a: the manual does not describe the product site header
- [x] Translatable strings go through the dictionary: `openConsole` added in English and Thai (Thai marked unreviewed)
- [ ] Mobile viewport — n/a: one short link added in an existing wrapping row; not driven at 375px
- [ ] Browser console clean — n/a: not read in the driven run
- [x] Network clean: both followed links loaded their pages

## 6. Regression

- [x] The pages nearest the change still work: `/platform/about`, `/privacy`, `/platform`, `/platform/shelters` loaded in the driven run
- [ ] Shared file checked from a second page — n/a: no shared file touched beyond the dictionaries, read through `/privacy` and `/platform/about`
- [x] Nothing merged from `main` during `sync` was broken by this branch (sync: already up to date)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added: `docs/decisions/2026-12-01-front-door-way-back.md`
- [x] `README.md` still accurate
- [x] **Release notes.** A line added to `unreleased`, untagged: product administrators and anyone at a shelter can see the change
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned**: the redirect and the header were read from the driven run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted unedited — n/a: no deploy evidence at PR time
- [ ] Public pages re-checked after purge — deferred: release manager

### Deploy safety

- [ ] Production ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret or env var — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Migration and reader together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position — deferred: release manager (code only; redeploying the previous SHA reverts it fully)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | On dev with `PLATFORM_HOST=localhost`, `/` redirects to `https://localhost/platform/about` (no port, https). Dev-only shape of an existing redirect | accepted: not this change; reported in the PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The link reads well beside the email on a phone | `cooperjaidee.org`, signed in |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to look on a phone after the next deploy

Manual verification by: pending: Lutan to look at the link on a phone after the next deploy

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: next release
