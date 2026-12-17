# A test waits on the event, not the clock (#upsfl)

`scripts/pi/ups-shutdown.e2e.test.mjs` polled for a sentinel file for 1.5 s, which had to cover starting
a Node process. A loaded PC spent the budget and the test went red with nothing wrong.

- `main()` in `ups-shutdown.mjs` takes `{ run }`, defaulting to `execFile`, so the service is unchanged.
  The test wraps the real `execFile` and waits for the child to exit.
- The "orders nothing" tests assert the command was never started. `main()` starts it before returning, so
  this is exact. Waiting for a file not to appear passes whenever the spawn is slow.
- One 60 s timer remains, only so a command that never exits cannot hang the suite. Its failure says
  `waited 60000 ms for the shutdown command to exit`.

A bigger number was rejected: it makes the flake rarer and keeps its shape.
