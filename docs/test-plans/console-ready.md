# Test plan: the console's website check without the authenticator code

## Header

| | |
|---|---|
| Feature | A finished shelter reads Ready in the console without the authenticator code |
| Backlog item | none: asked for directly by Lutan, 2026-12-28 |
| Branch / worktree | `claude/console-ready` @ `C:\Development\Animal_Shelter_console-ready` |
| Dev server | the production build, `next start --port 3005` with `PLATFORM_HOST=localhost` and `DEV_SHELTER_ID=""` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | 9a23eb017 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for: the console checks a shelter's website without the authenticator code, and an unchecked website no longer reads "Still being set up"
- [x] Files/areas touched listed: `src/app/platform/actions.ts` (two read-only checks), `ProductAdminPanel.tsx`, dictionaries (en, th, lo), release note
- [x] Cards affected identified: none. The console is for product administrators, outside the card system; shelter Admins and the public are not affected
- [x] Anything explicitly **out of scope** written down: every press that changes something still needs the code; what counts as a finished shelter is unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with four zeros

```
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: signed in without the code, the finished shelter goes from "Checking…" to "Ready" in about 6 seconds; the same with the code
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete all exercised — n/a: the change only reads
- [x] Empty state renders sensibly: a check that is lost reads "Website not checked", with "Not checked" beside the address, in English and Thai
- [ ] Invalid input is rejected — n/a: no new input; only addresses recorded for a shelter are fetched, as before
- [x] Boundary cases checked: an address that does not answer still reads "Still being set up"; a shelter missing another step names that step, not the website, while the website is unchecked

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product administrator without the code | `/platform`, the website check | yes | yes |
| product administrator with the code | `/platform`, the website check | yes | yes |
| exactly `view_residents`, not a product administrator | `/platform` | refused | refused: no shelter cards, "This address is not for this sign-in" |
| signed out | `/platform` | sign-in | sent to /login |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (URL opened directly); that both checks still ask for a product administrator is asserted by a test that reads the code

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the shelter manual does not describe the console
- [ ] Translatable strings checked at `/management/translations` — n/a: interface dictionary strings, not shelter-entered content
- [x] Mobile viewport (375px): no overflow, the new label fits
- [x] Browser console: no page errors
- [x] Network: the check answered 200 on the production build. In `next dev`, a second, development-only run of the check timed out against about 20 made-up test addresses

## 6. Regression

- [x] The rest of the shelter list still draws, with every other step named as before
- [ ] Shared files checked from an unrelated page — n/a: the dictionaries only gained keys, which the typecheck and build cover
- [x] Every fault leaves a test: two tests in `setup-steps-offer-their-own-control.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken: the gates ran after the sync

## 7. Documentation

- [ ] Backlog item ticked — n/a: no backlog item, a small fix asked for directly
- [x] Non-obvious design choices in `docs/decisions/2026-12-28-console-site-check-without-code.md`
- [ ] `README.md` still accurate — n/a: it does not describe the console's states
- [x] **Release notes.** one line in `unreleased`, for product administrators
- [x] Commit messages say why
- [x] Claims were measured; the one that was not (what his own screen showed) is marked as read from the code

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy time — deferred: release manager
- [ ] Deployed build checks, deploy safety and rollback — deferred: release manager (code only, no migration, no new secret)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Lanna reads "Ready" without entering the code, after the next release | cooperjaidee.org console |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

- [ ] The manual list above is empty — pending: Lutan looks after the next release

Manual verification by: pending: Lutan, after the next release

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager reads the plan at release

Result: pass

Release manager acknowledgement: pending: at release
