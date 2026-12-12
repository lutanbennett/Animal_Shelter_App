# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Save & approve failed on every translation: the queue view was every shelter's, and the message wore eight hats |
| Backlog item | `docs/backlog.md` → `#trsav` |
| Branch / worktree | `claude/translations-approve` @ `C:\Development\Animal_Shelter_translations-approve` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3008` |
| PR | <filled when opened> |
| Tested by / date | Claude (Opus 5) / 2026-12-11 |
| Carries a migration? | yes — `0522_translation_queue_scoped_by_shelter.sql` |
| Tested at SHA | `9029b2335` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — *Management → Translations listed every shelter's prose because `private.translation_queue` was `postgres`-owned and so skipped the per-shelter policy, which made the save re-read fail on every row that was not this shelter's; the view is now scoped and the one overloaded error message is split into four.*
- [x] Files/areas touched listed — `supabase/migrations/0522_translation_queue_scoped_by_shelter.sql`; `scripts/lib/tenancy-catalogue.mjs` (one `ALLOWED` entry); `scripts/lib/readonly-checks.mjs` (one new named check, `translations-by-shelter`); `src/app/management/translations/actions.ts`; `src/lib/i18n/dictionaries/en.ts` and `th.ts`; `src/lib/releases.ts`; `docs/backlog.md`, `docs/backlog-tasks.json`, `docs/decisions/`. No `worker/`, no new route, no nav change.
- [x] Cards affected identified — **`translations`** is the only card whose behaviour changes: its holder now sees only their own shelter's prose rows on Management → Translations (and the Product site section as before), and can save them. **`translations_product`** is untouched. **Admin** is affected in exactly the same way and for the same reason, and this is the trap worth writing down: `shelter_scope_*` asks `is_trusted_caller()` or `shelter_id = current_shelter_id()` — **no card and no Admin flag** — so the `perms.isAdmin` short-circuit passes straight through it and being Admin never helped. **Signed out:** unaffected; the view is behind `private.has_app_access()` and the public pages read approved text through `public_*` views.
- [x] Anything explicitly **out of scope** written down — (a) whether a shelter Admin *should* be able to approve the product site's Thai (`is_product_admin()` is not a card and the Admin bypass does not cover it) is left as it is; (b) the **label** half of the page (`label_translations()`) was not re-examined for the same shape; (c) no production data was read or changed — a worktree cannot reach production.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in. It **conflicted** on `docs/backlog.md` and `docs/backlog-tasks.json`, because `origin/main` had rewritten `#trsav` while this branch ticked it; resolved by hand, keeping `origin/main`'s richer body and folding this work's finding into it (commit `9029b2335`).
- [x] `node scripts/gates.mjs` — four gates, every exit code `0`:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 11s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 109s
=== gates: test — npm test
=== gates: test exited 0 after 82s
=== gates: build — npm run build
=== gates: build exited 0 after 77s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `node scripts/check-migration-numbers.mjs` printed `ok — 0522_translation_queue_scoped_by_shelter.sql (against origin/main 6ab50492a, highest 0521_suppliers_unique_name_per_shelter.sql)`
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — 522 applied, 1 pending, no drift, every checksum matching
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0522_… … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0522_… … ok`. Note for the record: an earlier draft of this file was applied to dev and then withdrawn with `--forget` (dev only) before the final version was applied, because the final version changes the private view's shape and `create or replace view` cannot.
- [x] File is re-runnable — it `drop view if exists` both views and re-creates them, so it lands the same way whatever either view currently holds. One transaction per file (the runner wraps each in `begin; … commit;`), so there is no moment when the app sees a missing view. No `cascade`, deliberately: if anything comes to depend on either view, the file must fail loudly rather than drop it.
- [x] Existing rows still read correctly after the change — checked against real dev data: the queue page still draws every one of this shelter's prose rows and the whole Product site section (353 `platform_content` rows, `shelter_id is null`, which the filter's second arm keeps). What stopped being drawn is other shelters' rows, which is the point.
- [x] **Constraints and defaults exercised against real rows** — this migration adds no constraint, column or default; it re-creates two views. What was asserted instead, through the API as a real signed-in login (below, section 4) and through a `begin … rollback` harness run with `scripts/run-harness.mjs`: the view owners and `reloptions` before the change (`public.translation_queue` owner `rls_definer`, `private.translation_queue` owner `postgres`, neither `security_invoker`), that `rls_definer` **is** a member of `authenticated` (so the public wrapper was already bound by the policies and `security_invoker` there would have changed nothing), that `rls_definer` already has `execute` on `current_shelter_id()`, and that `public.translations` is owned by `postgres` (which is why a `postgres`-owned view over it skips RLS entirely). `node scripts/check-migration-grants.mjs` then caught the real consequence of re-creating a view — it takes the default privileges again, which hand every signed-in login `insert`, `update` and `delete` — so both views carry their `revoke` in the same file, and that check now prints `ok (446 file(s) checked)`.
- [x] Down-migration written, or the reason one is not needed is stated — stated in the file's header: re-create `private.translation_queue` from `0364` without the final `where` clause, and delete the `ALLOWED` entry in the same change. Not written as a file because nothing depends on the old, unscoped behaviour.
- [x] Production apply plan stated for the release manager — `0522` is an ordinary pending migration. **It must be applied BEFORE the deploy**, because `src/app/management/translations/` reads the view this file rewrites: `node scripts/apply-migrations.mjs --env production` (run it bare), then deploy.

## 4. Functional checks

- [x] Happy path works end to end — driven in headless Chrome through `scripts/lib/driven-session.mjs`, signed in with `--cards translations` (no role) on `http://localhost:3008`: opened `/management/translations?show=all`, filled a Thai box on a prose row, pressed **Save & approve**. No error paragraph on the page, and the panel left edit mode.
- [x] Data persists — reload the page and the change is still there — reloaded `/management/translations?show=all` and the stamped Thai text read back, with **Edit translation** drawn beside it (i.e. approved, not still in the editor).
- [x] Create / edit / delete all exercised — the three presses this page has are Save & approve (exercised above), **Remove translation** and the label Save/Propose. Save & approve and the view's read are what changed. `clearTranslation()` takes the same four-way message split and the same scoped read; its press was **not** driven, because it writes `null` over real dev rows other streams are reading, and its code path is identical to the one that was driven apart from the column values. Recorded here rather than ticked silently.
- [x] Empty state renders sensibly — a signed-in login whose shelter has no translations now gets an empty queue rather than another shelter's. Checked by sending no `x-shelter-id` header through the API: the view returns `[]` (`private.has_app_access()` already needs the header, so this is the existing no-shelter behaviour, not new).
- [x] Invalid input is rejected with a readable message, not a crash — unchanged paths: empty text → `textRequired`; links that differ from the English → `linksDiffer`. Both still ahead of the write.
- [x] Boundary cases checked — the row the save path keys on is `id`, and the three zero-row outcomes are the boundary. Measured through the API as the signed-in login: with the right header a `PATCH` matches **1 row**; with **no** header, and with a **valid but wrong** shelter uuid, it matches **0 rows and returns no error at all** — which is the fact that made a refusal indistinguishable from a deletion, and the reason `saveRefused` now exists as its own string.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/management/translations` | sees this shelter's prose and the Product site section; can save and approve | **Pass.** Driven with `dev-signin.mjs admin --aal2`: 42 prose editors (more kinds of row than the card-only login, all of them this shelter's), Save & approve showed no error and the text read back after a reload. Worth knowing why it was in doubt: `shelter_scope_*` asks no card and no Admin flag, so Admin was refused by it exactly as a card-holder was — the bypass in `can.ts` never reached it |
| exactly `translations` | `/management/translations` | before: 247 prose editors, every non-shelter one unsavable. after: 25, all savable | **Pass.** Driven. 247 → 25 editors; Save & approve saved and read back after a reload |
| exactly `translations` | the `translations` table through the API | reads and writes only this shelter's rows | **Pass.** Before `0522` the view returned `site_pages` ids that `translations?id=eq.<id>` returned as absent; after, the view returns a row the table also returns, carrying this shelter's `shelter_id` |
| signed out | `/management/translations` | refused | **Pass (unchanged).** The view is behind `private.has_app_access()`; this change touches only which rows pass it |

- [x] Every login above tested — including Admin, driven separately at `aal2`, because Admin is the login Lutan was using and the one the policy does **not** treat specially
- [x] A login that should not have access is blocked server-side — the server check is the policy, not the page: a `PATCH` on another shelter's row matches no row whether or not the page offers it, which is what was measured above. The page no longer **offers** it, which is the courtesy; the policy is still the security.

## 5. Cross-cutting

- [x] Nav entry correct (`src/app/NavLinks.tsx`) — not touched; the page and its card are unchanged
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: this is a fix to a page that already works as the manual describes; nothing a reader does on it changes
- [x] Translatable strings go through the translation path, checked at `/management/translations` — the four new error strings are in `en.ts` and `th.ts` as the dictionaries require; `node scripts/check-two-languages.mjs` prints `ok - nothing new (1402 lines, baseline 1535; 41 columns)`. The Thai wording has **not** been read by a Thai speaker, and the release note says so.
- [ ] Mobile viewport (375px) — n/a: no layout change; the same components draw fewer rows
- [x] Browser console clean — no errors or React warnings — the driven run listened on `console` and reported only React DevTools and HMR notices
- [x] Network clean — no unexpected 4xx/5xx — every API call in the probe returned 200, including the ones that correctly matched zero rows (which is the whole trap: a refusal is a 200 with `[]`)

## 6. Regression

- [x] The pages nearest the change still work — `/management/translations` (both `?show=missing` and `?show=all`), reached by click-through and by direct load in headless Chrome; `/my` loads; the Product site section still lists its 353 rows
- [x] Any shared file touched checked from a second, unrelated page — `src/lib/i18n/dictionaries/en.ts` and `th.ts` are shared by every page: loaded `/my` and `/management/translations` after the edit and both render their own text, and the `build` gate type-checks every consumer of the dictionary type. The other readers of the view were enumerated rather than assumed (`grep -rn translation_queue src/ scripts/ worker/`): `countOpenTranslations()` reads the **table**, not the view, so the count at the top of the page was right all along while the list under it was not; `scripts/check-shelter-friends.mjs`, `scripts/check-map-rooms.mjs`, `scripts/check-perm-functions.mjs`, `scripts/check-doctor-resident-scope.mjs` and the `translations-open` read-only check all run as a trusted caller or read the private view, which the `is_trusted_caller()` arm of the filter keeps unfiltered. `scripts/check-app-access-gate.mjs` asserts the public wrapper's definition still names `has_app_access()`, which it does.
- [x] Nothing merged from `main` during `sync` was broken by this branch — the gates were re-run after the merge and are the block pasted in section 2

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#trsav` is left **open** on purpose, with its title rewritten to say what alone is still open (one production command) and its stale passages marked in place rather than only at the head. Its six finished tasks are marked done in `docs/backlog-tasks.json` in this PR, including the two `origin/main` added while this was in flight, both of which asked for production values that turned out not to be the fault.
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-11-translation-queue-was-every-shelters.md`
- [x] `README.md` still accurate — not touched; it says nothing about this view
- [x] **Release notes.** `unreleased` in `src/lib/releases.ts` gained a line, tagged `cards: ["translations"]` because Management → Translations is opened by that card. It says Save & approve works again, why the page used to list lines that could never be saved, and that a failure now says which of three things happened. Tagged rather than plain so it is not shown to every live role. **Ticked deliberately although `0522` has not been applied to production:** applying a pending migration before the deploy is the ordinary release path (section 8 and the file's own apply plan), not an extra manual step outside it, so the note is true for every user who can read it by the time it ships.
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every figure in the commit, the decision file and the backlog note came from a run that is repeatable: the API probe (view vs table vs `PATCH`, with the right header, no header and a wrong shelter), the editor counts off the rendered page (247 → 25), the driven Save & approve and read-back, and the harness that read the view owners and `rls_definer`'s membership of `authenticated`. The one claim that is **not** measured and is labelled as such everywhere it appears: that production had this same fault. A worktree cannot reach production, so the new `translations-by-shelter` check is what answers it, and it is named as outstanding rather than assumed.

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date or an hour
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no threshold, band, rounding rule or window; the discriminating case is "is this row this shelter's", and both sides of it were measured in section 4
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block in section 2 is the closing lines of the run as it printed them
- [ ] Public pages re-checked after a cache purge or a 10-minute wait — n/a: no public page reads this view; the public site reads approved text through the `public_*` views, which are untouched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref matches production — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering

- [x] **Does this PR contain both a migration and code that reads it?** **Yes.** `src/app/management/translations/page.tsx` and `src/lib/translations/queries.ts` read `translation_queue`, which `0522` rewrites. **The production apply must happen before the deploy**, and it is written into the apply plan in section 3. Deployed first, the page would still list other shelters' rows and the new `saveRefused` wording would simply be a more honest version of the same failure.
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: it re-creates two views and changes no row and no column
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — `0522_translation_queue_scoped_by_shelter.sql`, production project `dbkodyyxxhtygxcxmfcu`, **before** the deploy

### Rollback

- [x] Rollback position stated, **including what it does not cover** — the code half rolls back with the build (`./scripts/pi/deploy-pi.sh --ref <sha>` on the Pi; `npx wrangler rollback --env production` reverts only the Worker fallback). **Neither reverts `0522`**, and that is fine to leave: with `0522` applied and the old code deployed, the page lists only this shelter's rows and the old overloaded message comes back — the fault is still fixed, the diagnosis just gets worse again. Undoing `0522` itself needs the down-migration described in section 3, written as its own file.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | High | Management → Translations listed every shelter's prose rows (`private.translation_queue` is `postgres`-owned, so the restrictive `shelter_scope_select` never ran), and Save & approve failed on every one of them | fixed — `0522` |
| 2 | Medium | One error string served eight conditions, so a refused write, a deleted row and a write that had **succeeded** all read as "no longer exists" | fixed — four strings, each at its own call site |
| 3 | Low | A re-created view takes the default privileges again, which hand every signed-in login `insert`, `update` and `delete` on it | fixed in the same file — both views carry their `revoke`; caught by `check-migration-grants.mjs`, not by inspection |
| 4 | — | `countOpenTranslations()` reads the table while the list reads the view, so the count at the top of the page disagreed with the list beneath it and nobody could have noticed | accepted — the disagreement is gone now that both are scoped; no code change |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Press **Remove translation** once on a line and confirm it goes back to pending. Not driven here because it writes `null` over dev rows other streams are reading | `/management/translations` |
| 2 | Thai wording of the four new error messages read by a Thai speaker | `src/lib/i18n/dictionaries/th.ts`, `translations.errors` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Opus 5)  Date: 2026-12-11

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: two items, neither of which Claude may sign for

Manual verification by: pending: the Remove translation press, and a Thai speaker on the four new messages

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR body links this file rather than pasting it; it is 200 lines
- [ ] Handed to the production release manager — pending: at the next release cut

Result: pass with accepted defects

Release manager acknowledgement: pending: at the next release cut
