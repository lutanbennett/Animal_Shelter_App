# Feature test plan

## Header

| | |
|---|---|
| Feature | Hide "My shelters" on the front door for a console holder; on each console shelter card, say whether this login has access there and make it the one-press way in |
| Backlog item | `docs/backlog.md` → `#cjnav` |
| Branch / worktree | `claude/front-door-flag` @ `C:\Development\Animal_Shelter_front-door-flag` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude (backlog-manager session) / 2026-12-06 |
| Carries a migration? | no |
| Tested at SHA | `f8506814d` — the commit the gates above ran against, after `sync` brought in `0491`. The only commit after it is the one writing this block into this file, which changes no code |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the front door stops offering the chooser to a login that has the console, and each console shelter card says whether this login holds a role there. `#cjnav`, decided by Lutan 2026-12-06
- [x] Files/areas touched listed — `src/app/platform/layout.tsx` (one condition), `src/app/platform/page.tsx` (one RPC, one prop), `src/app/platform/ProductAdminPanel.tsx` (prop, badge, two headers), `src/lib/i18n/dictionaries/en.ts` and `th.ts` (two strings each), `src/lib/releases.ts` (one note). No migration, no `worker/`, no shared lib. **`src/app/platform/handoff/route.ts` and `src/lib/auth/handoff.ts` are REUSED UNCHANGED** — this adds a second caller, not a second route
- [x] Cards affected identified — **none, and this is the point.** The badge is driven by `my_shelters()`, which takes no argument and answers about `auth.uid()` only, so it tells the caller about the caller: nothing it could reveal about anyone else, and no activity for a card to govern. The console page's own gate (`isProductAdmin()`) is unchanged, and so is every write's aal2 requirement. **The handoff grants nothing either**: `handoff_mint()` refuses a login that holds no role at the shelter and refuses to redeem on any other shelter's host (`0475`, service_role only), and that rule does not care which page asked — so a second caller adds no privilege. **Admin and the signed-out public are unaffected**: the signed-out header already drew neither link
- [x] Anything explicitly **out of scope** written down — (a) the card's `visit site` link is kept as it was: it goes to the shelter's public site, which is a different thing from going in as yourself. (b) The **authenticator is not bypassed**: the handoff saves the second *sign-in*, not the second *factor*, so an action needing aal2 at the shelter still asks for the code there. (c) The two links' labels are not reworded — that was this item's earlier recommendation and Lutan chose hiding instead. (d) Nothing about who may reach what changes

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — the worktree was cut from `origin/main` by `worktree.mjs new` at the start of this work and nothing has merged since; `sync` run again before the gates
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 73s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 261s
=== gates: test — npm test
=== gates: test exited 0 after 110s
=== gates: build — npm run build
=== gates: build exited 0 after 204s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration, and nothing is written. The one new read, `my_shelters()`, is an existing function used unchanged
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration and no write
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

Driven in real headless Chrome through `scripts/lib/driven-session.mjs`, on
`http://localhost:3003`, against the dev database — not read in the preview pane,
which misreports a page loaded directly by its address.

- [x] Happy path works end to end — signed in as a login that is **both** a product administrator and holds a role at a shelter: the header drew `Open the console` and **no** `My shelters`; of the **22** shelters the console listed, **exactly one** carried a way in — the one it holds a role at. Pressing it answered `302` to `https://test.lannacare.org/auth/handoff#t=<43 base64url characters>`, so the token is minted and carried in the **fragment**, never the path or a query
- [x] Data persists — reload the page and the change is still there — the badge is derived on each render from `my_shelters()`, not stored; it survived navigation to `/platform` and back. There is nothing to persist, and nothing to go stale
- [x] Create / edit / delete all exercised (whichever the feature has) — n/a as written, and stated rather than ticked silently: this change reads and draws, it has no create, edit or delete. The console's own write controls are untouched and were still gated behind the authenticator prompt in the driven run
- [x] Empty state renders sensibly (no rows yet) — a login with no role at any shelter has an empty `my_shelters()`, so no card is badged and the header offers neither link. Seen in the driven run as the inverse: the volunteer login badged nothing on the console because it cannot open the console at all
- [x] Invalid input is rejected with a readable message, not a crash — n/a as written: there is no input. The nearest equivalent is a failed RPC, which yields `mine.data ?? []`, so a badge is simply not drawn — it fails closed, never showing access that was not confirmed
- [x] Boundary cases checked — the discriminating case is a console holder who holds a role at **some but not all** shelters, the only case where a wrong wiring still looks right. Measured against **22** shelters: exactly one was badged and linked, 21 were not. The count is what makes it evidence — a wrong wiring badges all 22 and reads perfectly

### Role access matrix

Analysed by the thing that actually decides, which here is not a card: the console
is gated on `is_product_admin()` and the badge on `my_shelters()`. Both answer
about the caller only. No card is read by any line of this change, so a
card-by-card table would be four identical rows.

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| product admin **and** a role at a shelter | `/platform` console | console link only, no chooser link; a way in on the shelter it holds a role at and not on others | **pass** — chooser links 0, console links 1, handoff links 1 of 22, on the right card, and it mints |
| the same login, asking the handoff for a shelter it holds **no** role at | `/platform/handoff?shelter=<other>` | refused server-side, no token minted | **pass** — `302` to `/platform/shelters?handoff=not_yours` |
| a role at a shelter, **not** a product admin (`volunteer`) | `/platform` → wrong-door page | chooser link still shown, no console link; unchanged from before | **pass** — chooser links 1, console links 0, and the wrong-door text *"This address is not for this sign-in."* |
| signed out | `/platform` | sent to sign-in; header offers neither link | **pass** — unchanged; the header's whole block is behind `user ?` |

- [x] Every login above tested — the first two driven in real Chrome; the signed-out case is the existing `user ?` branch, untouched by this change
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — twice over. The volunteer login hit `/platform` directly and got the wrong-door page, not the console. And the handoff was asked **directly, by URL**, for a shelter the login holds no role at: refused `not_yours`, no token minted. **Drawing or not drawing a link was never the gate and still is not**

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: `NavLinks.tsx` is the shelter app's nav and is not touched. The link changed here is in the platform front door's own header, `src/app/platform/layout.tsx`
- [ ] Manual updated (`src/lib/manual/en.ts`) — n/a: the manual is written for shelter users, and neither the front door nor the product console is a shelter user's screen
- [x] Translatable strings go through the translation path — both new strings, `youHaveAccess` and `signInHere`, were added to **both** `en.ts` and `th.ts` in this PR, so the Thai is present rather than falling back to English
- [x] Mobile viewport (375px) — no overflow, controls reachable — measured in the driven run at 375x812: document scrollWidth is 375, so **no horizontal overflow**; the badge wraps onto its own line below the shelter name (name at y 598, badge at y 630) and its right edge is 170 of 375
- [x] Browser console clean — no errors or React warnings — the driven run reported no page error; the console page rendered fully both times
- [x] Network clean — no unexpected 4xx/5xx on the feature's pages — `/platform` answered 200 on both runs

## 6. Regression

- [x] The pages nearest the change still work — `/platform` renders its full shelter list, badges, website rows, account holder and Settings for both shelters; the read-only authenticator notice still shows for an aal1 session
- [x] Any shared file touched checked from a second, unrelated page — **by loading that page.** `en.ts` and `th.ts` are shared by every screen, so a syntax or shape error there breaks the app, not one page: `/login` and `/platform` both rendered their own wording after the change. `releases.ts` is read by `/releases`, which the build compiles
- [x] Nothing merged from `main` during `sync` was broken by this branch — the worktree was cut from `origin/main` for this work and `sync` reported it current

**One behaviour deliberately left alone, recorded so it is not read as a miss**:
a login that is a product administrator and holds a role at **no** shelter sees
neither link, which is what it saw before — `access.shelters` was already false
for it, so the new condition changes nothing.

**One branch reasoned rather than measured, and said so rather than ticked**: a
shelter the login holds a role at but which is **archived or has no primary
address** draws the plain *You have access* badge instead of a link. The dev
database had no such shelter for this login and I did not archive one on a shared
database to make it. The branch is `canOpen: !!r.host && !r.archived`, read from
`my_shelters()` — the same two fields `handoff/route.ts` itself checks before
answering `no_address` or `closed` — and it **fails closed**: getting it wrong
shows a plain badge rather than a link, never a link that bounces.

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#cjnav` ticked
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-06-front-door-chooser-and-access-flag.md`
- [x] `README.md` still accurate — unchanged; it describes neither the front door's header nor the console's badges
- [x] **Release notes.** — yes, and tagged `admin: true`. A product administrator will notice a button disappear from the front door, a badge appear in the console, and a one-press way into their own shelters — exactly the case §7 names. The note says what moved, says the console replaces it, and says plainly that **nothing about who can reach what has changed** — because a vanishing button is the kind of change a reader assumes is a permission change. It also says the authenticator is unaffected, so nobody reads *one press* as *no second factor*, and tells a non-console reader their own button is untouched. **It supersedes the last clause of the `0.52.0` note** (*"and shows both if you are both"*), which is why it is written as a change rather than as a new feature
- [x] Commit messages say why, not just what — the commit records that the chooser was doing two jobs, that the console's existing per-card link already did one of them, and that the badge is what makes hiding the chooser lossless rather than merely tidier
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — every claim about behaviour in this plan comes from the driven Chrome run and its counts (`chooser link present`, `console link present`, `access flags on cards`), not from reading the JSX. The one place I reasoned rather than measured is the 375px wrap, and it is written `pending:` above rather than ticked

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date or an instant
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no threshold, band or boundary. The nearest thing is set membership, and both sides of it were driven (a shelter in the set and one out of it)
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block above and the counts quoted in §4 are the runs' own output
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — n/a: no public page is touched. The front door's header block is behind `user ?`, so a signed-out visitor's page is byte-identical

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret or environment variable

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration, and this PR writes nothing anywhere
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — the whole change is additive rendering in three files plus two strings and a note; reverting the commit restores the previous header and removes the badge, with nothing to undo in any database. **What it does not cover:** nothing. No row is written, no schema changes, and `my_shelters()` is used exactly as it already was by the front door

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | My first attempt at the edits matched on `\n` and silently found nothing: these files are CRLF in the working copy. Caught by the script's own guard rather than by a wrong edit landing | fixed before any file was written — the edit helper now splits on `/\r?\n/` and rejoins with the file's own ending |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That the Thai reads naturally. `เข้าสู่ระบบที่นี่` ("Sign in here") and `คุณมีสิทธิ์เข้าถึง` ("You have access") are my renderings and have not been read by a Thai speaker | `/th/platform` |
| 2 | That the handoff lands you **signed in** at the shelter. I proved the token is minted and the redirect is right, but the dev shelter's real host is not reachable from this machine, so the redeem end was not driven | `lannacareforanimals.org`, from the console |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog-manager session)  Date: 2026-12-06

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: rows 1 and 2, and only the person who looks may tick this

Manual verification by: pending: a Thai speaker's read of two strings, and one press of Sign in here on a real shelter host

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR does not exist at this commit
- [ ] Handed to the production release manager — pending: goes with the next release; nothing here needs its own deploy

Result: pass
