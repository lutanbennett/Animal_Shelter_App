#!/bin/sh
# Proves nut-monitor (upsmon) reacts to a low-battery UPS, WITHOUT cutting the mains
# and WITHOUT touching the Pi's real NUT. Written for Lutan to run; Claude has NOT run it (#upsgp t1).
#
# What it does: starts a private dummy-ups (a pretend UPS driven from a text file), a private upsd
# on port 3499 and a private upsmon, all in a temp folder, as YOU (no root needed, no sudo).
# SHUTDOWNCMD is an `echo` into a file, so nothing is ever powered off.
# It then walks the pretend UPS: mains (OL) -> battery (OB DISCHRG) -> low battery (OB LB).
# Expected: upsmon logs "on battery", then "UPS ups@localhost on battery" + "forced shutdown"
# text, and the file shutdown-would-have-run.txt appears. If it does not, upsmon is not wired to act.
# What it does NOT show: whether the REAL UPS raises LB in time. That is the open question.
set -eu
D=$(mktemp -d /tmp/ups-prove.XXXXXX)
echo "working in $D"
mkdir -p "$D/etc" "$D/state"
cat > "$D/etc/ups.conf" <<C
[ups]
  driver = dummy-ups
  port = $D/ups.dev
  mode = dummy
C
printf 'ups.status: OL\nbattery.charge: 100\nbattery.charge.low: 10\nbattery.runtime: 3600\n' > "$D/ups.dev"
cat > "$D/etc/upsd.conf" <<C
LISTEN 127.0.0.1 3499
C
printf '[monitor]\n  password = x\n  upsmon primary\n' > "$D/etc/upsd.users"
cat > "$D/etc/upsmon.conf" <<C
MONITOR ups@127.0.0.1:3499 1 monitor x primary
SHUTDOWNCMD "echo shutdown at \$(date) > $D/shutdown-would-have-run.txt"
POLLFREQ 2
POLLFREQALERT 2
FINALDELAY 2
HOSTSYNC 5
POWERDOWNFLAG $D/powerdown
C
chmod 600 "$D/etc/"*
export NUT_CONFPATH="$D/etc" NUT_STATEPATH="$D/state" NUT_ALTPIDPATH="$D/state"
trap 'kill $(cat "$D"/state/*.pid 2>/dev/null) 2>/dev/null || true; pkill -f "$D" 2>/dev/null || true' EXIT
/lib/nut/dummy-ups -a ups -u "$USER" 2>&1 | tail -2 &
sleep 2
/usr/sbin/upsd -u "$USER" 2>&1 | tail -2
sleep 2
/usr/sbin/upsmon -D -u "$USER" > "$D/upsmon.log" 2>&1 &
sleep 4
echo "--- mains: should say OL"; upsc ups@127.0.0.1:3499 ups.status 2>/dev/null
printf 'ups.status: OB DISCHRG\nbattery.charge: 60\nbattery.charge.low: 10\n' > "$D/ups.dev"; sleep 8
echo "--- on battery"; upsc ups@127.0.0.1:3499 ups.status 2>/dev/null
printf 'ups.status: OB DISCHRG LB\nbattery.charge: 9\nbattery.charge.low: 10\n' > "$D/ups.dev"; sleep 15
echo "--- low battery: did upsmon act?"
ls "$D/shutdown-would-have-run.txt" && cat "$D/shutdown-would-have-run.txt" || echo "NO SHUTDOWN COMMAND RAN"
echo "--- upsmon log"; grep -i -E 'battery|shutdown|LB' "$D/upsmon.log" | tail -10
echo "Folder $D can be deleted. The real nut-monitor was never touched."
