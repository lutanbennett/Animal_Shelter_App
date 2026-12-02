# 2026-12-02: `MAXAGE` belongs in `upsd.conf`, not `upsmon.conf`

- **Version read:** NUT 2.8.1 (`nut-server`/`nut-client` `2.8.1-5+deb13u1`, `dpkg -l` on the Pi).
- **Source that settles it:** the installed man pages, read over ssh with
  `zcat /usr/share/man/man5/upsd.conf.5.gz | grep -A8 MAXAGE` (defined: "upsd usually allows a driver
  to stop responding for up to 15 seconds before declaring the data stale") and the same on
  `upsmon.conf.5.gz` (0 matches). Journal: 4 `invalid directive` lines (2026-11-29 x2, 2026-12-01 x2).
- **Move, not delete:** the value 25 was a deliberate choice and is valid in `upsd.conf`.
- **Effective value:** 25 s after the script runs; 15 s (default) until then. Written in `docs/pi-hosting.md`.
- **Hand-over:** `sudo sh ~/Animal_Shelter_App/scripts/pi/move-nut-maxage.sh` on the Pi (backs up both
  files as `*.bak-maxage`, moves the line, restarts `nut-server` and `nut-monitor`, prints the count of
  invalid-directive lines since the restart, expect 0). The 4 historic lines stay in the journal.
- `#nutmx` is not ticked: done when the post-restart journal is clean (his run).
