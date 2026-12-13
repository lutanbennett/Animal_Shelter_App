# `terser` GHSA-6jpm-p5cq-9q44 (input sourcemap `sourcesContent` leak) is not reachable here (2026-12-13)

Closes `#adter`. Moderate. `terser >=5.0.0 <5.51.3`; installed 5.36.0.

## The flaw

When `minify()` is given an input sourcemap (`sourceMap.content`) that carries `sourcesContent`, terser copies that source into
the output map even with `includeSources: false`. The advisory's own workaround is: do not pass `sourceMap.content`.

## Why we are not affected

- **One path only.** `npm ls terser --all`: `@opennextjs/cloudflare` > `@opennextjs/aws` > `@node-minify/terser@9.0.1` > `terser@5.36.0`.
  It runs when the Worker is built, not when a request is served.
- **No sourcemap is passed, in or out.** The one caller, `@opennextjs/aws/dist/minimize-js.js` (`minifyJS`), passes only
  `module`, `mangle` and `compress`. `@node-minify/terser` hands those options to terser unchanged. With no `sourceMap` option
  terser reads no input map and writes no output map, so there is nothing for `sourcesContent` to leak into.

To re-check after an adapter upgrade: `grep -n -i sourcemap node_modules/@opennextjs/aws/dist/minimize-js.js` should print nothing.

## Not fixed, and the fix that exists

`@node-minify/terser@9.0.1` pins `terser` exactly, so fixing it means an `overrides` entry (`"terser": "^5.51.3"`), which changes
what minifies the deployed server bundle and needs a build and test deploy to prove. That is risk for no reachable flaw, so it
was not done. It will go when `@opennextjs/aws` moves to a `@node-minify/terser` that pins a patched `terser`.

## The register, and a correction to the item

The item said `audit:register` would fail on this until it was registered. It would not: `scripts/audit-register.mjs` gates only
high and critical, and it passed before this change. For the same reason the entry is in `resolved` ("assessed, not accepted"),
as for GHSA-3g3m-2fjr-6pw4: an `accepted` entry for a moderate id is reported as "no longer reported, delete it". So if it is
ever re-rated high, the check will call it a regression; re-read this file then. `npm run audit:prod` still lists it.
