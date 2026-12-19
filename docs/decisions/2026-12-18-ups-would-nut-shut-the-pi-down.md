# Would the Pi's NUT shut it down safely before the battery is flat? Not shown, and not shown by the two real cuts (#upsgp t1)

**2026-12-18.** Read-only. Read over `ssh lanna-pi-mesh`: `upsc`, `upsrw`, `strings` on the driver, the journal. Nothing on the Pi was changed or run as root.
`/etc/nut/*.conf` are `root:nut 0640` and passwordless sudo covers only the lanna-care services, so **`upsmon.conf` was not read** (its `SHUTDOWNCMD`, `MINSUPPLIES` and any `NOTIFYFLAG` are unseen).

## Q1. Where does LB come from? Both, in effect: a hardware flag that is set from the same charge/runtime estimate

- The driver is `usbhid-ups` 2.8.1, subdriver *CyberPower HID 0.8* (`upsc`). Its binary carries the HID paths `UPS.PowerSummary.PresentStatus.BelowRemainingCapacityLimit`, `...ShutdownImminent`, `UPS.PowerSummary.RemainingCapacityLimit`, `UPS.PowerSummary.RemainingTimeLimit` (`strings /lib/nut/usbhid-ups`). So LB is a **flag the UPS itself reports**, not computed by NUT from `battery.charge`.
- But that flag is the UPS comparing **its own** remaining-capacity estimate to a limit. `upsrw` describes `battery.charge.low` (10) as *"Remaining battery level when UPS switches to LB"* and `battery.runtime.low` (300) the same for runtime: they are written **into the UPS**. So LB is hardware-raised, but off the same estimator that read 95 when the pack was about 58 (`2026-12-01-ups-shutdown-on-voltage.md`). **I could not exclude** a second, driver-side fallback that sets LB from `battery.charge < battery.charge.low`: that needs the driver source or debug output, and neither was read. Either way LB rides on charge or runtime.
- **So "if LB is hardware-raised, the decision is sound" does not follow.** Hardware-raised and honest are different things here.

## Q3. What 1 Dec measured: charge was optimistic and LB never came

- `journalctl -u nut-monitor -u nut-server -u nut-driver@ups`, 1 Dec: `on battery` 12:33:16, `on line power` 13:32:16. **No LB, no shutdown, no low-battery line** in those 59 minutes. 13 Dec: `on battery` 07:19:04, `on line power` 07:57:04 (38 min), also none.
- Last charge on battery on 1 Dec was 95 against a true ~58 (the decision file). With charge at 95, LB at 10 was not close. **The cut ended with the UPS never claiming low battery, so the journal cannot say whether LB would have been late.** What it shows is that LB was still silent when the real state was about 58 and falling about 42 points an hour. Late-or-not is untestable without a cut that goes the distance. Only the charge reading is shown to be wrong; LB's lateness is unmeasured, and the mechanism above says it would inherit the error.
- Not asked: does the UPS output cut itself when the pack collapses? `driver.flag.allow_killpower` is 0.

## Q2. Seeing upsmon react without a cut

`dummy-ups` is installed (`/lib/nut/dummy-ups`). **`scripts/pi/ups-prove-upsmon.sh`** starts a private dummy UPS, upsd on port 3499 and upsmon in a temp folder, as the logged-in user (no root), with a `SHUTDOWNCMD` that only writes a file, then flips the pretend UPS OL, then OB, then OB LB. It shows whether **an upsmon given an LB acts**. It does **not** show whether the real UPS raises LB in time, which is Q1/Q3's gap. **Not run** (this stream was read-only); Lutan runs it on the Pi. It does not test the real `upsmon.conf`.

## Verdict

**The Pi is not shown to be protected.** Nothing in the journal or the readings proves LB is honest, and the mechanism ties it to a reading shown to be untrustworthy.

> **CORRECTION, 2026-12-19.** This paragraph said the reading was *"about 35 points optimistic"*. **Do not read that as a correctable offset** — it is not a steady error you can cancel by moving a threshold, and `2026-12-01-ups-shutdown-on-voltage.md` rejects exactly that fix: *"raising a threshold rescales a number that is wrong by an unknown, load-dependent amount. It would look like a fix and would not be one."* On 2026-12-19 that phrasing was used to recommend setting `battery.charge.low` near 50, which contradicted this repository's own decision. What the 1 December log shows is a number that **tracks load, not the pack**: 95 while on battery, 40 twenty seconds later with the mains back, then 40–49–52–55–58 over four minutes. The "58" is only the same estimator settling unloaded. See that file's correction at its top for the runtime figures. `#upsgp` stays open; **t1 is ticked, and t2 is unblocked and rewritten as his three options.** `#upsdn`'s ruling is not reopened.
