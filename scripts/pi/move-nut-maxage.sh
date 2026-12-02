#!/bin/sh
# Moves the MAXAGE line from /etc/nut/upsmon.conf (where NUT 2.8.1 rejects it) to
# /etc/nut/upsd.conf (where it is a valid directive), then restarts nut-monitor.
# Run on the Pi with: sudo sh scripts/pi/move-nut-maxage.sh
# Decision: docs/decisions/2026-12-02-nut-maxage-belongs-in-upsd-conf.md
set -eu
[ "$(id -u)" -eq 0 ] || { echo "Run this with sudo."; exit 1; }
cd /etc/nut
cp -p upsmon.conf upsmon.conf.bak-maxage
cp -p upsd.conf upsd.conf.bak-maxage
if ! grep -q '^MAXAGE ' upsd.conf; then
  echo 'MAXAGE 25' >> upsd.conf
fi
sed -i '/^MAXAGE /d' upsmon.conf
echo "upsd.conf now has:"; grep -n '^MAXAGE' upsd.conf
echo "upsmon.conf MAXAGE lines left (expect none):"; grep -c '^MAXAGE' upsmon.conf || true
systemctl restart nut-server nut-monitor
sleep 3
systemctl is-active nut-server nut-monitor
echo "Start time of this restart: $(date '+%Y-%m-%d %H:%M:%S')"
echo "Invalid-directive lines since that restart (expect 0):"
journalctl -u nut-monitor -u nut-server --since "1 minute ago" --no-pager | grep -c "invalid directive" || true
