# Page check: /clinic-visits/new and /clinic-visits/[id]/edit (pgchk.t24)

Checked 2027-01-02 at dca6877e1. Screenshots: `.local/page-checks/clinic-visits-edit-new/` (not in the repository). Sizing:
`next dev` on this PC, dev database, the sizing tool's throwaway admin login.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai (both pages) | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none | none | none | n/a |
| Text boxes under 16 px (iPhone zoom) | none | n/a | n/a | n/a |
| Seen by eye | fits; two drop-downs cut off mid-word; time box drops to its own line | fits | fits | fits; two columns |

**Tool fault found, not a page fault:** `check-phone-width.mjs` picks `{visit}` as the first `clinic_visits` row in the whole dev
database, read with the service role and no shelter filter. That row was on another shelter, so the dev shelter's login got a 404 and the
tool still reported the view as `ok`. The run was repeated with an explicit scheduled visit on the dev shelter. For the planner to file.

## Card gating
Both pages are whole-page write forms, refused at page level, so there is no read-only view with hidden buttons.

| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| New: the whole page, Book clinic visit | `visit.book` (page `requirePermission`, action `can`) | no: `view_medical` alone goes to `/no-access` |
| Edit: the whole page, Save changes | `medical.visits` at edit (page and action) | no: `view_medical` alone goes to `/no-access` |
| Doctor: free text (new name) or fixed chooser | `clinics.doctors` (the database's `doctors_insert_perm`) | n/a: page refused |
| Edit: Add a bill | `bills.all`, not drawn for a cancelled visit | not drawn for `book_clinic_visits` alone, as expected |

## Timings
Site: **test** (`test.lannacare.org`, deployed build on the dev database). Card: `book_clinic_visits`. Rounds: 3. Machine load: CPU 10%
after the run; `time-pages.mjs` read "cpu 8-18% over 3 samples; build seen on this PC during run: no" minutes before.

`time-pages.mjs` could not time either page ("none of the chosen logins opens it": they are not menu pages, they open from a link), so a
scratch script loaded them directly in one headless Chrome, cache off.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| new | 1340 | 1343 | 1576 | 2262 / 6211 (first, cold) | not measured | 181 / 299 (935 cold) |
| edit | 1419 | 1421 | 1660 | 2445 / 2961 | not measured | 144 / 291 |

## Feel
- Something useful straight away: the whole form at about 1.6 s on both.
- Page jumps: none seen in the screenshots; not measured.
- A press responds: not pressed (it writes to the shared dev database).

## Sizing and speed suggestions
None beyond the UI points below. Speed matches the residents list on the same site.

## What Lutan said about the UI (2027-01-02)
Shown to him: phone, iPad upright and PC pictures of both pages, English. Asked first what he would change: "No change".

| Point | Raised by | His answer | Added to #pgfx5 as |
|---|---|---|---|
| Either page | Lutan | "No change" | none |
| Shorten the cut-off Clinic and Status drop-down labels | Claude | "Yes, shorten both dropdowns" | t9 |
| Phone: date and time on one line | Claude | "Yes, keep date and time on one line" | t10 |
| Edit: drop the "For <animal>" line | Claude | "Yes, drop the For line" | t3 (widened; the blood test review filed the same change) |
| How the doctor name links to a doctor and clinic (he asked; explained: matched to that clinic's doctor list, a new name is added to it) | Lutan | "No change yet but make a note that this needs to be tested further" | t11 |

He said "yes" to the full list (2027-01-02). Filed on `#pgfx5` (planner's shared item for plan 41; the older #pgfix is closed) on the
`backlog` branch, commit 76a147f9a.
