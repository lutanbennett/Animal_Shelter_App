# 2026-12-06: the adopter account still exists (#adrec)

**Reading A is true.** A non-staff login with no role and no card can still sign in and submit updates on its own animals. Lutan's "anonymous submission" is the new `#adupd` form (2026-12-05), which needs no account but was added beside the account, not in place of it.

## What was read
- Code: `loadAdopterScope` is called by `src/app/login/actions.ts:54`, `src/lib/auth/complete-sign-in.ts:22`, `src/lib/supabase/proxy.ts` (lines 92, 185, 191), and the pages and actions in `src/app/adopter-update/`. A roleless login with a matching contact is sent to `/adopter-update`.
- Database (dev): `apply-migrations.mjs --status` says 492 applied, 0 pending, which includes `0357_adopter_resident_scope` and `0371_portal_scope_includes_foster` (`adopter_may_submit`). `check-hard-coded-security.mjs` before and after: `no coded security outside the Admin bypass`.
- Front door (`src/lib/auth/front-door.ts`): on the platform host no shelter resolves, so an adopter signing in there is bounced with `no_platform`. The route in is the shelter's own website; the account class is unchanged (see 2026-12-05-adopter-signposting-option-a.md).
- `scripts/check-portal-account.mjs` did not reach a verdict: its harness insert into `residents` fails (`null value in column "shelter_id"`, not-null since 0397). The proof script is stale, not the account. For the planner to file.

## What the records now say
CLAUDE.md, the registry entry and the 2026-11-13 decision each carry a dated confirmation. None is a removal or a rewrite.

## #adsgn option (b)
Still buildable. The portal it would invite people into exists and is wired to sign-in; (b) adds an invitation email and address capture in front of it.
