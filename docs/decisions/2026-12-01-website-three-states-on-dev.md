# A shelter's three website states, proved end to end on dev (#wbopn)

Date: 2026-12-01. Stream `website-lock-proof`.

## Step zero

The console control (`setShelterSite`, `src/app/platform/actions.ts`; `product_admin_set_shelter_site`, 0436) shipped
in #1874, and the floor sentence on screen shipped 2026-11-25 (`2026-11-25-website-lock-truth.md`: the Summary and
Website tab say "open. Visitors see it locked: the deployment keeps every website locked" when the floor is more
closed). Nothing was rebuilt. What was still open: the end-to-end drive of the three states, plain words, and which
domain shape onboarding offers first.

## The rule, as proved

A request's state is the more closed of the deployment floor (`PUBLIC_SITE`, unset = open) and the shelter's own
`shelters.public_site`, which the Worker reads with the host (`resolve_shelter_site`, 0426) and forwards as
`x-public-site` (`publicSiteStateFor`, `src/lib/public-site.ts`). The floor can only close a shelter further.

- **The item said "prove it on test". That cannot work:** test's floor is `off`, the most closed state, so every
  shelter there is off whatever its column says. **Dev is the only floor that stands aside** (unset, so open).
- Measured on dev, signed-out visitor on the shelter's address: `locked` gives `/` = the construction page and
  `/adopt` = 307 to `/login`; `open` gives the website on both; `off` gives the signed-out visitor exactly what
  `locked` does, and **also** sends a signed-in login to `/no-access` (or the app) instead of the website, where
  `locked` still shows signed-in staff the website.

## How a visitor "arrives on a host" on dev

`next dev` has no Worker in front of it, so a Host header alone does nothing. **The proof calls the Worker's own
lookup** (`resolveShelterSite` in `worker/shelter.mjs`, against the dev database) for the shelter's address, builds
the two headers exactly as `withShelter` does, and sends that request to `next dev`. So the chain address →
`shelter_hosts` row → `shelters.public_site` → the page is all real code and real rows. The Worker's one-minute
cache is skipped by asking with a later clock, which is the only thing that differs from Cloudflare.

**What a real host would add, and is not proved here:** Cloudflare routing the hostname to the Worker (DNS, the
custom domain and its certificate). That is runbook Step 2's *Attach now*, rehearsed on test 2026-11-29, and for
an own domain the shelter's nameserver change (part A, not rehearsed). Nothing about it is this item's code.

## The proof

`node scripts/prove-website-states.mjs --port <port>` (dev only). As a product administrator in the console it
creates a shelter (born `locked`, read back), adds it an address, then presses Open, Switch off and Lock; after
each press it reloads the console and reads its words back, and reads the visitor's result as above. 22 checks,
all passed 2026-12-01. It cleans up the address and the shelter.

**It does not use the shared `dev-signin-admin` login.** Two runs were signed out mid-way while sibling streams
used that login; the script instead signs in a login keyed to its own port (one harmless card, `view_residents`),
adds it to `product_admins` for the run and removes it at the end. Signed-in visits go through the browser's own
request context, because a separate `fetch` with copied cookies refreshes the session and rotates the refresh token
out from under the browser.

## Wording

The console's state words were the column values (`open`, `locked (staff only)`, `off`). They now read
**open to visitors / under construction (only signed-in staff can see it) / switched off (nobody can see it)**,
in both dictionaries; the floor sentences reuse them. The buttons keep their verbs (Open / Lock / Switch the
website off), and the help line ties each verb to its plain state.

## Which domain shape first

The `cooperjaidee.org` sub-host: it needs nothing from the shelter, so the site exists (locked) on day one. An own
domain is a support conversation and is added later as a second host. Written into
`docs/shelter-onboarding-runbook.md` Step 2, where an onboarding reader looks.
