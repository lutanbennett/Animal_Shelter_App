# Writes on the product front door: `holds_app_role()` and `write_requests` with no shelter (#pfwrt, `0450`)

## The fault

On the product front door (`cooperjaidee-test.lannacare.org`) every write failed with
`claim_write_request: this login is not in the app`, for everyone. `runWriteAction` claims a request id
before any write, and `claim_write_request()` refuses unless `holds_app_role()` is true.

## The mechanism, re-measured on dev 2026-11-29

- `holds_app_role()`, `claim_write_request()`, `is_admin()`, `has_permission()` and `my_permissions()` are owned
  by `rls_definer` (`rolbypassrls` false). `user_roles`/`roles` are owned by `postgres`.
- `shelter_scope_select` on `user_roles` and `roles` is restrictive: `is_trusted_caller() OR shelter_id = current_shelter_id()`,
  **`TO anon, authenticated`**.
- **The brief's diagnosis was right in outcome, but the hinge is one step further:** the policies reach the definer
  because **`rls_definer` is a member of `authenticated`** (`0375:26`). That is deliberate: `0375` says "a later restrictive
  tenant policy still will" apply inside definer code. So the per-shelter scope inside definers is the design, not an accident.
- Reproduced with `role=authenticated` claims: `holds_app_role()` is false with no shelter, true with Lanna's header.
- **A second layer the diagnosis did not know about**, found by the harness once the first was fixed:
  `write_requests.shelter_id` was `NOT NULL` (default `current_shelter_id()`), and the claim's `insert ... on conflict`
  must also pass the shelter SELECT policy. So a front-door claim row could not exist at all.

## The choice: shape (a), narrowed

The item offered (a) make `holds_app_role()` not shelter-scoped, or (b) teach the claim gate the platform host.

**Chosen: (a), but only when there is no shelter.** With a shelter in context `holds_app_role()` is byte-for-byte the old
answer. With none, it asks `private.holds_any_app_role()`: owned by `postgres` (the only way past a restrictive policy),
in the unexposed `private` schema, executable by `rls_definer` alone, no argument, reads only `auth.uid()`'s rows, returns one
boolean.

Why not (b): the app does not know "the platform host" inside the database, only the missing header, so (b) would put a
host rule in SQL or a bypass in `runWriteAction`. Both are wider than (a).

Why not the broad (a) (re-own `holds_app_role()` to `postgres`, or drop `rls_definer`'s membership of `authenticated`):
the first would make a login with a role only in shelter A "in the app" on shelter B's host; the second would un-scope
every definer function in the database.

**What (a) stops protecting:** on a host with no shelter, a login with a live role in *some* shelter may claim a
write-request id. That grants nothing: every write behind the claim still asks `has_permission()`/`is_admin()` (still
shelter-scoped, so false with no shelter) or `is_product_admin()`.

**`write_requests`:** `shelter_id` is nullable, as `0448` made `shelter_hosts`'. The three restrictive policies gain one arm:
a null-shelter row is visible only to its own login and only while no shelter is in context. anon and authenticated hold
no table rights on `write_requests`; only the two definer functions reach it, and both scope by `auth.uid()`.
`scripts/check-null-shelter-id.mjs` now lists both tables as null-by-design (it was already `NOT CLEAN` on dev for
`shelter_hosts`' front-door row).

## `is_admin()` and `has_permission()`: same shape, not a hole

Both are `rls_definer`-owned and also read nothing with no shelter, so on the front door they answer false. **That is
correct**: shelter Admin and shelter cards are per-shelter powers, and the front door is no shelter. The console's own
writes are gated by `is_product_admin()`, which reads `product_admins` (no `shelter_id`), and the dev proof below shows it
answering true with no shelter. Recorded, not changed.

## Proof

- `supabase/harness/front_door_writes.sql` (claims `role=authenticated`, `set local role authenticated`; it checks
  `is_trusted_caller()` is false before asserting anything): fails `1 FAIL` before `0450`, `ALL PASS` after, asserting that the
  front door claims a write; with no shelter `user_roles`, `roles` and `residents` show 0 rows and `is_admin()` is false;
  on Lanna only Lanna rows show (and Lanna residents do show, so the check is not empty); the answer stays per shelter in both
  directions (Lanna Admin on test-shelter-2, test-shelter-2-only login on Lanna); the helper is not callable by `authenticated`.
- Driven in headless Chrome on `next dev` with `DEV_SHELTER_ID=""` and `PLATFORM_HOST=localhost`: a product administrator at
  aal2 added a line on `/platform/content`. The `platform_content` row and a `write_requests` row (`productContent.save`,
  `shelter_id` null, completed, ok) were read back. Both were removed afterwards, and so was the temporary `product_admins` row.

## Test needs no deploy

Test's database **is** dev (`deploy.mjs --env test --plan`: `Supabase project qxkmhwybjggxvsfxsxbd`), and `0450` is applied
there. This PR changes no app code (`src/`, `worker/`), so test's Worker and Pi already run everything the fix needs. A
deploy would ship nothing. The press on `cooperjaidee-test.lannacare.org`, with the real Google sign-in and authenticator,
is `#pltst` G7's and belongs to a person.
