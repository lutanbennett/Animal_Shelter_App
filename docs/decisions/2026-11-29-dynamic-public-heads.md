# The four dynamic public pages' heads: checked through the sitemap, and a missing kind fails

`#dynhd`, 2026-11-29. Stream `public-dynamic-heads`.

## What step zero found

`scripts/check-public-heads.mjs` names none of `/adopt/<id>`, `/our-work/<id>`, `/campaigns/<id>`,
`/events/<id>`, so the item's premise looked right. **But the check takes its page list from
`/sitemap.xml`, and `src/app/sitemap.ts` already lists every publicly visible row of all four kinds**
(animals, stories, live-or-funded appeals, events) in both shapes. So the check had been walking any
dynamic page that existed; on 2026-11-28 dev simply had none, and the check said nothing about it.

By 2026-11-29 dev **does** have public rows of all four kinds (made by other streams), and the
unchanged check passed **20 pages x 2 shapes, 0 failures**, the dynamic ones included. All four routes
build their head with the same `publicAlternates(...)` + `ogAlternateLocale` helpers the static pages
use, so asserting the same four things (canonical, three hreflangs, og:url, og:locale + alternate) is
correct; no dynamic page legitimately differs.

So the real gap was not the assertions. It was that **a kind with no rows passed in silence.**

## Deliverable 6 decided: a missing kind FAILS, it does not skip

The check now counts `/<kind>/<uuid>` pages in the sitemap per kind, prints the count, and **fails**
naming the kind and what makes a row of it public when the count is zero. Reason: a skip is what hid
this for seventeen days, and the check is not in CI (it needs a dev server) — it is run by hand,
before a release or after touching heads, where a person reads a FAIL and nobody reads a skip line.
An unchecked page is not a pass.

A kind hidden on purpose (`hidden_public_pages`) also drops out of the sitemap and will fail; the
message says "or unhide the page". That is right: a hidden page's head is genuinely unchecked.

## Deliverable 5 decided: ordinary dev data, no fixtures

Rows of all four kinds already exist on dev, so the check stays read-only, exactly like the 13 static
pages, and needs no service-role writes, no shelter header handling and no clean-up that could race
other streams on the shared dev database. If another stream removes the last row of a kind, the
check now says so loudly rather than passing. Fixtures were rejected because they would make a
read-only instrument a writer against a shared database for no gain while real rows exist.

What makes a row of each kind public (read from the views, 2026-11-29; re-read before relying on it):

- animal — `public_resident_profiles` (`0350`): on `private.on_website`, `text_approval = 'public_ok'`, status not Adopted/Deceased
- story — `public_projects` (`0343`): `is_public`, has a parent folder, `text_approval = 'public_ok'`
- appeal — `public_appeals` (`0347`): `private.appeal_running(published, status)`, `text_approval = 'public_ok'`; the sitemap lists only `live`/`funded`
- event — `public_fundraising_events` (`0343`): `published`, not `cancelled`, `text_approval = 'public_ok'`

## Proof

- Real run, port 3008: per-kind counts adopt 2, our-work 1, campaigns 1, events 1; `20 pages x 2 shapes checked, 0 failure(s)`, exit 0.
- Failure path: the same run with the event entries stripped from the sitemap by a fetch shim prints
  `FAIL no /events/<id> page in the sitemap, so its head is UNCHECKED: …` and exits 1.
