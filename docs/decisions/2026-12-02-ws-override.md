# `ws` is pinned past GHSA-37g9-w4hg-h9qr with an `overrides` entry (2026-12-02)

Closes `#wsovr`. The advisory (`ws >=8.0.0 <8.23.0`, unbounded pong queue) was registered, not
fixed, by `2026-12-02-ws-pong-dos-advisory-not-reachable.md`, because npm's only offered fix was
`wrangler@3.107.3`, a major downgrade of the deploy chain.

## What changed

`package.json` gets `"overrides": { "ws": "^8.23.0" }`, the shape `2026-10-07-sharp-override.md`
used. `miniflare` asks for `ws@8.21.0`; it now gets `8.23.1`. `wrangler` stays at 4.153.0.

**Lock diff, exactly:** `node_modules/ws` 8.21.0 -> 8.23.1 (version, resolved, integrity). Nothing
else moved. (A plain `npm install --package-lock-only` also added a block of bundled wasm packages
under `@tailwindcss/oxide-wasm32-wasi`, which is npm-version noise unrelated to `ws`; it was
discarded and only the `ws` change kept.)

## Register

The entry left `accepted` and was added to `resolved` (ids, decision, note), per the file's rule.
With the entry gone, `npm run audit:register` passes: only the unrelated, registered `glob`
advisory remains.

## Deploy proof

A real `node scripts/deploy.mjs --env test` (after `--plan`) built and deployed the chain with the
override. The readback of the test host's `/api/version` is in the PR body. Production gets the
override only in a release of Lutan's.

## The override is meant to be temporary

Delete it once `miniflare` itself asks for `ws >=8.23.0`.
