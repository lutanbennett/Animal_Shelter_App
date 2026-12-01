# The UPS watcher's minute backstop fires on time alone, and the watcher is not installed on the Pi (#upsbk)

Investigation only. No code was changed and nothing on the Pi was touched (read over `ssh lanna-pi-mesh`).
The battery hold-up is `#gvnrr`'s and was not re-measured.

## The three triggers, from `decide()` in `scripts/pi/ups-shutdown.mjs`

Nothing fires on mains: `if (!isOnBattery(flags)) return { action: "none", why: "on mains" };`.
On battery, the first rule that matches wins, in this order:

1. **The UPS's own low-battery flag:** `if (flags.has("LB")) { return { action: "shutdown", ... } }` — whatever the voltage.
2. **The voltage floor:** `if (voltage !== null && voltage <= limits.shutdownVolts)` — default `UPS_SHUTDOWN_VOLTS` 23.5. Never fires when the voltage could not be read.
3. **The minute backstop:** `if (secondsOnBattery >= limits.shutdownMinutes * 60)` — default `UPS_SHUTDOWN_MINUTES` 90. **No voltage condition at all.** Its own message has a branch for a healthy reading: `` `${mins} min on battery, at or past the ${limits.shutdownMinutes} min backstop (battery still reads ${voltage} V)` ``, and `readConfig()` documents the setting as *"Minutes on battery after which the Pi is shut down whatever the voltage says."*

## The answer

**The minute backstop fires whenever 90 minutes on battery have elapsed, whether or not NUT is answering
and whatever the voltage reads.** "Only when NUT has stopped answering" is the reason the header gives
for having it; the code does not restrict it to that case. This is deliberate, not a slip: an existing
test pins it, `scripts/pi/ups-shutdown.test.mjs`:

```js
test("the time backstop fires even while the voltage still looks healthy", () => {
  assert.equal(onBattery({ voltage: 25.0, secondsOnBattery: 89 * 60 }).action, "warn");
  const d = onBattery({ voltage: 25.0, secondsOnBattery: 90 * 60 });
  assert.equal(d.action, "shutdown");
```

This answer is read from the code alone and does not depend on whether `battery.charge` really runs optimistic under load (the premise of `2026-12-01-ups-shutdown-on-voltage.md`, now an open question on `#upsdn`/`#gvnrr` and not settled here).

So no new test was needed (deliverable 4). Whether 90 minutes is the right figure is not this item's
question; this file records only what the code does. Changing it is Lutan's call, not this stream's.

## The Pi's real units, read 2026-12-01

- **The watcher is not installed.** No unit file under `/etc/systemd` or `/lib/systemd` mentions
  `ups-shutdown`, and `/var/lib/ups-shutdown/` (where it writes its status) does not exist. Its intended
  unit name *is* `ups-shutdown.service` (`docs/pi-hosting.md`, "One-time setup (Lutan, on the Pi)"), so a
  `not-found` from `systemctl status ups-shutdown` was a true reading: that setup block has not been run.
- **`ups-monitor.service` is not the watcher.** It is Debian's legacy NUT name, shipped masked as a symlink
  to `/dev/null`; masked means it can never start (`is-active`: `inactive`).
- **What does run is NUT:** `nut-driver@ups.service`, `nut-server.service` and `nut-monitor.service`
  (aliases `upsd`, `upsmon`), all `active (running)`. `nut-monitor` is NUT's own `upsmon`, which shuts down
  on its charge-based low-battery reading, the trigger `#upsdn` set out to replace.
