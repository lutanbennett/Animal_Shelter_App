# No tracking of signed-in staff (2026-11-29, `#notrk`)

## The decision

Lutan asked, 2026-11-29:

> *"we have created a privacy page that notes that we will not track cookies etc on the site, given that the website is public and the privacy consent is only for staff logging into the system, would there be benefit in some tracking or is it better to have no tracking at all for logged in users"*

Shown the reasoning below and the one gap analytics would fill, he answered the same day: ***"Yes, no tracking"***.

**So: no page-view, click, session or time-on-page measurement of a signed-in person, by any means, in-house or bought.**
This is settled. A session proposing analytics for staff is re-opening a closed decision, and must defeat the four
costs below, not merely name the benefit.

## What is already recorded about a signed-in person

The privacy notice now says it in plain words: *a record of what you change, not of what you read.*

- `audit_log`: whole-row images of every audited table, with who and when (Settings → Recent changes, `src/lib/audit/recent-changes.ts`).
- `write_requests`: every write action, with its request id and result (`runWriteAction`).
- `assistant_actions`: what people typed at the assistant, for a short retention window.
- Staff page views are already counted **in aggregate only**, inside Cloudflare's whole-domain totals, which the notice already discloses.

## The one benefit, named honestly

Reads. Nothing records that someone *opened* a page and did nothing, so the existing records cannot answer
*"is this card dead — does anyone ever open its page?"* Everything else people reach for analytics to learn is
answered better already: who changed what (`audit_log`), what failed (`write_requests`, status alerts), how busy the site is (Cloudflare).

## The four costs, which outweigh it

1. **It is surveillance of a dozen named people.** A per-person page-view log is a list of what each volunteer looked at, readable by their manager, in a shelter small enough to simply ask.
2. **It makes the privacy notice harder to keep true**, and that notice is linked from Google's consent screen at sign-in.
3. **Every real option breaks a standing rule:** a third-party service is a paid plan at any useful volume (zero ongoing cost); Google Analytics puts staff behaviour in Google's hands on a page promising the opposite; self-hosting puts the load on the Pi.
4. **A page-view log is the most tempting thing in the system to analyse by role**, which is forbidden — all analysis is by card.

## DECIDED-IF-NEEDED, not a plan: the dead-card count

If the dead-card question ever bites, its shape is already fixed by the rules: **counted, never identified, keyed by card.**
Per card: *on how many of the last 30 days did anyone open the page this card opens.* No person, no session, no path,
no time of day, nothing joinable back to a login. That is a different thing from analytics and does not reopen the decision above.

**Do not build it on a hunch.** It needs a card nobody can account for first, and today that question is answered by asking the Director.
Building it would be its own backlog item, written to exactly this shape.

## The Thai

The new Thai sentence in `src/lib/i18n/dictionaries/th.ts` was written by Claude, because `scripts/check-thai-dictionary.mjs`
fails the build on an entry with no Thai. It is **not** a Thai reader's sign-off; it is pending the weekly Thai read (`#y1dqu`), as `#tstrm` did the same day.
