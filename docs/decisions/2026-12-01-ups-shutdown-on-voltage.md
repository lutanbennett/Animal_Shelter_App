# The Pi's UPS shutdown is triggered by battery VOLTAGE, not by the charge percentage

**2026-12-01. Backlog `#upsdn`.** `scripts/pi/ups-shutdown.mjs`, `scripts/pi/ups-shutdown.service`.

## CORRECTION, 2026-12-19: the hold-up figure below was wrong, and it alarmed the person who bought the UPS

**This file's `UPS_SHUTDOWN_MINUTES` row said the hold-up was "about two hours", measured.** It was
quoted back to Lutan on 2026-12-19 and read — reasonably — as a statement that his UPS runs for
ninety minutes and then gives up. **It is not.** The 90 is a software timer in a watcher that
**is not installed on the Pi**; it would power the machine off after 90 minutes on battery *however
full the battery was*, which is exactly why Lutan declined to install it on 2026-12-01.

### What the runtime actually is

Three figures exist and they do not agree. **No one of them is to be quoted on its own.**

| Figure | Where it comes from | What it rests on |
|---|---|---|
| **2.5–3 hours** | The unit's own readings: `battery.voltage.nominal: 24` and 27.4 V on float mean **two 12 V batteries in series**, the ~216 Wh class — not the single-battery version some 1500 VA units ship. At the ~40 W the sizing assumed. | **The firmest of the three**, because the battery count is *read*, not guessed. |
| **~2.4 hours** | The 1 December cut: 100 to about 58 in one hour. | The charge gauge, which this very file shows to be untrustworthy. |
| **~20 hours** | Lutan's own earlier run: 2 hours of continuous load for 10% consumed. | The same untrustworthy gauge. |

The first two agree with each other; the third is the outlier by about eight times, and the capacity
arithmetic does not support it. **So the correction is NOT "two hours is wrong, it is many hours"** —
`#gvnrr` says that, and it rests on the outlier alone.

**What is actually proven:** two real cuts, 59 minutes (1 Dec) and 38 minutes (13 Dec), **both ended
by the mains returning**, so neither came near the limit. Voltage went 25.4 V at transfer to 25.0 V
after 59 minutes, against a flat point near 21.0 V. **Nobody has ever run this battery down.**

**The one measurement that would settle it has never been taken:** the real protected draw in watts.
The 40 W above is the sizing assumption, not a reading.

### What is NOT changed here, and why

- **`UPS_SHUTDOWN_MINUTES` stays at 90.** It was derived from the figure above and it would power off
  a healthy Pi — but **the whole trigger question is parked by Lutan, 2026-12-19** (*"Yes park the
  trigger question, it's not urgent"*), and the watcher is not installed, so changing a default here
  would pre-empt a decision that is his and is deliberately open. The number is flagged, not moved.
- **Nothing about the voltage-over-charge design changes.** The reasoning below stands; only the
  hold-up figure and what was built on it are corrected.

**Nothing here says the UPS was the wrong purchase.** It is the two-battery class that was
specified, confirmed from its own readings.

## The measurement that forced this

Lutan pulled the mains on 2026-12-01 at 12:33 and put it back at 13:32, with the Pi, the network
gear and the VPN switch all on the UPS. `nut-monitor` logged both transitions correctly. A logger
sampled the UPS every 20 seconds throughout.

The last sample **while on battery** reported `battery.charge: 95` and `battery.runtime: 3420`
(57 minutes left). Twenty seconds later, with the mains back, the same two readings said **40** and
**1440**. Over the next four minutes the charge climbed 40 → 49 → 52 → 55 → **58**, and stopped
there.

A lead-acid battery cannot gain eighteen percentage points in four minutes. The climb was the
estimator recalculating now that it was no longer under load, so **the 95 was the false reading and
the true state after an hour was about 58%**. On this unit `battery.charge` runs roughly **35 points
optimistic while discharging**.

`battery.voltage` over the same hour never contradicted itself:

| When | Volts |
|---|---|
| Floating, on mains | 27.4 |
| Load just transferred | 25.4 |
| After 59 minutes on battery | 25.0 |
| Recovering, on charge | 26.2 |

## Why this matters more than a wrong number on a tile

NUT's own `upsmon` shuts a machine down on `battery.charge.low` (set to **10** on this unit) or
`battery.runtime.low` (**300** seconds). Both are arithmetic on the estimator that was just shown to
be 35 points optimistic. **A shutdown armed at 10% fires when the battery is really at nothing** —
or does not fire at all, because the estimator never gets there before the pack collapses and the
UPS cuts its output. That is an unclean power loss on a machine that serves production.

`upsrw` confirms both thresholds are writable, so the obvious fix is to raise them. **Rejected:**
raising a threshold rescales a number that is wrong by an unknown, load-dependent amount. It would
look like a fix and would not be one.

## What was built

A small watcher, `scripts/pi/ups-shutdown.mjs`, run by `ups-shutdown.service` as root (it calls
`systemctl poweroff`). It polls NUT every 20 seconds — through `readNutVars()` in
`src/lib/status/ups.ts`, the reader the status tile already uses, so there is one NUT client in the
repository and not two — and shuts the Pi down on **the first of three** conditions:

1. **`battery.voltage` at or below a floor.** The honest signal.
2. **Minutes on battery, as a backstop.** This is what covers a NUT that stops answering mid-cut:
   there is no voltage to read, but the clock is still true.
3. **The UPS's own `LB` flag.** A flag the unit raises, not a number the estimator computes.
   `src/lib/status/ups.ts` already treats `LB` as the serious signal, and this agrees with it.

`battery.charge` **is not a parameter of the decision function at all.** It is written to the log as
a record, labelled unreliable, and nothing else. One of the tests fails if it is ever wired back in.

**It does not replace `nut-monitor`, which keeps running.** This fires first. Two independent
mechanisms with different triggers is the right shape for something that gets one chance a year.

## Where the numbers came from, and which one you should not trust

| Setting | Default | Where it came from |
|---|---|---|
| `UPS_SHUTDOWN_MINUTES` | 90 | **WRONG AS ORIGINALLY WRITTEN — see the correction at the top of this file.** It said: *"Measured. Hold-up was about two hours (42% of the pack per hour at this load), so 90 minutes leaves roughly half an hour."* The two hours came off the charge gauge this file shows to be untrustworthy, and the on-paper figure from the confirmed two-battery pack is 2.5–3 hours. **The 90 is unchanged because the trigger question is parked**, not because it is justified |
| `UPS_WARN_MINUTES` | 60 | The hour that was actually driven on 2026-12-01, which the Pi survived with room to spare |
| `UPS_SHUTDOWN_VOLTS` | 23.5 | **NOT MEASURED. A conservative default from the chemistry, not from this battery.** Sealed lead-acid is flat at 1.75 V/cell, so 21.0 V across twelve cells; 23.5 keeps clear of that while sitting well below the 25.0 V seen after an hour, so a short cut cannot trigger it |
| `UPS_WARN_VOLTS` | 24.3 | Between the two, so the log says something before it acts |

**The voltage floor is the weak number here and this file says so on purpose.** Nobody has run this
battery down far enough to see where its curve falls away, because doing so damages the battery and
takes the machine with it. So the watcher **writes a CSV line for every poll while on battery**
(`/var/log/ups-voltage.csv`): time, seconds on battery, volts, status, the unreliable charge, and
what it decided. The next real cut — one nobody has to arrange — leaves a measured discharge curve,
and the floor can then be set from this battery rather than from the textbook.

Both thresholds are `Environment=` lines in the service file, so tuning them is one edit and a
restart, with no release.

## What it refuses to do

- **It never shuts down because a reading is missing.** An unreadable UPS is logged and, if the
  mains were last seen on, nothing is decided at all. Only the elapsed clock can still fire.
- **It never shuts down twice.**
- **It does not tell the UPS to cut its own output afterwards** (NUT's killpower). That is a
  separate decision and `driver.flag.allow_killpower` is 0 on this unit.
- **It is not sandboxed** with `ProtectHome` or `PrivateTmp`, deliberately: the repository it runs
  from is under `/home`, and a sandbox that broke the poweroff would fail in the one minute a year
  that matters. It reads one loopback socket and writes two files.

## How it was proven, given that the real event cannot be staged

Three layers, because the only fully realistic test is a flat battery:

1. **Twelve unit tests** over the pure decision function, including the voltages actually measured
   during the real cut (25.4 and 25.0), which must **not** trigger it, and a test that fails if a
   charge argument is ever honoured.
2. **Seven end-to-end tests** against a fake NUT server on a real socket, with the shutdown command
   pointed at a file instead of `poweroff`. These prove the part that otherwise could not be seen
   before the night it counts: that a sagging battery **actually reaches the shutdown command**.
   They also prove `--dry-run` orders nothing, that a dead NUT orders nothing, and that `ERR
   DRIVER-NOT-CONNECTED` is a read failure rather than a reason to power off.
3. **Two live runs against the real UPS** over Meshnet, from the Pi's test checkout: `--once` read
   27.2 V and `OL CHRG` and decided `none: on mains`; a three-poll `--dry-run` with the floor
   deliberately set to 28 V — above the actual reading — still decided nothing, because the Pi was
   on mains. That is the "on mains, whatever the voltage" rule confirmed on the real unit.

**What is still unproven, and will be until a real cut happens:** the poweroff itself on this
machine, and where this battery's voltage curve actually falls away.

## One thing that was looked for and could not be read

Whether `upsmon` has a `SHUTDOWNCMD` configured at all. `/etc/nut/upsmon.conf` is `root:nut 0640`
and Lutan is not in the `nut` group, so it cannot be read without his password — and it holds a
password, so it should not be pasted anywhere. The watcher above was therefore written to be
**independent of it**: it works whether NUT's own shutdown is configured, misconfigured or absent.

Also recorded from the same session, unfixed: `/etc/nut/upsmon.conf` line 8 was rejected as
`invalid directive MAXAGE 25`. That line is doing nothing.

## Related

- `docs/decisions/2026-11-29-ups-status-tile.md` — the tile, and the four readings it trusts. **Its
  claim that `battery.charge` is trustworthy is now known to be wrong while discharging**; the
  comment in `src/lib/status/ups.ts` has been corrected to say so. The tile's own thresholds are
  left alone here on purpose: changing what the tile calls amber is a separate change with its own
  release note, and this one is about not losing the machine.
- `docs/decisions/2026-11-29-ups-alert-mail.md` — the mail that goes out when the tile turns.
- `#gvnrr` — the battery itself. **Closed by Lutan on 2026-12-02** (*"the current state is fine and no extra battery capacity is wanted"*). Its claim that the hold-up is **many hours** rests on the ~20-hour outlier above and should not be quoted either.
- `#upsgp` — whether the Pi shuts down safely at all. **Its trigger question is parked by Lutan, 2026-12-19.**
