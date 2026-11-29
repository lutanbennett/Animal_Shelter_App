# The UPS battery tile, and why it cannot raise an alert mail yet

**2026-11-29, stream `ups-status-tile`, piece (4) of `#gvnrr`.** Lutan installed a Syndome ECO II
(1500 VA / 900 W, two 12 V batteries in series) that day and NUT was already running on the Pi
reading it over USB. This puts its state on Settings → System status.

## What was built

- `src/lib/status/ups.ts`: speaks NUT's own text protocol to `upsd` on `127.0.0.1:3493`
  (`LIST VAR ups`, then `LOGOUT`), with a 2-second timeout. No child process, no `upsc`, no PATH.
  `node:net` is imported only when the check actually runs on the Pi, so the Worker bundle never
  opens a socket.
- `checkUps()` in `src/lib/status/health.ts`, in `HealthReport` as `ups`, rendered as the
  **UPS battery** tile, and in the Home Assistant feed (`GET /api/status/health`) as
  `checks.ups` plus three numbers: `upsBatteryChargePercent`, `upsOnBattery`,
  `upsRuntimeEstimateMinutes`.

## Only four readings are used, on purpose

Measured on the Pi on 2026-11-29: `output.voltage` reads **4.2** while the front panel shows about
239, and the maker and serial read `1` and zeros. Syndome rebadges a CyberPower chipset and NUT reads
it through CyberPower's map, so some fields are offset. **Only `ups.status`, `battery.charge`,
`battery.voltage` and `battery.runtime` are read**; the rest are not even parsed into the facts.
Fixing the map is out of scope.

- **`ups.load` is not used at all.** It reads 0, and that is probably right: on 2026-11-29 only the
  Deco X20 (~7 W, under 1% of 900 W) was on the battery. Nothing depends on load and a zero is not a
  fault.
- **`battery.runtime` is labelled as the unit's own estimate** on the tile and in the feed's name,
  never as a measured runtime. It is computed from the load the unit believes it has, so while the
  load is near zero it is arithmetic on a wrong input. The measured figure is Lutan's mains-off test
  (`#gvnrr`), not this.

## The states

| State | When |
|---|---|
| grey `off` | Not drawn by the Pi (`renderedBy()` is `worker` or `local`): there is no UPS there to read. |
| red `fail` | `RB` (replace battery) or `LB` (low battery, the point NUT shuts the Pi down) in `ups.status`, or charge at or below 20%. |
| amber `warn` | `OB` (mains off, running on battery); a status without `OL`; charge missing or under 50%; **or NUT cannot be read at all** (refused, timed out, `DRIVER-NOT-CONNECTED`, `DATA-STALE`, `UNKNOWN-UPS`). |
| green `ok` | `OL` and charge 50% or more. |

Two judgement calls:

- **Unreadable is amber on the Pi, not grey.** The brief suggested `off` for "NUT not answering".
  But NUT has been installed on this Pi since 2026-11-29, so a silent NUT there is a fault: nothing
  would shut the Pi down cleanly. Amber says *look at it* without claiming the battery is bad, which
  we cannot know. Off the Pi it is grey.
- **Thresholds are fixed in code (20% / 50%), not read from `battery.charge.low` / `.warning`.**
  Those are outside the four trusted readings. `LB` already carries the unit's own low-battery
  judgement, and is red.
- **Battery age is not judged.** `battery.mfr.date` reads `1`, so there is no trustworthy age. A
  lead-acid battery that has rotted shows up as `RB` or as a charge that will not climb, both of
  which are judged.

## The open question: can a failing battery raise an alert? Measured answer: **not by mail, today.**

Traced through the code, not assumed:

1. **The mail run is on the Worker.** `worker/index.mjs` `scheduled()` → `runStatusAlerts()` hands
   `POST /api/status/alerts` straight to `openNext.fetch` **inside the Worker**, not to the Pi (its
   own comment: *"not to the Pi"*), because only the Worker holds the mail binding.
2. **On the Worker, `checkUps()` is always `off`.** `renderedBy()` is `worker` there, and the UPS is
   on a USB lead to the Pi. `isRed()` in `alerts.ts` counts only `fail` (plus the Pi-origin
   exception), so **the UPS can never be red in the mail run, and no mail is ever sent for it.**
3. **The Pi does not mail.** `alerts.ts` returns early on the Pi (`PI_NO_MAIL_REASON`); its "Run the
   alert check now" and test buttons are off there.

So the hope written into `#gvnrr` — *"a dead battery becomes a tile and a mail through the alert
path 0098 already built"* — is **half true: the tile, yes; the mail, no.** `ups` is still listed in
`alerts.ts`'s `TITLES` with its own advice line, so the day the mail run can see it, it mails with
no further change there. Until then the row it writes is always `off`, which mails nobody.

**What DOES reach a reader: Home Assistant, once `#mzu7v` is set up.** `GET /api/status/health` is
not one of the paths the Worker answers itself (`/api/releases/*`, `/api/csp-report`), so it is
forwarded to the Pi, which runs `checkUps()` for real. The feed therefore carries the real
`checks.ups.state` and the three numbers. Home Assistant's phone notifications were confirmed
working on 2026-11-06 (`#mzu7v`). **But it is not live:** that item's walkthrough has not happened,
and as of its note the production `STATUS_READ_TOKEN` was not set (not re-measured here). An
automation on `checks.ups.state == "fail"` (and `upsOnBattery == true` for a heads-up) is the
shortest path to a real alert, and it belongs to `#mzu7v`, which was already planned for the
UPS-install visit.

**What would make the mail work, not built here** (follow-up filed on the backlog branch): the
Worker's `checkUps()` asks the Pi, the mirror image of `askWorkerAboutMail()` in `health.ts`. The
existing guarded feed is the natural door: the Worker reads the Pi's `GET /api/status/health` with
its own `STATUS_READ_TOKEN` (already a Worker secret, `where: "both"`) and takes `checks.ups.state`.
A new unguarded Pi route would NOT do, because the Worker forwards every public request to the Pi
with the origin key, so the Pi cannot tell the Worker from a visitor. It is left as its own item
because it puts a second caller on the feed's token and doubles the Pi's health run every 15
minutes, which deserves its own look rather than a rider on a tile.

## Who sees it

System status is Admin only (`requireAdminUser()`, Lutan 2026-11-17), outside the card system. The
tile is read-only: no button, link or form, so there is nothing to gate by card. No role key is read.
