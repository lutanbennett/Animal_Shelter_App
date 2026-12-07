# Script exit shape and `--receipt` guard (#ckast, #r7q41)

**Exits.** `check-assets.mjs` runs its body inside `runMain()` and `fail()` calls `bail(1)`.
`exitWith()` only sets the exit code and returns, so a helper using it cannot stop its caller.
`bail()` throws, which is safe only with `runMain` to catch it (an uncaught throw is not a chosen
exit code), and nothing in the body has a `try` that could swallow it. A `return 1` at each call
site would also work but leaves the next `fail()` caller to remember it. The `--url` check before
`runMain` keeps `process.exit(2)`: no socket is open yet, and it does stop.

**Receipts.** `fix-residents`, `correct-resident` and `load-residents` now refuse `--receipt` inside
any checkout through `insideRepoMessage` in `scripts/lib/outside-repo.mjs`, the guard `--local` and
`--local-copy` use, so one correction reaches every caller. Defaults are unchanged. That includes
`correct-resident --restore-death`, whose own default is the main checkout's gitignored `.local/`:
the script chooses it, so it is not checked. Typing that same folder with `--receipt` is refused.
