# The fast lane for emailed bills: supplier sender domains (#vmail t4)

## The open question, answered by a real message
Does Cloudflare's email Worker hand us an `Authentication-Results` header we can trust? **Yes.** A real message sent to `bills@lannacareforanimals.org` on 2026-12-16 reached the TEST app with:

`mx.cloudflare.net; dkim=pass header.d=gmail.com header.s=20260707 header.b=…; dmarc=pass header.from=gmail.com policy.dmarc=none; spf=none (…) smtp.helo=…; spf=pass (…) smtp.mailfrom=…; arc=pass …`

So we do not verify DKIM ourselves (no new dependency, no DNS lookups).

## What is believed, and why
- Only the **first** `Authentication-Results` header whose server is `mx.cloudflare.net`: a receiver writes above what arrived, so a copy a sender wrote sits lower.
- **Not proven:** that Cloudflare adds the header on every message, or removes a forged one. The Gmail connector cannot set headers, so no forged message was sent; the ordering rule is covered by a unit test only. The cost of being wrong is small: a match only fills in the supplier on a card a person still reviews.
- A passing DKIM `header.d`, DMARC `header.from` or SPF `smtp.mailfrom`. Never the From header on its own.
- A recorded domain matches itself and its subdomains. Two suppliers claiming it is no match: a person chooses.
- Free mail providers are refused on the screen. A vet who only uses one is always held. Matching a full address could be added if that bites.

## The held area
Not a new table: a card whose sender is `not_listed` or `unverified` is drawn in its own "Held" group in the Bills inbox. It is still an ordinary card. Cards filed before 0550 have no check and stay where they were.

## Cards
The domain field is written by the existing supplier save, which asks `suppliers.directory`. No new policy, card or role rule.

## Proof on TEST (real mail from one Gmail account)
1. No supplier records the domain: card `not_listed`, no supplier.
2. A throwaway supplier given `gmail.com` directly in the database (the screen refuses it): card `matched`, supplier filled in. Supplier deleted afterwards.
3. `medical@`: a `medical_inbox` row arrived as before.

The migration was 0549 when applied for that proof and is 0550 now (another stream's 0549 merged first); same SQL.

## t6 not done
`apply-migrations.mjs` cannot re-record a checksum: `--backfill-checksums` only fills empty ones and `--forget` refuses a file that is on main. Dev still reports `0544` as edited after apply. No schema is missing.
