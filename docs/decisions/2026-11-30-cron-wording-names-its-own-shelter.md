# A cron-composed notice names its own shelter (#g5z6q)

2026-11-30, stream `cancelled-visit-shelter`.

## The mechanism

`shelterNames()` (`src/lib/shelter-settings.ts`) reads the shelter from the request (`actingShelterId()`, the
`x-shelter-id` header) and returns `DEFAULT_SHELTER_NAMES` when there is none. That is right for a page. The Worker's
cron reaches the app by `openNext.fetch(new Request(`${STATUS_ALERT_SITE}/api/...`))` from `scheduled` in
`worker/index.mjs`, which never goes through `withShelter()` (`worker/shelter.mjs`), so **every cron request carries no
shelter header**. On that path `shelterNames()` silently answered with the fallback shelter's names, even where the
code already held the shelter id three lines up. A second shelter's cancelled-visit notice would have said
"it is cancelled in Lanna Care too".

## What changed

- **`shelterNamesOf(shelterId)`** beside `shelterNames()`, the same shape as `adminEmailsOf(shelterId)` from #1949. It
  never reads the request. `shelterNames()` now resolves the request's shelter and delegates to it, so pages are
  unchanged. The per-field fallback moved into a pure `namesFromRow()` in `src/lib/shelter-names-default.ts` so a test
  can resolve two shelters without Next.
- **`src/lib/clinics/calendar-poll.ts`**: `tellAdmins()` (was line 89) and the cancelled-visit line (was line 160) now
  use `shelterNamesOf(shelterId)`. The two used to read the names twice; the line is now composed by a callback inside
  `tellAdmins()`, so the names are read **once per notice**. Subrequests: on the cron the old bare call returned
  without a read, so this adds **one read per cancelled-visit notice actually mailed** (it runs after `adminEmailsOf`
  finds recipients). Fixed sweep reads (`SWEEP_FIXED_SUBREQUESTS`) are unchanged; the stage order and budget are not
  touched.
- **`src/lib/merch/supplier-email.ts`**: the supplier email's From name used bare `shelterNames()` from the cron
  (`/api/merch/supplier-emails`). It now uses the supplier row's own `shelter_id` (already selected). One read per
  supplier mail sent. A supplier with no shelter keeps the default name, as before.

## Deliverable 4: should the bare helper refuse to guess?

**Decided: (c) — no. Keep `shelterNames()` falling back, make the cron path name its shelter, and guard the cron
files with a test.**

Why not (b), throwing or returning null with no request shelter: the header is **also** absent on real pages that
legitimately show the default names — the root layout (`src/app/layout.tsx`) titles every page with it, including
the pages a host with no shelter shows (`auth/callback` and `login/actions.ts` handle `no_site`), and `getT()`
(`src/lib/i18n/get-t.ts`) fills every dictionary with it. A cron request and a page on an unmapped host look
**identical** to the helper: both are a request with no header. So "refuse when there is no shelter" cannot tell the
fault from the intended case, and it would turn a wrong word in a mail into a crashed page. The fault is not that
the helper guesses; it is a caller that **knows** the shelter asking the request instead.

What stops the next cron string reintroducing it: `src/lib/clinics/cron-names-own-shelter.test.mjs` asserts the
cron-reached files call `shelterNamesOf(` and never bare `shelterNames()`, and the helper's own comment now says
"for a page or a server action only". A new cron-reached file is added to that test's list.

## The sweep: every `shelterNames()` / `actingShelterId()` / `driveRootFolderId()` / `actingShelterKey()` caller

The cron reaches the app at four routes: `/api/calendar/sweep`, `/api/merch/supplier-emails`,
`/api/animal-reports/photo-retention`, `/api/status/alerts`. Everything else is reached from a request.

| Call site | Reached from | Verdict |
|---|---|---|
| `src/lib/clinics/calendar-poll.ts` (was :89, :160) | cron (`/api/calendar/sweep`) | **fixed**: `shelterNamesOf(shelterId)` |
| `src/lib/merch/supplier-email.ts` (was :110) | cron (`/api/merch/supplier-emails`) | **fixed**: supplier row's `shelter_id` |
| `src/lib/status/alerts.ts:263`, `:271` (`send()`) | **both**: the cron alerts, the calendar notice's `tellAdmins()`, and the System status "send test" press | **found, not fixed** (the brief keeps this file out of scope: rewritten twice today). On the cron the subject's `[host]` comes from the origin, so it is right; the **From display name** is the fallback shelter's. Fix: give `send()` an optional names argument, passed by `tellAdmins()` |
| `src/lib/status/alerts.ts:234` (`runShelterId`) | cron + request | correct as is: falls back to the fallback shelter **on purpose**, documented in place (the environment's Drive credentials are that shelter's) |
| `src/lib/clinics/calendar-sync.ts:217` (`syncVisitToCalendar`) | request (visit save actions) | correct; the sweep uses `syncPendingVisits`, which does not call it. With no shelter it returns `unchanged`, never another shelter |
| `src/lib/clinics/calendar-import.ts:154` (`listToConfirm`) | request (`/upcoming-visits`) | correct |
| `src/lib/animal-reports/photo-store.ts:17`, `:27` | request (public report, staff photo route) | correct; the retention cron uses `list`/`remove`, which read no shelter |
| `src/lib/google/shelter-drive-credentials.ts:22` | request; cron via the alerts Drive check | correct; "no request → environment credentials" is the documented rule (`2026-11-17-per-shelter-drive-credentials.md`) |
| `src/lib/status/usage.ts:208` | request | correct; refuses with no shelter |
| `src/lib/archive/archive-deceased-resident.ts:164` | request (archive action) | correct |
| `src/lib/i18n/get-t.ts:16`, `src/app/layout.tsx:70,95`, `src/app/AppHeader.tsx:25`, `src/app/manual/pdf/route.ts:141`, `src/app/admin/website/pages/[slug]/page.tsx:122` | request | correct |
| every `driveRootFolderId()` caller (`src/lib/google/drive.ts` ×8, `src/lib/shop/upload.ts`, `src/lib/donations/receipts-server.ts`, `src/app/api/*/photos`, `reels/start`, `memes`, `platform/content`, `management/*` actions, `admin/website/actions.ts`) | request (uploads and actions) | correct |
| every remaining `actingShelterId()` caller under `src/app/` and `src/lib/` (`admin/*`, `adopter-update`, `api/reels`, `api/residents/*/videos`, `auth/callback`, `login/actions`, `upcoming-visits`, `residents/*/clinic-visits`, `lib/adopter/*`, `lib/auth/held-roles`, `lib/facility-map`, `lib/google/shelter-google-connect`, `lib/home/roles`, `lib/menu/show-menu`, `lib/merch/checkout`) | request | correct; reading the request is exactly right, and changing one would be a regression |
| `worker/` | — | no caller: the Worker maps host → shelter itself (`worker/shelter.mjs`) |

## Proof

- **Unit test** (`src/lib/clinics/cron-names-own-shelter.test.mjs`): two shelter rows compose two different
  cancelled-visit lines, neither the fallback's; an unpopulated row still falls back per field; the two cron files
  never call bare `shelterNames()`.
- **On dev, against the real `shelters` rows**: a scratch script ran **exactly `shelterNamesOf`'s query** per shelter
  and passed each row through the real `namesFromRow()` and `cancelledVisitLine()`. `test-shelter-2` composed
  *"…it is cancelled in Test Shelter 2 too."*; `trial-5`, `trial-offbd` and others named themselves. `shelterNamesOf`
  itself could not be imported outside Next (`next/headers` from its module), so this is the same query and the same
  composing code, not the function object.
- **Not done**: a driven calendar cancellation on dev reaching a mailbox. It needs a dev shelter's Google Calendar to
  cancel an event in; not attempted. So the end-to-end notice for a second shelter is proved at the composing level,
  not by a real mail.

## Found along the way, for the planner

Several dev shelters (`trial-1` … `trial-4`, `trial-7`, the proof shelters) have no `short_name`, so they **still**
compose "Lanna Care" by the per-field fallback. That is the existing, documented fallback for an unpopulated shelter,
not this fault, but it means a real second shelter with an empty short name would still read as Lanna.
