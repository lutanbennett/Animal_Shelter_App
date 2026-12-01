# cross-spawn GHSA-ghv9-86vm-4v8m: fixed by a lockfile bump, not registered

**Date:** 2026-12-01 · **Branch:** `claude/advisory-cross-spawn`

## What happened

PR #1982 (the LINE QR code) changed `package.json`, so CI's `audit` job ran for
real and failed on an advisory not on `docs/advisory-register.json`:
**GHSA-ghv9-86vm-4v8m, `cross-spawn`, critical**, published 2026-12-01. That PR
did not bring it in. `cross-spawn@7.0.6` was already on `main`, and the advisory
waited there unseen because `audit` only runs on a PR that touches the
dependency files (`docs/decisions/2026-10-25-audit-on-releases-not-every-pr.md`).
It lands on whichever stream next adds a dependency, however unrelated.

## What the flaw is

On Windows, `cross-spawn` runs a batch file (`.bat`/`.cmd`) through `cmd.exe`.
Before `7.1.0` its escaping covered only npm's own shims in `node_modules/.bin`.
For any other batch file, such as `npm.cmd`, a crafted argument could break out
of its quotes and run arbitrary commands. Other platforms are not affected.
Fixed in `7.1.0` and `6.0.7`.

## Where it sits here

`npm ls cross-spawn --all` (before the fix, one copy, `7.0.6`):

- production deps: `@opennextjs/cloudflare` → `@opennextjs/aws` →
  `@node-minify/core` → `glob@10.3.3` → `foreground-child` → `cross-spawn`
- dev deps: `eslint` → `cross-spawn`

## Reachability: not established as unreachable, so it was not registered

Neither path runs in a request: the minifier runs while OpenNext builds, and
eslint runs at lint. So the Worker and the Pi's running app do not call it, and
the Pi is Linux anyway. **But builds and lint do run on Lutan's Windows PC**,
which is exactly the platform the advisory is about. "Not reachable" was
therefore not available. Whether either path ever passes untrusted input to a
batch file was not established, and it did not need to be, because a fix was
available.

## The fix

`npm update cross-spawn`: the lockfile moves `7.0.6` → `7.1.2`. That is the same
major version and inside every dependant's existing `^7.0.6` range, so there is no
`overrides` entry and no `package.json` change. Both paths now dedupe to the one
`7.1.2`. `npm run audit:register` afterwards reports only the already-registered
`glob` advisory. **Not `npm audit fix --force`.**

**One caveat:** `7.1.0`–`7.1.2` were published 2026-11-28/29, three days before
this change. That is younger than this repo would normally take. It is taken
anyway because it is the security fix itself and the alternative is shipping a
known critical. The one behaviour change worth knowing is that `7.1.x` now
**throws a `TypeError` for an argument containing a line break** when spawning a
batch file on Windows. The gates (`typecheck`, `lint`, `test`, a full `next
build`) all ran through it on Windows.

No register entry is added: nothing is left to register.
