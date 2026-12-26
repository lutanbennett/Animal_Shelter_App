# Every deploy prints the Worker's size against Cloudflare's 64 MiB (#cfsiz t3)

**What.** `scripts/deploy.mjs`, after the build and the checkout guard and before anything is uploaded, runs `wrangler deploy --dry-run --outdir <tmp>` with the real deploy's arguments and reads its `Total Upload` line. It prints the size against 64 MiB, the change since this machine's last recorded deploy of that environment, and the three biggest files in the built Worker. Logic is in `scripts/lib/worker-size.mjs`, tested by `scripts/worker-size.test.mjs`.

**Which figure, and why.** Wrangler's own Total Upload, because that is the number the limit is judged on (static assets are not in it). Reading the built file on disk would be a guess at what wrangler then bundles.

**Warn 48 MiB, stop 56 MiB.** At 48 it warns and goes on. At 56 it stops before uploading with a plain message; `--allow-large-worker` goes on after someone has looked. The 0.61.1 figure is 48.0 MiB, so a warning fires today, as expected. If wrangler's output cannot be read, it says so and carries on: a broken meter never blocks a deploy.

**Where figures are kept.** `.local/deploy-sizes.json`, gitignored, in the checkout that deploys. A figure belongs to one machine's builds, and a tracked file would conflict on every deploy.

**New libraries.** `node scripts/check-new-dependency-size.mjs [--base origin/main]` prints the installed size of each dependency a PR adds. Advisory, exits 0, not wired into CI.

**Not proven here.** The dry run needs a built `.open-next`, which this stream did not build; `--plan` and the unit tests ran. The first real test deploy is the first live reading.
