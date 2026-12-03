# The product host belongs to nobody again — and why the console press was the wrong instrument

**2026-12-03, `#cjlgn`, migration `0474`.**

## What was measured

Production's `shelter_hosts`, read live through the Management API with a left join to `shelters` —
the question `#cjlgn` had carried as *"production's own `shelter_hosts` mapping was not read"* since it
was filed:

```
cooperjaidee.org            -> lanna      (Lanna Care for Animals)
www.cooperjaidee.org        -> lanna
lannacareforanimals.org     -> lanna      (primary)
www.lannacareforanimals.org -> lanna
trial-1.cooperjaidee.org    -> trial-1
```

Five rows, **none with a null `shelter_id`**. So the product host is owned by a customer in the data,
and `cooperjaidee.org/login` is headed with that customer's name. Dev's two front-door rows are
already null; production is the only database still wrong.

**No script in the repo could answer this**, which is why it stayed open. `check-deployed-hosts.mjs`
selects `host` alone, so it reports that a row exists and not whose it is. `set-primary-hosts.mjs`
inner-joins through to `shelters`, so a null row never appears at all and cannot be told apart from an
absent one. `check-null-shelter-id.mjs` checks the schema's objects, not these rows.

## How the rows came to point at Lanna

Not neglect — three migrations, each reasonable on its own:

1. **`0382`** inserted `cooperjaidee.org` and `www.cooperjaidee.org` with `shelter_id` null **on
   purpose**. Its own header: *"'No shelter' is an EXPLICIT row with shelter_id null (the platform
   front door)"*.
2. **`0390`** swept every null `shelter_id` in the database and stamped Lanna over it, front-door rows
   included, and gave the column a `current_shelter_id()` default.
3. **`0397`** then set `not null` on every `shelter_id` column.

**`0448`** (2026-11-27) dropped the `not null` and the default back off this one table, and says in its
own header that it **deliberately did not re-null these two rows**, because that stream could not read
production and would not change which shelter header the live apex sends on a guess. This migration is
that recorded finding's other half.

## Why a migration and not the console press

The item was tagged `waiting:lutan` for a press in the product console. **That press would have done
the wrong thing**, and this is the part worth not re-deriving.

`product_admin_unmap_host` (`0414`, re-cut by `0421`) runs:

```sql
delete from public.shelter_hosts where host = v_host and shelter_id is not null;
```

It **deletes the row** rather than emptying it, and by its own comment refuses to touch a null one —
*"the platform front-door rows (null) are never removable from here"*. So there is no console press
that produces the state we want, and the one that exists produces a different one: `cooperjaidee.org`
becomes a deployed host with **no row at all**, which is precisely what
`scripts/check-deployed-hosts.mjs --env production` exists to fail (`#hostx`).

**The trap is that the page would have looked fixed.** `namesFromRow()`
(`src/lib/shelter-names-default.ts`, PR #2001) answers `PRODUCT_NAMES` for a null row *and* for an
address nobody registered, so the heading reads `CooperJaidee` either way. The heading would be right,
the deploy check would go red, and nothing on screen would connect the two.

The state to reach is the one `cooperjaidee-test.lannacare.org` already has: **the row exists, with no
shelter.** Only an `update` gets there.

## What the harness proved, and two constraints found on the way

`0474` was exercised against dev's real rows inside one transaction that always rolls back — dev's
rows are already null, so applying it there proves nothing, and the harness sets them to Lanna first
to recreate production's shape. Five assertions, all passing, and the rollback was proved by reading
the two rows back afterwards:

1. Both front-door rows end with no shelter.
2. **Both rows still exist** — the assertion that distinguishes this from the console press.
3. Lanna keeps her own addresses, so nothing about shelter sign-in moves.
4. A second run touches 0 rows.
5. The primary guard stops with its own readable message rather than a constraint error.

**Assertion 5 took two attempts, and the reason is reassuring.** Flagging a front-door host primary
for Lanna first hits `shelter_hosts_one_primary` (one primary per shelter), and only after clearing
every one of Lanna's primaries can the guarded state be reached at all. So the state `0474` guards
against is already two constraints away — `shelter_hosts_primary_has_shelter` (`0428`,
`not is_primary or shelter_id is not null`) being the second. The guard stays anyway: it costs four
lines and turns a check-constraint error into a sentence that says what to do.

## One thing read rather than driven

`#plsso` recorded that on test `/admin/security/verify` redirects to `/login` **because** the product
host has a null `shelter_id`. If that were so, nulling production's apex would cost a product
administrator their second step — and with Google the only way into production, that matters.

**Reading the page says otherwise.** `src/app/admin/security/verify/page.tsx` redirects to `/login` in
exactly one case: there is no signed-in user. A signed-in product administrator with no shelter falls
through `hasAdminRole()` being false to `isProductAdmin()`, is served the page, and is sent on to
`/platform` rather than `/admin/security`. The more likely cause of that observation is the one the
same item records two sentences earlier: a replayed `dev-signin` snippet whose refresh token had
already been spent returns the login page with a 200.

**This is a code read, not a driven proof**, and it is listed for manual verification rather than
ticked. It cannot be driven on dev, because `next dev` sends `DEV_SHELTER_ID` as the shelter header
and never exercises the host-resolved null path.

## Not this change

- **What the product host's `/login` should say** is already answered by PR #2001 — the product name,
  with the product logo.
- **Lanna's own `short_name`** (`"LCA"` stored, `#shnm8`) is not touched here.
- **`trial-1.cooperjaidee.org`** points at `trial-1`, correctly, and its names are `"Trial 1"` rather
  than sample branding — which is what `#trlbr` already records as kept until renamed in the console.
