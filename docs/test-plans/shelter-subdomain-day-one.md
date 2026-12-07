# Feature test plan: every shelter gets a platform subdomain, and tags carry it

## Header

| | |
|---|---|
| Feature | Platform subdomain per shelter; tag links and share links separated |
| Backlog item | `docs/backlog.md` → `#hredr` |
| Branch / worktree | `claude/shelter-subdomain-day-one` @ `C:\Development\Animal_Shelter_shelter-subdomain-day-one` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3013` |
| PR | this branch's PR |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | yes |
| Tested at SHA | 7a00706e2 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: every shelter is born with `<key>.<platform domain>`, tags carry it, a held host is refused to every other shelter, and share links carry the shelter's own address
- [x] Files/areas touched listed: `0502`, `src/lib/tags/`, `src/proxy.ts`, `src/app/api/shelter-ping/`, resident and enclosure pages, `src/app/platform/actions.ts`, dictionaries, registries, `eslint.config.mjs`
- [x] Cards affected identified: any card that opens a resident or enclosure page now sees a second link; product-admin console messages change; the signed-out public is forwarded on a scan
- [x] Anything explicitly out of scope written down: DNS records, production deploy, public site content, already-printed tags

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged (one conflict in `releases.ts`, both lines kept)
- [x] `node scripts/gates.mjs` ends clean

```
=== gates: typecheck exited 0 after 37s
=== gates: lint exited 0 after 76s
=== gates: test exited 0 after 43s
=== gates: build exited 0 after 102s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0502; 0501 was taken on main mid-stream)
- [x] `apply-migrations.mjs --status` reviewed
- [x] `apply-migrations.mjs --dry-run` reviewed (run under the earlier name, same SQL)
- [x] Applied to dev and recorded in `schema_migrations`; the row under its earlier 0501 name removed with `--forget`
- [x] File is re-runnable (applied twice on dev, under both names)
- [x] Existing rows still read correctly: the dev shelter keeps its primary address and gained its platform host
- [x] Constraints exercised in rolled-back harnesses (`supabase/harness/0502_shelter_hosts*.sql`): born with an address, held host refused naming the first shelter, own address takes primary, platform address not removable, trial-to-trial transfer, sandpit create and retire still work
- [x] Down-migration: the header says how to undo it
- [x] Production apply plan: apply `0502` to production before that release's deploy; the deploy attaches the new hosts

## 4. Functional checks

- [x] Happy path end to end on the test site: a scan of the platform host's `/r/` and `/e/` lands on `test.lannacare.org` with path and query intact
- [x] Data persists (harness reads back; live hosts answer after deploy)
- [x] Create / edit / delete: create, map and unmap through the console functions in the harness
- [ ] Empty state renders sensibly — n/a: with no platform host the code falls back to the previous address, covered by the unit tests, and there is no new list
- [x] Invalid input rejected readably: held host and kept address have their own sentences (database codes proved; sentences typechecked)
- [x] Boundary cases: unit tests for rename, unmarked host, no platform domain, wrong shelter, non-JSON answer, unreachable host

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | resident and enclosure pages | two links, different hosts | as expected (driven on dev) |
| signed out | `/api/shelter-ping` | the shelter id of that host only | as expected (curl on test) |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: no new gated page or action; the console functions keep their product-administrator and aal2 checks

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe the link fields' addresses
- [x] Translatable strings are in both `en.ts` and `th.ts`
- [ ] Mobile viewport (375px) — pending: look at the second link field on a phone
- [ ] Browser console clean — n/a: server-side change plus one repeat of an existing component
- [x] Network clean: the test-site requests answered 200 or the intended 307

## 6. Regression

- [x] Nearest pages checked: resident page, enclosure page, the sign-in redirect on the app address
- [x] Shared file `proxy.ts` checked from an unrelated page (`/residents` on both test hosts still redirects to sign-in)
- [x] Nothing merged from `main` was broken (gates after the merge)

## 7. Documentation

- [x] Backlog item ticked
- [x] Decision file added: `docs/decisions/2026-12-07-shelter-subdomain-day-one.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased` for the second link
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [x] Deployed to test (Worker and Pi, from this branch)
- [x] Smoke-tested on `test.lannacare.org`: forwarding and ping
- [ ] Timezone-sensitive behaviour — n/a: nothing derives a date
- [x] Boundary assertions cover both sides: forwards only from a platform host, and only when the address answers with this shelter
- [x] Evidence pasted is actual output
- [ ] Public pages re-checked after a cache purge — deferred: release manager
- [ ] Production Supabase ref line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] New secrets exist in production — n/a: no new variable
- [x] Migration and its reader are both in this PR: apply before deploy
- [ ] Production dry-run — deferred: release manager
- [ ] Fresh backup — n/a: additive only
- [x] Apply plan stated in section 3
- [x] Rollback: redeploy the previous build; `0502` may stay (old code ignores it), though new shelters would still be given the extra host

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | high | Forwarding in the page ran after the sign-in gate, so a closed website stopped a scan on the platform host | fixed (moved to the proxy) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The two link fields read well and fit | a resident page on a phone |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [ ] The manual list above is empty, or every item was checked by a person — pending: the phone look

Manual verification by: pending: the second link field on a phone

### Result

- [x] Open defects are fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at release time

Result: pass

Release manager acknowledgement: pending: at release time
