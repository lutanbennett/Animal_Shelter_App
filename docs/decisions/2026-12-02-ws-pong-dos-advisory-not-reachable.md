# ws GHSA-37g9-w4hg-h9qr: registered, because the only offered fix is a major downgrade (2026-12-02)

**Date:** 2026-12-02 · **Branch:** `claude/cut-release-0-52-0` · Found by the `0.52.0` release's
own audit step (`docs/release-procedure.md`, *Audit the production dependencies*).

## What happened

`npm run audit:register` on the release SHA failed with **one high advisory not on the register**:
**GHSA-37g9-w4hg-h9qr, `ws`, high** — *memory exhaustion DoS via unbounded automatic pong
responses*, affecting `ws >=8.0.0 <8.23.0`. The installed copy is `ws@8.21.0`.
`npm run audit:prod` fails on it too, as the runbook says it does.

No PR in this release brought it in. `ws@8.21.0` has been in the tree since the adapter chain was
last bumped; the advisory is simply newer than the lockfile, which is the same shape as
`docs/decisions/2026-12-01-cross-spawn-advisory.md` the day before.

## What the flaw is

A `ws` **WebSocket server** answers every incoming ping with a pong, and before `8.23.0` it queued
those pongs without a bound. A client that pings faster than the server can flush can grow that
queue until the process runs out of memory. It needs an attacker-reachable WebSocket **server**
built on `ws`. Fixed in `8.23.0`.

## Where it sits here, and why it is not reachable

One copy, and it arrives only through the build-and-deploy tooling:

```
lanna-animal-care
`-- @opennextjs/cloudflare@1.20.13   (a production dependency, but a BUILD-time adapter)
  `-- wrangler@4.153.0
    `-- miniflare@5.20261023.0-beta
      `-- ws@8.21.0
```

- **Nothing in the app imports it.** `grep -rn 'from "ws"|require("ws")' src/ worker/ scripts/`
  returns nothing.
- **`miniflare` is Cloudflare's LOCAL Workers simulator.** It is what `wrangler dev` runs on a
  developer's machine. The deployed Worker runs on Cloudflare's own `workerd` at the edge, and
  production itself is served by the Pi running `next start` — neither loads `miniflare`, and
  `scripts/deploy.mjs` calls `wrangler` only to `deploy`, `versions` and `secret`, never `dev`.
- **So no `ws` server listens anywhere a visitor can reach**, which is the precondition the
  advisory needs.

## The residual, stated rather than hidden

**One script does run `wrangler dev`, so one local `ws` server does exist while it runs:**
`scripts/translation-bakeoff.mjs` starts `scripts/translation-bakeoff/worker.mjs` under
`wrangler dev` for the length of a bakeoff run. That binds loopback on this machine, is started by
hand by Lutan or Claude, and is not on any deployed box. An attacker would already have to be
running code on this PC. It is a real use of the vulnerable code and is named here so the entry is
not read as "nothing uses `ws`" — it is *nothing a visitor can reach uses `ws`*.

## Why it is registered rather than fixed

**The only fix npm offers is `wrangler@3.107.3`, which is a major DOWNGRADE** from the installed
`4.153.0` (`npm audit --omit=dev --json` reports `"fixAvailable":
{"name":"wrangler","version":"3.107.3","isSemVerMajor":true}`). `CLAUDE.md` forbids
`npm audit fix --force` for exactly this reason, naming the 2026-10-07 occasion when it offered to
drag the Cloudflare chain back to `wrangler@4.15.2`. Taking it would replace a DoS in an
unreachable local simulator with an untested deploy chain on the box that serves the shelter, on
the morning of a release.

**An `overrides` bump of `ws` to `^8.23.0` is the real fix and is NOT in this release.** It is a
dependency change to the deploy chain, it belongs in its own stream with its own gates (the shape
`docs/decisions/2026-10-07-sharp-override.md` used for `sharp`), and a release ships what is
already on `main` (`docs/release-procedure.md`, *A release cuts what the build gave it*). It is on
the backlog for the planner.

## The entry's checkable claims

`docs/advisory-register.json`, `accepted`:

- **`mustStayAbsent`** — no `import`/`require` of `ws`, and no `wrangler dev`, `unstable_dev` or
  `miniflare` reference, in `src/` or `worker/`. If any appears, the entry stops being true and
  `audit:register` fails until someone re-reads this file. `scripts/` is deliberately **not** in
  the paths, because the bakeoff script above legitimately matches.
- **`mustBeAbsentFromBuild`** — `miniflare` absent from the built Worker bundle. Checked only when
  `.open-next` exists, so CI prints *not checked* and the release's own build is where it bites.
- **`reviewBy` 2027-03-02** (90 days), by which time the `overrides` stream should have removed the
  need for the entry altogether.
