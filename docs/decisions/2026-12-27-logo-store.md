# The logo Worker keeps a permanent copy of each shelter's logo in Workers KV (#lgcch t8)

**Fault:** Cloudflare's saved copies are per region and last about a day, so a first load elsewhere went to the app (0.65 to 2.8 s on production, 2026-12-26).

## Store: Workers KV, not R2

Read on 2026-12-27 from `developers.cloudflare.com/kv/platform/pricing/`, `/kv/concepts/how-kv-works/` and `/r2/pricing/`.

| | Free allowance | Past it |
|---|---|---|
| KV (Workers Free) | 100,000 reads a day, 1,000 writes a day, 1 GB stored | further operations of that type fail |
| R2 | 10 GB-month, 1 million Class A and 10 million Class B a month | billed per unit |

KV wins on zero ongoing cost: on the Free plan it cannot bill, and a failed read or write only means the app is asked, as before. R2 bills overage, and turning it on is understood to need a payment method (not confirmed on the pages read). The logo is about 123 KB and is written once per version, so neither allowance is near. Which Workers plan the account is on was not checked; on a paid plan KV overage is billed, but the volume here is far inside the included amounts.

## Key and what is kept

`logo:1:<host>:<v>:<width or orig>:<webp or std>` (`logo-worker/store.mjs`).

- **A replaced logo shows at once:** it has a new `?v=`, so a new key. An address without `?v=` is never read from or written to the store.
- **No shelter gets another's:** the host is in the key, and an entry is written only from the app's own answer for that host. The app gives a `?v=` that is not that shelter's current logo five minutes and no `immutable`, and only `public … immutable` with a day or more is stored. The same rule keeps out the stand-in original served while a size is not made yet.
- **Other query parameters are not in the key**, so made-up ones cannot use up the daily writes. They do miss the per-region copy, which is how a "no saved copy" load is timed.
- **No expiry.** An old email goes on showing the logo it was sent with, also after the shelter replaces or removes it. An expiry would bring the slow first load back.

Order on a request: the region's saved copy, then KV (copied into the region), then the app. Writing happens after the answer is sent; any failure is logged and the picture is still served.

## The namespace is created by the deploy

`kv_namespaces: [{ "binding": "LOGOS" }]` carries no id, so wrangler (4.153.0) creates `<worker name>-logos` on the first deploy and keeps using it. Seen on test: `lanna-logo-test-logos`, and `wrangler.jsonc` was not rewritten. That a second deploy reuses it is wrangler's documented behaviour. This saves creating a namespace by hand and committing its id before production can be deployed.

## Measured on test, 2026-12-27, one PC in Thailand

Each load was a new connection with an extra `?n=` so no saved copy could answer; all were `x-lanna-cache: STORE`. Machine load 28 to 45%.

- Filling load, answered by the app: 2.19 s.
- First ten from the store (seconds): 0.52, 0.34, 0.47, 0.32, 0.39, 0.39, 0.45, 0.32, 0.35, 0.35.
- Second ten: 0.30, 0.34, 0.31, 0.33, 0.43, 0.40, 0.47, 0.36, 0.33, 0.28.

**Not established:** the time in a region that has never read the key, where KV fetches from its central store. The 0.52 s first read is the nearest reading, and it is over the target.

## Production (Lutan's)

One command, after this is on `main`, from the main checkout's `logo-worker` folder:

```powershell
node ../node_modules/wrangler/bin/wrangler.js deploy --env production
```

It creates the KV namespace `lanna-logo-logos` and deploys the Worker `lanna-logo`. The app does not need deploying for this. Then time 10 loads with no saved copy (`…/api/shelter-logo?v=<current id>&n=<anything new>`, after one to fill it); that is t8's "done when", and t7 follows.

UAT was not deployed; `--env uat` would create `lanna-logo-uat-logos`.
