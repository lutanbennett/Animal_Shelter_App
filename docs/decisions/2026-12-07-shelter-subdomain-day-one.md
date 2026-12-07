# Every shelter gets a platform subdomain on day one, and tags carry it (#hredr)

Branch `claude/shelter-subdomain-day-one`, migration `0501`. Dated for the brief; written 2026-12-08.

Lutan, 2026-12-06:

> *"should all shelters be given an internal subdomain with redirects to the external sites on day one. That way we never have
> to reprint even for external sites as we control the redirect in cooperjaidee"*

## What was built

- A shelter is created with `<key>.<platform domain>` recorded, in the same transaction. Existing shelters are backfilled.
- `shelter_host_holds` records every host ever held. `host` is its primary key; a trigger refuses any other shelter, naming the
  first one. No foreign key, so a deleted shelter's host stays refused.
- **One exception: trial sandpit to trial sandpit.** Retiring a sandpit hands its address to the next one (0454), and its data
  is invented. A converted (no longer trial) shelter's hosts are held for good.
- A live shelter's platform address cannot be removed from the console. A trial's can.
- A shelter's own address takes the *primary* mark from the platform one when it is added.
- **Two origins.** `getTagOrigin()` (printed and programmed) and `getShareOrigin()` (read and passed on). The resident and
  enclosure pages show both when they differ. The QR print sheet and the lists' copy buttons use the tag origin.
- A scan of `/r/` or `/e/` on a platform host is forwarded in the proxy, before the sign-in gate, (307) to the shelter's own address **only while that address answers
  `/api/shelter-ping` with this shelter's id**. A plain 200 is not enough: a lapsed domain bought by a stranger also returns 200.
  A deliberate attacker who owns the lapsed domain and knows the shelter id could imitate it; accepted, they already own every
  link ever shared on that domain, and the tag itself is unaffected once the address is removed from the shelter.

### Why the hubs show two links rather than swapping one

The existing field is labelled as the link *for the RFID card*, so it is what gets programmed. Lutan said the link on those pages
is also what staff paste on social media. One field cannot serve both, so each has its own.

## The wildcard question: not needed

Read, not tried. `wrangler.jsonc` lists explicit `custom_domain` routes, and custom domains cannot be wildcards. But one is not
needed: `#nodep` already attaches a single host to the Worker from the console with no deploy
(`src/lib/platform/worker-domains.ts`), every deploy re-asserts hosts marked `attach_to_worker`, and the token for it is in all
three deploy files (production press confirmed 2026-12-02, `#cfdpi`). Creating a shelter attaches its address the same way.
**No DNS record, route or dashboard step is left for Lutan.** The ordinary production Worker deploy of the release is what first
attaches the backfilled hosts (including `lanna.cooperjaidee.org`).

Order at release, which is the normal order: apply `0501`, then deploy. The new tag address is attached by that deploy.

Not measured: Cloudflare's per-zone ceiling on custom domains. At one or two per shelter it is far off.

## If a shelter's key changes (decided here)

**The key may change; the recorded host does not move.** The tag origin is the platform host named for today's key if the shelter
has one, else the first it held. So a rename moves nothing. Mapping `<newkey>.<domain>` in the console is a deliberate act that
makes new tags carry it, while the old one stays mapped, so printed tags keep working. A converted trial keeps printing
`trial-<n>.…` until someone does that.

## Which domain a database mints under

`platform_shelter_domain()` reads the app addresses the database has held (UAT's, then test's, then production's). A database
holding none mints nothing. On the test database new hosts are not marked to attach, so proof shelters do not pile up on the test
Worker.

## Not covered

- `shelter_host_holds` is recorded in `docs/tenancy-shared-tables-registry.json` (added after the owning stream merged).
- Real forwarding needs real DNS: proven by unit test and a rolled-back database harness (`supabase/harness/0501_shelter_hosts.sql`).
- Tags already printed carry the old address. Nothing can change them.
