# #shdom: what is left for a shelter on its own address (2026-12-05)

Branch `claude/shdom-what-is-left`. Measured by reading code and running tests. **The driven walk on a second shelter was NOT run**
(see "Not measured"). Nothing in the app changed; one test was added.

## Step zero: the item's headline was false
"Nothing resolves a shelter from a hostname" is wrong. `worker/shelter.mjs` maps the request host to a shelter through
`resolve_shelter_site(p_host)` (0426, re-cut by 0428 for archived shelters), caches per host for 60 s, strips any inbound
`x-shelter-id`/`x-public-site`/`x-shelter-archived`, and sends no header when the lookup fails (not cached). `worker/shelter.test.mjs` passes (15 tests with the one below).

## Attach: no deploy (deliverable 5)
`setShelterHostAttach` (`src/app/platform/actions.ts`, from line ~345) PUTs the host to Cloudflare's `workers/domains` and then records
`shelter_hosts.attach_to_worker` (0447) in one press; `docs/decisions/2026-11-29-shelter-address-no-deploy.md` says so. The flag exists only so the
next `deploy.mjs` (`scripts/deploy.mjs:421`, `scripts/lib/attached-hosts.mjs`) keeps the domain instead of deleting it. So "an external domain needs a
deploy" is **not true of today's mechanism**; a deploy is never required for the attach, and it is not Claude's to press from a worktree
(`src/lib/platform/worker-domains.ts` is the Cloudflare call; the Cloudflare API was not called).
Sub-domains of the product host need nothing either: the origin wildcard is in (`siteAllowedOrigins`).

## The upload guard (the ruled-out suspect), proved
`refuseCrossSite` (`src/lib/auth/same-origin.ts:42`) denies only when the Origin host is not a configured address AND differs from `Host`.
Added a test in `same-origin.test.mjs`: a same-origin upload on `trial-1.<product host>` passes, another sub-domain's Origin is refused,
and `Sec-Fetch-Site: cross-site` is still refused. Not a gap. (A function-level proof, not a browser upload.)

## Null shelter on a host row (deliverable 6)
`resolve_shelter_site` left-joins `shelters`, so a row with `shelter_id` null returns `{id:null, site:null, archived:false}`. The Worker then sends
no `x-shelter-id` and no `x-public-site`: "no header means no rows", the same as an unregistered host, and the app shows the product front door.
For a sub-domain attached before its shelter exists that is the right answer: it shows no shelter's data, never another's, and once the row is
given its shelter it goes live within the 60 s cache. A primary row cannot be null (`shelter_hosts_primary_has_shelter`, 0428). No change made.

## Not measured (say plainly)
- The walk of a second shelter (public pages, sign-in, a saving action, a real upload, own-content page) with `playwright-core` was not run.
- `next dev` reads `DEV_SHELTER_ID` and never runs the Worker, so host-to-shelter resolution is exactly what dev cannot exercise. What would prove it:
  `worker/shelter.test.mjs` (done) plus a real host on test or UAT (`deploy.mjs --env test|uat`, `--plan` first).
- `#shdom` was rewritten on the `backlog` branch to say this; it is not ticked, because no second shelter has been walked on its own address.

Release note: `n/a`, nothing a shelter user would notice.
