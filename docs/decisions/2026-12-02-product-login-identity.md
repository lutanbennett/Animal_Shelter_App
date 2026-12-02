# The product host's sign-in carries the product's identity (#cjlgn)

**Date:** 2026-12-02 · **Stream:** `claude/product-login-identity` · **No migration, no auth-provider change.**

## Defect, in one testable sentence

A request that names no shelter (the product host) was answered with Lanna's name and Lanna's static logo, for two
reasons that both have to be removed: the host's `shelter_hosts.shelter_id` pointed at Lanna (data), and
`shelterNames()` answered `DEFAULT_SHELTER_NAMES` (Lanna) whenever no shelter was on the request (code). Detaching the
host alone leaves the code reason, which is why test's NULL-shelter host still said "Lanna Care for Animals".

## Step zero: the dev `shelter_hosts` rows, read 2026-12-02

| host | `shelter_id` before | after |
|---|---|---|
| `cooperjaidee.org` | Lanna's (`ab3ecaac…`) | NULL |
| `www.cooperjaidee.org` | Lanna's | NULL |
| `cooperjaidee-test.lannacare.org` | NULL | NULL (already the shape) |
| `test.lannacare.org` | Lanna's, primary | unchanged (a customer's own host) |

The brief named three rows; the dev table also held `www.cooperjaidee.org`, detached the same way. Both detached rows
were non-primary, so `shelter_hosts_primary_has_shelter` (0428) is satisfied. Done as a service-role update on dev;
nothing deleted. This is **dev's** mapping, not production's.

## The two halves

1. **Data:** the product host belongs to nobody (NULL), as `cooperjaidee-test.lannacare.org` already did.
2. **Code (widen, never narrow):** `shelterNames()` answers the new `PRODUCT_NAMES` (`CooperJaidee`, one word) when the
   request names no shelter. A call with no request scope at all (cron, scripts) still gets `DEFAULT_SHELTER_NAMES`, so
   `#g5z6q`'s cron rule is untouched; no caller was added, so the reviewed-caller list is unchanged. The sign-in pages
   (`/login`, `/login/forgot`, `/login/request`) take their logo from `loginLogo()`: the product's
   `/cooper-jaidee-icon.svg` with no shelter, the shelter's logo otherwise.

## Proof, both directions (headless Chrome + curl on port 3026, dev server restarted per shelter)

| `DEV_SHELTER_ID` | `/login` heading | logo |
|---|---|---|
| unset (the product host's condition) | **CooperJaidee** (tab title too) | `/cooper-jaidee-icon.svg` |
| Lanna | Lanna Care for Animals | `/lca-logo.jpg` |
| `test-shelter-2` (has a short name) | Test Shelter 2 | `/lca-logo.jpg` |

`/login/forgot` and `/login/request` showed the product logo and tab title with no shelter. `next dev` takes the shelter
from `DEV_SHELTER_ID`, not the host, so the **host row** half is proved by re-reading the table, not by a page.

## Other `PLATFORM_KEEPS` pages

`/login` family fixed. `/privacy`, `/th/platform/*` and `/admin/security/verify` read their name through
`shelterNames()` (root layout title and header) so now follow the same rule; the privacy page's own text was not read
line by line. For the planner to file: (a) `namesFromRow` still falls back **per field** to Lanna for a real shelter
whose `display_name` is null (several dev shelters); (b) `/lca-logo*` assets are static for every shelter's header.

## Production hand-over (not read, not pressed by this stream)

1. Run `node scripts/check-deployed-hosts.mjs --env production` and confirm the four deployed hosts.
2. In the production console's host list (or by a read-only query of `shelter_hosts`) read the `shelter_id` of
   `cooperjaidee.org` and `www.cooperjaidee.org`. Expect Lanna's.
3. Detach both (set `shelter_id` NULL, non-primary rows only) through the product console, never by editing the auth
   provider. 4. After a release ships this code, `curl https://cooperjaidee.org/login` should show `CooperJaidee`;
`lannacareforanimals.org/login` must still show Lanna Care for Animals. **Until 2–4 are done, production is unchanged.**

## `#plsso`

Not edited or ticked. Its remaining save is unaffected; this removes the customer name from the product's sign-in.
