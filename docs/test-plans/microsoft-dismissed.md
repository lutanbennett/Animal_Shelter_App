# Feature test plan

## Header

| | |
|---|---|
| Feature | Microsoft sign-in dismissed (`#othsg`): record the decision, and stop drawing a Microsoft tick that cannot change anything |
| Backlog item | `docs/backlog.md` → `#othsg` |
| Branch / worktree | `claude/microsoft-dismissed` @ `C:\Development\Animal_Shelter_microsoft-dismissed` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3009` |
| PR | #2049 |
| Tested by / date | Claude / 2026-12-03 |
| Carries a migration? | no |
| Tested at SHA | d87697380 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — Lutan tried the card-free Entra route `#othsg` asked him to try, it converts to a paid subscription, he said drop it; so the decision is recorded and the Settings tick for a provider that will never be switched on is no longer drawn
- [x] Files/areas touched listed — `src/app/admin/sign-in-buttons/SignInButtonsForm.tsx`, `src/lib/i18n/dictionaries/{en,th}.ts` (one dead string removed from each), `src/lib/releases.ts` (one note), `docs/decisions/2026-12-03-microsoft-signin-dismissed.md`, `docs/backlog.md`. No migration, no `worker/`, no shared lib logic
- [x] Cards affected identified — `sign_in_settings` only, the card that opens `/admin/sign-in-buttons`. Nothing is granted or denied by this change: it alters what is **shown** on one screen. Admin is affected the same way (it sees the screen through the `isAdmin` short-circuit, not a card). The signed-out public is unaffected — `/login` is unchanged, because `offeredSignInProviders()` already drew no Microsoft button where the provider is off
- [x] Anything explicitly **out of scope** written down — the Azure provider itself stays off and `SIGN_IN_PROVIDERS` still contains `"azure"`, so the row returns on its own if anyone ever switches it on; no provider configuration was touched in any Supabase project; the shipped `0.47.x` release note that says "Google, Microsoft or both" is history and was left alone

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (`Already up to date.`)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck exited 0 after 65s
=== gates: lint exited 0 after 484s
=== gates: test exited 0 after 99s
=== gates: build exited 0 after 401s
gates: typecheck=0 lint=0 test=0 build=0
```

The lint and build timings are roughly twice their usual length because the machine
was loaded; a first attempt at this run sat blocked behind a **stale tree lock** left
by a build whose process had died, and printed nothing because it had been piped
through `tail`. The run above took that lock over and is the one these figures come
from.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration. The nearest equivalent, the stored `shelters.sign_in_providers` value surviving a Save, is proved under section 4
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven in headless Chrome on `http://localhost:3009`, where dev reports `google=true azure=false email=true`: `/admin/sign-in-buttons` draws `[checkbox:google, hidden:azure, checkbox:email]`. The Microsoft checkbox is gone and the stored value is carried in the hidden field
- [x] Data persists — pressed **Save** with the shelter at the `null` default and read `shelters.sign_in_providers` straight back out of the database: still `null`. **This is the check this change exists for** (below)
- [ ] Create / edit / delete all exercised — n/a: this screen has one Save and no create or delete
- [ ] Empty state renders sensibly — n/a: the form has a fixed set of rows, there is no list and no empty state
- [ ] Invalid input is rejected with a readable message — n/a: no field accepts typing; the four save guards in `choiceRefusal()` are unchanged by this PR and covered by `src/lib/auth/sign-in-providers.test.mjs`
- [x] Boundary cases checked — the boundary here is `storedChoice()`'s normalisation, and both sides were driven live: starting from the explicit `["google","azure"]` a Save stored `null`, and starting from `null` a Save stored `null`. Both are the same meaning, *every button*. **Without the hidden field a Save would have stored `["google"]`**, a different meaning that opts the shelter out of any provider added later — which is why the field is there rather than the row simply being deleted

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/admin/sign-in-buttons` | page loads, Save offered, no Microsoft row | pass — `inputs=[checkbox:google, hidden:azure, checkbox:email]`, `saveButtons=1` |
| exactly `sign_in_settings` | `/admin/sign-in-buttons` | page loads, Save offered, no Microsoft row | pass — identical to admin |
| exactly `residents` | `/admin/sign-in-buttons` | refused | pass — landed on `/no-access`, 0 provider inputs |
| signed out | `/admin/sign-in-buttons` | refused | pass — redirected to `/login?next=%2Fadmin%2Fsign-in-buttons` |

- [x] Every login above tested — all four driven with `playwright-core` through `scripts/lib/driven-session.mjs`, not read off the source
- [x] A login that should not have access is blocked server-side — the URL was hit directly in both refused cases, not reached through a hidden nav entry

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: not touched; no page was added or removed, only one row inside an existing page
- [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: not touched. Checked for a manual topic describing the Microsoft tick: `grep -rn microsoft src/lib/manual/` returns nothing, so there is no stale instruction to correct
- [x] Translatable strings go through the translation path — the change **removes** a string (`admin.signInButtons.microsoftOff`) from `en.ts` and `th.ts` together, so the dictionaries stay in step; the new release note is English-only like every other entry in `unreleased`
- [ ] Mobile viewport (375px) — n/a: a checkbox row was removed from an existing single-column form; nothing was added that could overflow
- [x] Browser console clean — no errors or React warnings in any of the four driven loads
- [x] Network clean — every driven load returned 200, and the two refusals were a redirect and a `/no-access` render, both expected

## 6. Regression

- [x] The pages nearest the change still work — `/login` loaded signed out: it offers **Sign in**, **Continue with Google** and **Request access**, with no Microsoft button and no change to the Google one. `/admin/sign-in-buttons` loaded for two different logins
- [x] Any shared file touched checked from a second, unrelated page — `src/lib/i18n/dictionaries/{en,th}.ts` are shared by every page, so `/login` was **loaded** (not read) after the string was deleted, and renders its own dictionary text correctly
- [x] Nothing merged from `main` during `sync` was broken by this branch — `sync` reported `Already up to date.`, so nothing came in

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#othsg` ticked, its head rewritten to say what was decided, and the old head kept in place marked `SUPERSEDED 2026-12-03`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-03-microsoft-signin-dismissed.md`, which records the sign-up page's actual terms, why the emailed link made dropping it cheap, the `storedChoice()` trap, the two loose ends and what would reopen it
- [x] `README.md` still accurate — checked: it does not mention Microsoft or Entra
- [x] **Release notes.** `unreleased` in `src/lib/releases.ts` gained a line, tagged `cards: ["sign_in_settings"]` because the screen is only opened by that card and a plain string would be shown to every role. There is no outstanding step: the tick disappears when the release ships, with nothing to press anywhere
- [x] Commit messages say why, not just what — the commit explains the paid-subscription terms, why a dead tick is worth removing, and the `storedChoice()` trap
- [x] **Claims in commit messages and decision files were measured, not reasoned** — the sign-up terms are read off the page Lutan opened; `google/azure/email` were read live from dev's `/auth/v1/settings`; every row of the access matrix was driven; and the stored value was read out of the database before and after a real Save rather than reasoned from `storedChoice()`

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing in this change reads a clock or a date
- [ ] **Boundary or banding change covers both edges** — n/a: nothing here is a threshold, band, rounding rule or cutoff. The one boundary, `storedChoice()`'s normalisation, is not a deploy-time question and both of its sides were driven at PR time under section 4
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block and every matrix result are copied from the runs as they printed
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed; `/login` is unchanged and is not edge-cached anonymously in a way this touches

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or environment variable

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Backup fresh for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, including what it does not cover — this is code and documents only, so the rollback is the ordinary one: `./scripts/pi/deploy-pi.sh --ref <sha>` on the Pi, or `npx wrangler rollback --env production` for the Worker fallback. **Nothing to undo outside the repository**: no migration, no provider configuration, no setting in any dashboard, and no row written by this change. A rollback restores the Microsoft tick, which would be harmless and still do nothing

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | Deleting the Microsoft row on its own would have made the first **Save** on a shelter at the `null` default silently store `["google"]`, opting that shelter out of every provider added later — `storedChoice()` returns `null` only when **both** OAuth providers are posted, and a removed checkbox posts nothing | fixed before the first commit: the stored value is carried in a hidden field, and the before/after database read in section 4 is the proof |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

Nothing. The one screen this changes was driven for all four logins, and the only
visible difference is a row that is no longer drawn.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-03

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing for a person to look at — the change removes one checkbox from one admin screen, and all four logins were driven and read back

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: pending: next release cut
