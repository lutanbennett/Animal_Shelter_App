# The alert mail asks the Pi about the UPS (#upsml)

**2026-11-29, stream `ups-alert-mail`.**

## The gap

`ups-status-tile` (#1935) put the UPS battery on Settings → System status, and found that the alert
mail could not see it: `checkUps()` returned `notOnPi()` anywhere but the Pi, and the alert run is
the Worker's `scheduled()` (`worker/index.mjs`), which hands `/api/status/alerts` straight to the
Next handler **in the Worker**. So the mail's `ups` check was grey by construction. The Pi's own
low-battery shutdown was never affected; what was missing was the notification path out.

## What changed

On the Worker, `checkUps()` now asks the Pi: `askPiAboutUps()` (`src/lib/status/ups.ts`) reads the
Pi's **existing** `GET /api/status/health` feed (#mzu7v) at `https://<ORIGIN_HOST>`, with the origin
key and the Worker's own `STATUS_READ_TOKEN`, and takes `checks.ups.state`. It is the mirror of
`askWorkerAboutMail()`, which asks the opposite question in the opposite direction.

- **No new Pi route.** The Worker forwards every public request to the Pi with the origin key, so
  the Pi cannot tell the Worker from a visitor. The only thing guarding this read is the feed's own
  token, which already guards Home Assistant's read. Nothing new is trusted.
- **The feed carries no error text** (by design), so the mail's reason is rebuilt from its numbers:
  on battery or mains, charge, the unit's own runtime estimate.
- **A feed that refuses or does not answer is amber, never red.** Amber is not mailed, so a missing
  token cannot spam; and the `origin` check already mails when the Pi itself is down.
- **No `ORIGIN_HOST` or no token on the Worker: grey, exactly as before.** So an environment that has
  not set the token behaves as it did yesterday.
- `alerts.ts` needed no change: `ups` was already in `TITLES` with its advice line.

## The two costs, weighed

1. **A second caller on the feed's token.** Home Assistant and the Worker now share
   `STATUS_READ_TOKEN`. Acceptable: the token reads states and numbers only, both callers are ours,
   and rotation means setting it in two places that the deploy already writes (`deploy.mjs --secrets`
   for the Worker, `write-env.mjs` for the Pi) plus Home Assistant. The alternative — a second token —
   would be a second secret to rotate for no gain in what either caller can read.
2. **The Pi runs its whole health check every 15 minutes for the Worker.** The feed calls
   `getHealthReport()`, cached a minute, so one call runs nine checks (a Drive list, a few database
   reads, a NUT socket). Measured on the test Pi: the whole feed answered in well under a second.
   Every 15 minutes that is negligible beside the pages the Pi already serves, and the feed's limit
   (30 good reads a minute) is nowhere near reached. Acceptable. If it ever mattered, the narrower
   fix would be a UPS-only field in the same feed, not a new route.

## Production: the token is NOT set (measured 2026-11-29)

`wrangler secret list --env production` has no `STATUS_READ_TOKEN`, and the production Pi's
`.env.production.local` has no line for it. **Until Lutan sets it in both places, production behaves
exactly as before** (grey, no mail). That is his step: one value, written as `STATUS_READ_TOKEN=` in **two** files —
the main checkout's `.env.deploy.production` (the Worker's, pushed by the next production deploy with
`--secrets`) and the Pi production clone's own `~/Animal_Shelter_App/.env.deploy.production` (written
into `.env.production.local` by the next `deploy-pi.sh`). Both must hold the same value. It also switches on the Home
Assistant feed, which has been refusing everyone on production for the same reason.

Test had it unset too; this stream gave test its own test-only value (main checkout's
`.env.deploy.test` and the test Pi clone's `.env.local`, both gitignored), which is what the proof ran on.

## Found on test, not fixed here

- **The test Worker holds no `ORIGIN_KEY`**, so Cloudflare's rule on `test-pi.lannacare.org` refuses
  its direct read (403, measured 11:30 UTC). `docs/pi-hosting.md` says test carries production's
  value; nothing in the test deploy layer supplies it. FIXED the same day: Lutan approved
  copying production's key; set on the test Worker and in the main checkout's `.env.deploy.test`,
  after which the 11:45 run's `ups` row read `ok`.
- **`checkOrigin()` reads that 403 as green.** It only treats gateway codes as "Pi down", so the
  Pi tile says healthy while the Worker's direct requests are being refused. Not changed here.
- **Not established:** why ordinary test pages still report `x-lanna-served-by: pi` with no key on
  the Worker.
