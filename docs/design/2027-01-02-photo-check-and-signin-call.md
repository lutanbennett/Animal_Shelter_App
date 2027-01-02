# Why signed-in photo checks are slow, and whether the per-picture sign-in call can go (#phstd t8, t6)

**Report only.** Nothing in the app, the database or `proxy.ts` has changed. Each part ends in options and a
recommendation; the choice is Lutan's. Plan 45 outcome this serves: *pages fast everywhere* (private photo pages
check access once, quickly).

Measured 2027-01-02 on **dev**, machine load 3 % CPU (Windows `LoadPercentage`), through
`node scripts/run-harness.mjs` (each figure is the mean of five calls after one warm-up, inside `begin … rollback`).
**Production is not measured here:** it is not reachable from a worktree and 0693 is not released yet. The production
half of t8 is the planner's, after the release; t8 is not done until then.

## Step zero

- `src/lib/supabase/proxy.ts:59` still calls `supabase.auth.getUser()` on every request the matcher lets through
  (`src/proxy.ts:129`: everything but `_next/static`, `_next/image`, `favicon.ico`), pictures included.
- `supabase/harness/0693_drive_access_timing.sql` still runs and reproduces the task's figures: new
  `drive_file_access_many()` as Admin **24.0 ms for 1 file, 77.9 ms for 100**; signed out 9.8 / 12.3 ms.

## t8: the signed-in photo check

### What costs the time

The check is `public_drive_files()` (22 public lists) first, then `can_see_drive_files()` (16 staff tables) on what
is left. I timed each source on its own, 100 real file ids (taken from `attachments`, as the 0693 harness does):

| Source | No access rules (table owner) | Admin | Signed out |
| --- | ---: | ---: | ---: |
| **`attachments`** (94 of the 100 ids live here) | **< 1 ms** | **54.4 ms** | n/a |
| `public_resident_cards` | 4.6 | 13.5 | 13.2 |
| `public_origin_media` | 3.6 | 3.7 | 3.6 |
| `public_recent_adoptions` | 2.5 | 3.4 | 3.5 |
| the other 29 sources together | ~14 | ~24 | ~15 |
| **sum of all 33** | **25.5** | **99.1** | **35.1** (public only) |

For 1 file the picture is flatter (Admin 37.9 ms in sum; `public_resident_cards` 7.4, `attachments` 5.2), because a
fixed few milliseconds per source dominate.

So **one table's access rule is more than half the signed-in cost at 100 files**, and the 22 public lists are a
steady ~25-35 ms floor shared by everyone.

### Why `attachments` is slow

Taking the rules away one at a time inside a rolled-back transaction (Admin, 100 ids):

| Variant | ms |
| --- | ---: |
| all rules | 57.1 |
| without `attachments_select_vet` | 51.1 |
| `attachments_select_perm` replaced by `true` | 1.9 |

Split by the kind of file (`owner_type`), the same 100 ids:

| owner_type | files | ms |
| --- | ---: | ---: |
| **`bill_inbox`** | **38** | **40.1** |
| every other kind (11 kinds, 1-13 files each) | 62 | 4.2-8.0 each |

The `bill_inbox` branch of `attachments_select_perm` calls `may_see_bill_card(owner_id)` **once per row**. It is a
`security definer` SQL function, so Postgres cannot fold it into the query: each call looks up the card and re-asks
`has_permission('bills.all')` and `current_shelter_id()` — about **1 ms per bill-inbox file**. Every other branch asks
`has_permission(...)` in a form Postgres computes once per query, which is why they cost ~4-5 ms flat however many
files there are.

### Options for t8

Every option keeps the two rules: nobody sees a photo they cannot see today, and *public* still wins (the public
lists are asked first and are untouched by A and B).

- **A. Ask the card question once, before the per-row call (recommended).** In the `bill_inbox` branch, write
  `(select has_permission('bills.all')) or may_see_bill_card(owner_id)` with the card test kept, so a login holding
  *Bills: all* never reaches the per-row call; and have `may_see_bill_card` take its shelter and permission answers
  as arguments computed once. **Saves:** up to ~40 ms of the 78 ms at 100 files on dev (bill-inbox files are 38 %
  of dev's attachments; production's mix must be measured). **Risk:** low, one policy branch; must be proved with an
  old-against-new harness over every attachment id, as 0693 was, and the shelter check must stay (the card's shelter
  must match). One migration.
- **B. Trim the public lists' floor.** `public_resident_cards` costs 13 ms at 100 files even for a stranger; it is a
  view, and asking its base column directly (as the other lists do) would save ~10 ms for everyone. **Risk:** the view
  is what defines *public* for resident cards; the replacement must return exactly the same ids. One migration.
- **C. Cache the answer per file for a short time in the app.** Saves the whole check on repeat views. **Risk:** a
  removed card or a newly private photo would still show for the cache's lifetime: this loosens *nobody sees what
  they cannot see today*. Not recommended.

**Recommendation: A, then B**, each its own small migration stream with an old-against-new harness; then re-measure on
production after 0693 is released.

## t6: the sign-in call on every picture

### What it costs

Measured from this PC against dev, an Admin session, 20 calls each:

| Check | median | p90 |
| --- | ---: | ---: |
| `auth.getUser()` (a round trip to Supabase) | **156.5 ms** | 200.9 ms |
| `auth.getClaims()` (checks the token's signature on our own server) | **0.8 ms** | 1.2 ms |

Dev's tokens are signed with an asymmetric key (ES256, with a key id; the public key is published at
`/auth/v1/.well-known/jwks.json`), so `getClaims()` needs no network after the key is fetched once. supabase-js
2.116.0, already installed, has it. **Production's signing key was not read** (not reachable from here); if it is
still the older shared secret, `getClaims()` falls back to a network call and saves nothing until the key is moved.

From the Pi and the Worker the round trip will differ from this PC's; the saving is of the same kind: one network call
per picture.

### How promptly a login is refused today, and under each option

What matters is *who refuses*:

- **An archived login** is refused by the **database**, not by `getUser()`. `archiveUser()`
  (`src/app/admin/security/actions.ts`) only sets `user_roles.archived_at`; it does not touch the Supabase login.
  `has_permission()` ignores archived rows, so the very next query returns nothing. This is **unchanged by every
  option below**: instantly refused.
- **A signed-out login** (or a revoked session) is where the options differ. `getUser()` asks Supabase, which knows
  the session has ended, so the proxy refuses at once. A signature check alone trusts the token until it expires
  (Supabase's default is one hour; production's setting was not read). **Note:** the database itself already trusts
  the token the same way — PostgREST checks only the signature — so a signed-out token can already read data directly
  until it expires; the proxy's `getUser()` only guards the pages.

### Options for t6

- **A. Signature check for pictures only, `getUser()` for pages (recommended).** Pictures (`/api/documents/…`, the
  photo routes) use `getClaims()`; every page keeps `getUser()`. **Saves:** ~150 ms per picture on dev (a gallery of
  20 is 20 round trips). **Refusal:** archived, instant (database). Signed out, pages instant; a picture the person
  already had open can still load until the token expires (at most the token lifetime), and only pictures that login
  could see anyway. **Risk:** small and bounded; the access check on the file itself still runs.
- **B. Signature check everywhere, plus a short revocation window.** `getClaims()` on every request, and `getUser()`
  only when the token is older than N minutes (say 5). **Saves:** nearly every round trip. **Refusal:** archived,
  instant; signed out, within N minutes for pages as well. **Risk:** a wider change to the one file every request passes
  through; the sign-in, expiry and `/login?error=expired` paths (`hadSession`) must all be re-proved.
- **C. Shorter token lifetime with A or B.** Lowering the token lifetime (a Supabase dashboard setting, Lutan's hands)
  shrinks the window in A and B. **Cost:** more refreshes. Optional.
- **D. Keep it as it is.** No risk, no saving.

**Recommendation: A**, after first reading production's signing key type (if it is the shared secret, moving it to an
asymmetric key is a dashboard step for Lutan and comes first). It saves the round trip where it is repeated most and
leaves pages exactly as prompt as today.

## What stays open

Both tasks stay open: **#phstd t8** (pick A/B/C; production measurement after 0693 is released, the planner's) and
**#phstd t6** (pick A/B/C/D). No change is made without Lutan's yes.
