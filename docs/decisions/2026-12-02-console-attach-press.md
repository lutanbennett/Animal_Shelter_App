# The Attach press made on the deployed test console, and the two-step production requirement (#nodep)

**Date:** 2026-12-02 · **Branch:** `claude/console-attach-press` · **No migration, no deploy, nothing run against production.**

## How a product-administrator session on the deployed test console was got

Test reads the dev Supabase project, so a login `scripts/dev-signin.mjs` makes exists in the database test reads. **It worked:** the
script's session cookie (`--cards website_photos --aal2 --port 3022 --label press3022`) was loaded, by `playwright-core`, for
`cooperjaidee-test.lannacare.org` instead of `localhost`, and `/platform` drew the shelter list there. The step-up is a claim
GoTrue mints, so nothing about it is tied to `localhost`.

The one extra step: that disposable login had to be on `product_admins`. `scripts/add-product-admin.mjs` (dev database, no
`--env`) was **refused by the auto-mode classifier** when Claude ran it, as a privilege grant nobody had authorised, so Lutan ran
the one command himself. **Remove the row afterwards** (below).

## What the press did

On the test console, shelter *Enquiry Proof Shelter* (the one the 2026-11-29 press also used; it had no address), Website tab:
added `press3022.lannacare.org`, pressed **Attach now**. Read back from outside the app, by `HEAD https://press3022.lannacare.org/`:
**HTTP 200** on the first try. So the button, the server action, the Cloudflare call **and the Pi's environment** (the Pi serves
those pages) all carry the token: this is the test press, not a local one.

**Why that address was the safe choice.** A subdomain of `lannacare.org`, a zone the account holds; none of the four live, test
and UAT addresses; one row on a disposable shelter. An RFC 2606 name (`.invalid`, `.test`) cannot serve: Cloudflare refuses a zone
it does not hold, and the Attach path does **not** skip reserved names (only `deploy.mjs` does, #a5qfb), so a real name was needed.

## Cleaned up

Pressed **Remove** on the same row: it unmaps the address and detaches it at Cloudflare. The row no longer appears on the console and
the address now answers **530** (no Worker behind it). The login's `product_admins` row and the login itself are left for Lutan's
`add-product-admin.mjs --remove` and a card-scoped `dev-signin.mjs --remove --cards website_photos --port 3022` (never a bare `--remove`).

One thing seen and not fixed: the console's own "Does not answer yet" label stayed on the card after Attach, because its check runs
once when the page draws. The address did answer. Not changed here (no code in this stream).

## The production requirement (now in `docs/release-procedure.md`, §6, before the production Worker deploy)

Production needs **both**: the Worker deploy with `--secrets`, **and** the two values appended to the production checkout's
`.env.local` on the Pi over ssh with each value on stdin (never a command line), `node scripts/pi/write-env.mjs --env production`,
and a restart of `lanna-care`. The Worker deploy alone left the Pi without them, and Attach would have answered "no Cloudflare key".
Key names only: `CLOUDFLARE_WORKERS_DOMAIN_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.

## For Lutan on production, when he chooses to

1. Create the narrow token on production (Account → Workers Scripts → Edit only) and name it so it can be found.
2. `node scripts/deploy.mjs --env production --secrets` (his deploy).
3. Append both names to the Pi's production `.env.local` over ssh, value on stdin; run `write-env.mjs --env production`; restart `lanna-care`.
4. On the production console, add a shelter's address, press **Attach now**, and expect the address to answer 200 within seconds.
