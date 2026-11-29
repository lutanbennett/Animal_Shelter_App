# Credential expiry: what is watched, what is not, and which credentials SHOULD expire (#cftkx)

2026-11-29, stream `credential-expiry-warning`.

## What was built

- **Settings → System status → "Credential expiry"** (`src/lib/status/credentials.ts`, `checkCredentials()` in
  `health.ts`). For each Cloudflare token the **app** holds (`CLOUDFLARE_ANALYTICS_TOKEN`,
  `CLOUDFLARE_WORKERS_DOMAIN_TOKEN`; `runtime-config.mjs`, `where: "both"`) it calls `/user/tokens/verify` **with the token
  itself**, falling back to `/accounts/{id}/tokens/verify` for an account-owned token. No new secret, no new permission.
- **Thresholds:** amber from **42 days** (six weeks: time to make a replacement and deploy it without hurry), red from
  **14 days** (a release, a holiday or a weekend could carry it over). A token Cloudflare refuses, or reports expired or
  disabled, is red at once: whatever uses it has already stopped. Cloudflare not answering is amber, not red.
- **It reaches the alert mail**, unlike `ups`, `driveMirror` and `spareClone`. Those read files only the Pi can see, so on
  the Worker (where the alert run is) they are always grey (`2026-11-29-ups-alert-mail.md`). A token verify is one HTTPS call
  that works from anywhere, so the Worker's own run sees the real state. The pattern was deliberately not copied.
- **Home Assistant** gets `numbers.credentialSoonestExpiryDays` (null when no token carries a date) and the check's state.
- **`scripts/check-credential-expiry.mjs`** for the deploy-side tokens (below).
- **Never a value.** Names, status words and dates only; a unit test feeds a token whose value comes back in Cloudflare's
  error text and asserts it appears nowhere in the result. The script says "same token as test/CLOUDFLARE_API_TOKEN" rather
  than ever printing what it compared.
- Dev-only `CREDENTIAL_EXPIRY_SIMULATE_DAYS=<n>` pretends every held token lapses in n days, so amber, red and the alert can
  be shown; the tile's error line says "Simulated".

## What each service actually reports (deliverable 3)

Read before designing, as the item asked. **One screen does not cover everything, and should not try.**

| Credential | Reports a date? | Mechanism that fits |
| --- | --- | --- |
| Cloudflare API tokens | **Yes**, `expires_on`, from the token itself | This tile + the script |
| Google refresh tokens (shelter Drive, calendar, backup, dev) | **No.** They die on revocation, password change or ~6 months unused; Google's tokeninfo only gives the hour-long access token's life | **Heartbeat**, already in place: Drive and calendar via `token_status`/`last_checked_at` and their tiles; the backup token via the Backup tile going stale. The dev token is dev-only and fails loudly on use. Nothing built here. |
| Google OAuth client secrets | No expiry | Nothing to watch |
| Supabase anon / service-role keys | **Yes, in the JWT's own `exp`: 2036** on all three projects (stocktake) | Neither: ten years out |
| `SUPABASE_ACCESS_TOKEN` (personal access token, deploy-side) | **Not established** by a cheap read. Supabase shows a PAT's expiry in its dashboard; no verify-style call was found | Not covered; see below |

## What is NOT covered, and why (deliverable 4)

- **The deploy-side Cloudflare tokens, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_PURGE_TOKEN`**, live only in
  `.env.deploy.<env>` on the deploy machine; no page in the app can see them. **Covered by the script instead**, run at
  release time beside the advisory audit (`docs/release-procedure.md`). Measured 2026-11-29: every Cloudflare token in every
  file is `active`, `no expiry`; exit 0. A release is often enough: with a 42-day warn it would take two missed months of
  releases for one to slip through.
- **The three `Cloudflare Tunnel API Token for lannacare.org …` tokens** are held in no file on this machine, so nothing here
  can verify them, and `CLOUDFLARE_API_TOKEN` is refused listing tokens (`9109`). Not covered. See the handover below.
- **`SUPABASE_ACCESS_TOKEN`**: left uncovered on purpose until a cheap read is found; set it to expire only with that in hand.

## Which credentials SHOULD expire (deliverable 5)

**The rule: an expiry limits the damage window on a credential that can do damage. It is worth having exactly where a
stolen copy could read or change something, and only where something will warn before it lapses.** An expiry nobody is
warned about does not rotate a credential, it schedules an outage.

- **No expiry is right:** `pi-deploy-cache-purge` (production) and UAT's purge token. Their only permission is Cache Purge;
  stolen, the worst is a cleared cache. (#cftkx's closed instance.) `CLOUDFLARE_ANALYTICS_TOKEN` is read-only analytics for
  one zone and sits on the same side, though less clearly.
- **An expiry is right, now that something warns:**
  - **`CLOUDFLARE_API_TOKEN`**: deploys Workers and reads account configuration, and is **one value shared by production,
    test and UAT**, so its blast radius is all three. Its rotation means three files at once; that is the cost, not a reason
    to skip it. Not work for this stream.
  - **`CLOUDFLARE_WORKERS_DOMAIN_TOKEN`**: Workers Scripts → Edit.
  - **The three Cloudflare tunnel tokens**: they can route the domain's traffic.
  - **Supabase keys**: service-role bypasses every policy. Their 2036 `exp` is fixed at issue; rotation is the lever, not a date.
  - **Google OAuth refresh tokens**: no date can be set; Google expires them on its own terms, which is why they get a
    heartbeat instead.
- **Setting a date is Lutan's dashboard action.** The script and the tile now warn 42 days ahead of any date he sets.

## Handover (deliverable 6): the three identically-named tunnel tokens

The `#cjpzn` probe (try a harmless action, read the refusal) needs the token value in hand, and none of the three is in any
file here. So the tell has to come from the dashboard: **Cloudflare → My Profile → API Tokens**, open each
`Cloudflare Tunnel API Token for lannacare.org …`, and compare its **Last used** date and its permissions. One used recently
is live; the others are candidates to retire. **Retiring (deleting) is his**; then record each survivor's name and purpose in
`Cloudflare API tokens.md` on his Desktop. Nothing in this stream deleted, rotated or edited a token.
