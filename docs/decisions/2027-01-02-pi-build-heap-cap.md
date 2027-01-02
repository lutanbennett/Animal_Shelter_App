# The Pi's build gets a 3072 MB Node heap from the deploy script

2027-01-02, `#pimem` t5, approved by Lutan.

## What

`scripts/pi/deploy-pi.sh` runs `npm run build` with `NODE_OPTIONS` from `build_node_options`
(`scripts/pi/build-lib.sh`): whatever was already given, plus `--max-old-space-size=3072`. If a heap
size is already in `NODE_OPTIONS`, it is left as given.

## Why, when #3byfr argued against a fixed cap

`#3byfr` (October 2026) preferred more swap: the kernel was killing the build for want of memory, and
swap fixed that without changing how the build runs. `0.65.0` met a different limit. UAT's first build,
just after its 1,152 MB cache was cleared, died with *JavaScript heap out of memory* during *Running
TypeScript*: Node's own default, about 2 GB on the Pi. With 3072 typed in front of the script, all
three sites built (`docs/releases/2027-01-01-0-65-0.md`).

Only the build line gets it; `npm ci` and the manual PDFs are unchanged.

## Not yet proven

The tests show the value reaches `npm`. They do not show a cold build passes on the Pi. That proof is a
Pi build with an empty `.next/cache` and no prefix typed, which belongs to the planner. Until then
`#pimem` t5 stays open and section 1a of `docs/release-handover.md` (the manual prefix) stays.
