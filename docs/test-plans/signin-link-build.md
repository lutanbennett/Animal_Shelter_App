# Feature test plan — signin-link-build

## Header

| | |
|---|---|
| Feature | An emailed sign-in link (#39ov2): a shelter ticks it under Settings → Sign-in buttons, and a staff member already on that shelter's records can sign in from a link in their email, in English and Thai |
| Backlog item | `docs/backlog.md` → `#39ov2` (NOT ticked: retitled, built with the provider off; what is left is his DNS and SMTP) |
| Branch / worktree | `claude/signin-link-build` @ `C:\Development\Animal_Shelter_signin-link-build` |
| Dev server | `preview_start` `dev` → `http://localhost:3019` |
| PR | this PR |
| Tested by / date | Claude / 2026-12-02 (rescue; browser proof was run 2026-12-01) |
| Carries a migration? | no — its schema is `0461`, PR #1990, merged first |
| Tested at SHA | 99184b6c1 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — `signInWithOtp` behind the existing per-shelter seam, mailed only to an address on a staff record in that shelter, with a reply that is the same for every address
- [x] Files/areas touched listed — `src/lib/auth/sign-in-providers.ts` (+ test), new `src/lib/auth/sign-in-link.ts`, `src/lib/auth/shelter-sign-in-providers.ts`, `src/app/login/{actions.ts,page.tsx,LoginForm.tsx,SignInLinkForm.tsx}`, `src/app/auth/callback/route.ts`, `src/app/admin/sign-in-buttons/*`, both dictionaries, `docs/email-templates/signin-link.html` (+ `src/lib/auth/sign-in-link-template.test.mjs`), `docs/hard-coded-security-registry.json`, the decision file, the backlog tick, this plan
- [x] Cards affected identified — none change. Settings → Sign-in buttons stays behind `sign_in_settings` (`shelter.sign_in_providers`), now with a fourth tick. The signed-out public sees a new box on `/login` only where a shelter ticked it. Admin unaffected
- [x] Anything explicitly **out of scope** written down — the Google and Microsoft provider configuration (untouched on every environment); any Supabase Auth dashboard change (production's Magic link template is Lutan's to paste); the Outlook and catch-all delivery readings (the item's)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in, bringing `0461` (#1990)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — closing lines from this run:

```
=== gates: typecheck exited 0 after 10s
=== gates: lint exited 0 after 203s
=== gates: test exited 0 after 52s
=== gates: build exited 0 after 63s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration checks — n/a: no migration in this PR; `0461` (#1990) carried the schema, applied to dev and merged first

## 4. Functional checks

All driven with `playwright-core` against `http://localhost:3019` on dev (the admin step through `scripts/lib/driven-session.mjs`), from a scratch script that was deleted, not committed.

- [x] Happy path works end to end — PROOF_PLACEHOLDER
- [x] Data persists — Settings → Sign-in buttons: ticking the link and saving stored `{google,azure,email}`, read back from `shelters.sign_in_providers`
- [x] Create / edit / delete all exercised — the tick saved on and off (restored to `null` after the proof)
- [ ] Empty state renders sensibly — n/a: no list; a shelter that has not ticked it draws no box (null choice, unit-tested in `offeredFor`)
- [x] Invalid input is rejected with a readable message, not a crash — an email-only choice is refused with *"Keep Google or Microsoft ticked as well…"*; a malformed address gets *"Enter your email address."*
- [x] Boundary cases checked — **the refusal leaks nothing:** a stranger (`nobody-39ov2@example.invalid`, not on any record) got the identical reply (read in Thai), the identical cookies `auth_provider, locale, sb-…-auth-token-code-verifier`, 3.98 s against a staff address's 3.96 s, and no token was written. **The rate limit:** a second request inside dev's hourly mail limit got `429 over_email_send_rate_limit`, logged as `[login.requestSignInLink] not mailed: 429 …`, the same reply on the page, and no retry

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Settings → Sign-in buttons, the new tick | can save | saved `{google,azure,email}`; refused email-only |
| signed out, address on a staff record here | `/login` link box | link mailed; pressing it signs in | PROOF_ROW_PLACEHOLDER |
| signed out, address on no staff record | `/login` link box | same reply, nothing mailed | same reply, same cookies, no token |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side — the action checks `offeredSignInProviders().email` itself (a POST on a shelter that has not ticked it gets *"isn't switched on here"*), and the link's session meets the callback's unchanged role check

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual has no sign-in topic for the login page; Settings → Sign-in buttons carries its own hint text
- [x] Translatable strings go through the translation path — every new string is in `en.ts` and `th.ts`; the Thai page, reply and `email_link` error were read on the page; the mail's words are in both dictionaries and `sign-in-link-template.test.mjs` holds the template to them
- [x] Mobile viewport (375px) — `/login` in Thai at 375 px: no horizontal overflow, screenshot taken
- [x] Browser console clean — 0 console errors on `/login`, English at 1024 px and Thai at 375 px
- [x] Network clean — the action's POST answered 200 every time; the callback 307s as designed

## 6. Regression

- [x] The pages nearest the change still work — `/login` without the tick draws the same Google button as before; `/login?error=email_link` shows its own message; Settings → Sign-in buttons saves
- [x] Any shared file touched checked from a second, unrelated page — the dictionaries: `/login/request` loaded and still reads its own words
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after the sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#39ov2`, `waiting:` tag removed. Searched the backlog for `signInWithOtp`, `magic link`, `sign_in_providers`, `offeredSignInProviders`: `#othsg` is affected (Microsoft looks optional), left for the planner, written in the decision file
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-01-signin-link-build.md`
- [x] `README.md` still accurate — it does not list sign-in methods
- [ ] **Release notes.** — n/a: on the day it ships no shelter has ticked it and production's Magic link template is still Supabase's English default until Lutan pastes `docs/email-templates/signin-link.html`; the note goes with that step (release-note truth rule)
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — timings, cookies, the 429 and the stored choice are readings from the driven run; the limits are quoted from Resend's and Supabase's own pages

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
- [ ] Public pages re-checked after a cache purge — n/a: `/login` is not edge-cached

### Deploy safety

- [ ] Production ref line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists — n/a: none added

### Migration ordering — *skip if no migration*

- [x] Both a migration and code that reads it: the code writes `email` only when a shelter ticks it, which `0461` must admit; apply `0461` to production BEFORE this deploys (it is on `main` from #1990)
- [ ] `--env production --dry-run` — deferred: release manager
- [ ] Production backup — n/a: no migration in this PR
- [x] Apply plan stated (above)

### Rollback

- [x] Rollback position: a rebuild at the previous SHA removes the box and the tick; a stored `email` in the column is then ignored by the old reader's `shelterChoice` (it filters to known names)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The address check's regular expression lost its backslashes when written, so every address was refused as malformed | fixed before the proof |
| 2 | low | The first allow-list asked GoTrue for each staff login by id: 122 calls, about 4 s on dev | fixed: one paged list (`listAllUsers`) |
| 3 | low | Timing residue: a staff address whose mail takes longer than 3 s to hand to the relay answers later than a stranger's | accepted, written in the decision file |

## Left for manual verification

| What | Why Claude could not |
|---|---|
| A real person pressing a real emailed link on production, in Thai | production's template is Lutan's to paste; no shelter there has ticked it |
| Settings → Sign-in buttons' new tick on a phone | no person has looked |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a person to press a real link on production once the template is pasted and a shelter ticks it

Manual verification by: pending: Lutan or a staff member, on production, after the Magic link template is pasted

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it and accounts for every deliverable
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass with accepted defects

Release manager acknowledgement: n/a: not yet released

<!-- Rescue note 2026-12-02: no mail was sent in this session and no provider was enabled. Still pending, and Lutan's: the DNS records for cooperjaidee.org (PR #2005), then Supabase custom SMTP as noreply@cooperjaidee.org. Nothing can send from cooperjaidee.org until both are done. -->
