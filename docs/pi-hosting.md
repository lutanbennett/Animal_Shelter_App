# Hosting: the Pi renders, the Worker fronts and falls back

Since 2026-09-22. Why: Cloudflare's free Workers plan allows 10 ms of CPU
per request and a Next.js page costs 30–40 ms, so the Worker alone throws
intermittent `1102 Worker exceeded resource limits` (see `decisions.md`).
There is no budget for Workers Paid, so the page rendering moves to a
Raspberry Pi 5 with real CPU, and the Worker stays as the front door and
the fallback.

**There is one Pi** (a Raspberry Pi 5 in Lutan's home in Suphan Buri) and it does two
jobs: it renders the site, and it takes the daily database backup. An earlier plan
assumed two machines; that was wrong (decisions/2026-09-30-one-pi-hosting-and-backup.md).

```
visitor ──► Cloudflare edge ──► Worker (worker/index.mjs)
                                  │ 1. edge cache   public pages, anonymous, 10 min
                                  │ 2. pi.lannacare.org ──► Cloudflare Tunnel ──► Pi: next start :3000
                                  │ 3. render here  (OpenNext, as before) when 2 fails
                                  ▼
                              Supabase (Mumbai), Google Drive — unchanged either way
```

Every response carries `x-lanna-served-by: pi | worker` and
`x-lanna-cache: HIT | MISS | BYPASS`, so `curl -sI https://lannacareforanimals.org/`
tells you which path answered.

What the Pi's outage costs: the staff app falls back to Worker rendering
(the old intermittent 1102 on heavy pages); the public site keeps coming
from the edge cache. The site's data is never on the Pi; the one exception is the
daily backup, whose dumps sit on its SSD ("Backups on this Pi" below).

## Pi side (once)

Raspberry Pi OS Lite 64-bit, Debian 12 (bookworm) or 13 (trixie), booted from the
NVMe SSD, on the home network. Imager now offers **trixie**, and that is what this
Pi runs. As the normal user:

```bash
sudo apt-get update && sudo apt-get install -y git curl
git clone https://github.com/lutanbennett/Animal_Shelter_App.git ~/Animal_Shelter_App
cd ~/Animal_Shelter_App
# copy .env.deploy.production here from the dev machine (scp) — never commit it.
# Do NOT copy .env.local: it holds SUPABASE_ACCESS_TOKEN (see "Keeping the Supabase token off the Pi")
```

Create the tunnel from the Pi (the login prints a URL to open in any
browser signed in to the Cloudflare account):

```bash
curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
echo "deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main" | sudo tee /etc/apt/sources.list.d/cloudflared.list
sudo apt-get update && sudo apt-get install -y cloudflared
cloudflared tunnel login
cloudflared tunnel create lanna-care          # prints the tunnel id; credentials land in ~/.cloudflared/<id>.json
cloudflared tunnel route dns lanna-care pi.lannacare.org
```

Then everything else:

```bash
./scripts/pi/setup.sh <tunnel-id>
```

which installs Node 22 and cloudflared (cloudflared then updates itself through
unattended-upgrades, and `cloudflared-restart.path` restarts the tunnel whenever its
binary changes, because the package does not), builds the app, installs
`lanna-care.service` (next start on 127.0.0.1:3000, restart always) and
the cloudflared service with `scripts/pi/cloudflared-config.yml` (Host
header rewritten to `lannacareforanimals.org`), and turns on unattended security
updates. Re-runnable.

## Cloudflare side (once)

1. **Shared secret.** `openssl rand -hex 32` → add to
   `.env.deploy.production` as `ORIGIN_KEY=…` on the dev machine.
1b. **Server Actions key** (one per environment, shared by the Worker and the Pi).
   `node scripts/actions-key.mjs --generate`, then put
   `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=<it>` in the environment's values file on
   the dev machine (`.env.deploy.production`; `.env.local` for test) **and the same
   line in the same file on the Pi**. Without it each build invents its own key,
   and a form rendered by one build is rejected by the other with "Failed to find
   Server Action" — which now happens whenever the Worker takes over a write
   (`docs/decisions/2026-10-03-server-actions-encryption-key.md`). `deploy.mjs` and
   `write-env.mjs` refuse to build without it. **Check they match:**
   `node scripts/actions-key.mjs --env production` prints a fingerprint on each
   machine (equal fingerprints, equal keys), and both deploys print it after
   building. **Rotating it** (generate a new one, set it in all four places,
   deploy both) makes forms already open in someone's browser fail once, as any
   deploy does; a reload fixes it.
2. **WAF rule** so only the Worker can reach the Pi: Security → Security rules (older dashboards:
   Security → WAF → Custom rules) → create, expression
   `(http.host eq "pi.lannacare.org" and not any(http.request.headers["x-origin-key"][*] eq "<the key>"))`,
   action **Block**. (Free plan: 5 custom rules.)
3. **Point the Worker at the Pi**: in `wrangler.jsonc`, production
   `ORIGIN_HOST: "pi.lannacare.org"`; commit on a branch and merge as
   usual. Then `npm run deploy:prod -- --secrets` (uploads `ORIGIN_KEY`
   alongside the other secrets).
4. **Check**: `curl -sI https://lannacareforanimals.org/login | grep x-lanna` →
   `x-lanna-served-by: pi`. A page in the app (signed in) should also say
   `pi`. `curl -sI https://pi.lannacare.org/` from anywhere else → 403
   from the WAF. The Pi also refuses (403) any request whose `x-origin-key` is missing or wrong (`src/proxy.ts`, `src/lib/origin-key.ts`), so the rule is no longer the only guard — but it stays: it stops strangers before they reach the tunnel. The Pi needs `ORIGIN_KEY` in its own `.env.deploy.production`, same value; a Pi without it does not check. Any local `curl` at 127.0.0.1:3000 must send the header too.
5. **Failover drill**: `sudo systemctl stop lanna-care` on the Pi; the
   header flips to `worker` within a second; `start` it again and it flips
   back. Do the same with `cloudflared` (tunnel down → 530 → worker).

## Day to day

- **`deploy-pi.sh` runs the version it just checked out.** It fetches and resets the clone
  to the target ref, and that replaces the very file bash is executing; bash would carry on
  with the old text. So right after the checkout it checks the new copy parses (`bash -n`),
  then `exec`s it (`DEPLOY_PI_REEXECED=1` stops a second round) and prints
  `restarting under the script from <sha>`. A change to the script therefore takes effect on
  the deploy that ships it. **Exception: the lines above that point** (argument parsing, the
  root/clone-pairing refusals, the fetch itself) still run from the old copy on the deploy that
  changes them; keep them few. A deploy log without the `restarting under` line was run by a
  script from before this fix, so none of its newer guards ran (as on `0.36.1`). Proof:
  `node scripts/pi/check-self-update.mjs` (CI). Not yet seen on a real Pi.

- **Deploy**: after cutting a release (`src/lib/releases.ts`, `package.json`),
  merging it to `main` and applying migrations from the dev machine, on the Pi
  `cd ~/Animal_Shelter_App && ./scripts/pi/deploy-pi.sh` (pull, **guard**, build,
  restart, then prints who served the home page). The Pi serves users, so it is
  guarded like `deploy.mjs`: production and uat **refuse** when `unreleased` has
  notes, `package.json` is not the newest release, or the database lacks a
  migration the commit carries (`could not ask` only warns); `--env test` is
  unguarded. A refusal happens before anything is built, so the running service
  is untouched. Production and uat also refuse a commit that is not on
  `origin/main` (CI never passed it). A genuine emergency: `./scripts/pi/deploy-pi.sh --force "why"`
  prints every overridden problem loudly and appends the reason to
  `~/lanna-deploy-overrides.log`; mention it in the next release record. Also
  `npm run deploy:prod` from the dev machine so the fallback keeps pace —
  a version gap between the two is harmless (same database) but not worth
  leaving for long.
- **A new value in `.env.deploy.production` goes on the Pi too.** The Pi
  renders the pages, and it reads only what `write-env.mjs` copies from **its
  own** `~/Animal_Shelter_App/.env.deploy.production` — not the Worker's
  secrets. So a value added on the dev machine and pushed with
  `deploy:prod -- --secrets` also needs the same line in the Pi's copy, then
  `deploy-pi.sh`. The optional ones (`BACKUP_DRIVE_FOLDER_ID`,
  `CLOUDFLARE_ANALYTICS_TOKEN`, `CLOUDFLARE_ZONE_ID`) are one list for both
  servers, `scripts/lib/optional-secrets.mjs`; `ORIGIN_KEY` is in the list too: the
  Pi checks it itself (`src/proxy.ts`). Until 2026-10-10 the Pi had its own shorter list, and the
  visitor count read "Not set up" with both Cloudflare values on the Worker.
  Even after that fix the two lines were only ever in the dev machine's copy,
  so the Pi still had nothing to pass on; the Website visitors tile on
  Settings → System status now says so in red ("Not reaching the Pi…"), and
  turns green with a number once the lines are in the Pi's copy and
  `deploy-pi.sh` has run.
- **Logs**: `journalctl -u lanna-care -f`, `journalctl -u cloudflared -f`.
- **Restart**: `sudo systemctl restart lanna-care`.
- **Test on the same Pi**: its own clone, its own service, never production's
  folder. `~/Animal_Shelter_App_test` holds its own `node_modules`, `.next` and
  `.env.production.local` (dev Supabase, dev Drive, written by
  `write-env.mjs --env test`); `lanna-care-test.service`
  (`scripts/pi/lanna-care-test.service`) runs from it on 127.0.0.1:3001 at
  `Nice=10`, `CPUWeight=50`, `MemoryMax=900M`, and test builds run under `nice`.
  **Why a separate clone:** a build bakes `NEXT_PUBLIC_*` into `.next`, and the
  service serves whatever `.next` is in its folder, so a test build in the
  production folder would put the dev database in front of users at the next
  restart. `deploy-pi.sh` therefore **refuses** `--env test` from a clone not named
  `*_test`, refuses production/uat from one that is, and refuses to run in a test
  clone that holds `.env.deploy.production` or `.env.deploy.uat` (it names the
  folder and the command to run instead). The test clone's photo cache is
  `~/photo-cache-test`, separate from production's.
  Setup, once: clone to `~/Animal_Shelter_App_test`, copy the dev `.env.local` in
  (and nothing else), run `./scripts/pi/setup-test.sh`. Deploy:
  `cd ~/Animal_Shelter_App_test && ./scripts/pi/deploy-pi.sh --env test`
  (`--ref origin/claude/<feature>` puts a branch on test). Then, outside the box:
  `cloudflared tunnel route dns <tunnel> test-pi.lannacare.org`; the WAF rule
  (**the free plan allows five custom rules, so extend production's expression to
  `http.host in {"pi.lannacare.org" "test-pi.lannacare.org"}` rather than adding a
  sixth**; both Workers send the same key); `ORIGIN_KEY=<same value>` in
  **`.env.local`** on the dev machine (test's values file is `.env.local`, there is
  no `.env.deploy.test`); `npm run deploy:test -- --secrets`. `ORIGIN_HOST` is
  already `test-pi.lannacare.org` in the test env of `wrangler.jsonc`.
  **Check:** `curl -sI https://test.lannacare.org/login | grep x-lanna` says `pi`,
  and so does a signed-in page; `curl -sI https://test-pi.lannacare.org/` from
  elsewhere is 403. **Failover drill:** `sudo systemctl stop lanna-care-test` and
  the header flips to `worker`; sign in and submit something while it is
  stopped, because a GET-only drill passed on 2026-09-30 while auth and every
  Server Action were broken. **Capacity:** with both servers running and a test
  build in progress, watch `free -m` and `journalctl -u lanna-care` for restarts.
- **UAT on the same Pi** (`uat.lannacare.org` since 2026-11-08, the customer's acceptance testing). Until 2026-11-07 UAT had no
  Pi (`ORIGIN_HOST` empty), so every page was rendered inside its Worker, over the free plan's 10 ms CPU
  limit: 627 "Exceeded CPU Time Limits" on 2026-11-05 and Cloudflare's "100+ in 24 hours" email
  (`docs/decisions/2026-11-07-uat-on-the-pi.md`). It is a third instance, same pattern as test: its own
  clone `~/Animal_Shelter_App_uat`, service `lanna-care-uat` on 127.0.0.1:3002 as user `lannacare-uat`,
  `Nice=5`, `CPUWeight=75`, `MemoryMax=900M`, photo cache `~/photo-cache-uat`, tunnel `uat-pi.lannacare.org`
  presenting `Host: uat.lannacare.org`. **Differences from test that matter:**
  - It holds **UAT's own** values, in `.env.deploy.uat` and nowhere else. **No `.env.local`** (that is dev's
    database, and the Supabase token), and no `.env.deploy.production`. Nothing falls through, so the Google
    Drive set must be in `.env.deploy.uat` too; `write-env.mjs` names whatever is missing.
  - `deploy-pi.sh --env uat` is guarded like production (release written down, migrations applied to **UAT's**
    project, commit on `origin/main`) and refuses to run from any clone not named `*_uat`. Before this, it
    ran from the production clone and would have built UAT's database into the production `.next`.
  - No Drive mirror (production's Drive only).

  **The whole of UAT's finalisation, in order, is `docs/uat-finalisation.md`**; this is its Part 5.

  **Order matters, and nothing here is reachable until the last step**, so a half-done setup changes nothing
  for anyone (the Worker falls back to rendering itself, exactly as today).
  1. On the Pi: `git clone https://github.com/lutanbennett/Animal_Shelter_App.git ~/Animal_Shelter_App_uat`,
     create `~/Animal_Shelter_App_uat/.env.deploy.uat` with UAT's values (copy from the dev machine's; it
     must include `ORIGIN_KEY`, the **same value as production's**, and `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`,
     the same one `deploy:uat` uses), **and no `SUPABASE_ACCESS_TOKEN`**: it is in the dev machine's copy of the same
     file, and `setup-uat.sh` refuses to run if the Pi's has it). Then `cd ~/Animal_Shelter_App_uat && ./scripts/pi/setup-uat.sh`.
  2. **Confirm memory** (measured 2026-11-07 with production and test running: 683 MB used, 3,365 MB available,
     so a third server capped at 900 MB fits). `free -m` before and after; production's service must not
     restart (`journalctl -u lanna-care -n 30`).
  3. Cloudflare: `cloudflared tunnel route dns <tunnel> uat-pi.lannacare.org`; install the new
     `scripts/pi/cloudflared-config.yml` over `/etc/cloudflared/config.yml` (tunnel id filled in as
     `setup.sh` does) and `sudo systemctl restart cloudflared`; extend the WAF rule's host set to
     `{"pi.lannacare.org" "test-pi.lannacare.org" "uat-pi.lannacare.org"}` (free plan: five custom rules, so
     extend, never add).
  4. Dev machine: `npm run deploy:uat -- --secrets` (puts `ORIGIN_KEY` on the UAT Worker and ships the new
     `ORIGIN_HOST`). **Only after steps 1–3**: until then a Worker that names a tunnel with nothing behind it
     takes the 530 path to its own render, which is today's behaviour.
  5. **Check:** `curl -sI https://uat.lannacare.org/login | grep x-lanna` says `pi`; a signed-in page says `pi`;
     `curl -sI https://uat-pi.lannacare.org/` from elsewhere is 403. **Failover drill:**
     `sudo systemctl stop lanna-care-uat`, the header flips to `worker`; sign in and submit something while it
     is stopped, then `start` it. After the first real day, the UAT Worker's Metrics → Errors by invocation
     status should show no "Exceeded CPU Time Limits".
- **Rollback (the Pi serves users, so this is the production rollback)**:
  find the release's commit (`git log --oneline -- src/lib/releases.ts`, the
  cut that preceded the bad one), then `./scripts/pi/deploy-pi.sh --ref <sha>`.
  It rebuilds that commit and restarts, a few minutes, with the Worker answering
  meanwhile; the same guards apply, so a cut-release commit passes. It does
  **not** revert migrations. `npx wrangler rollback --env production` reverts
  only the Worker fallback, which answers when the Pi times out; run it as well
  if the Worker also carries the bad release.
- **Rollback to Worker-only**: set `ORIGIN_HOST` back to `""` and
  `npm run deploy:prod`. The Pi can stay running; nothing reaches it.

## Troubleshooting: SSH cannot reach the Pi, but the website is perfectly fine

**The signature, and it is specific.** From one machine, on its **cable**, the Pi answers on
nothing at all — not SSH, not any other port, not even ping — while **the same cable reaches the
router and every other device normally**, and the Pi answers that same machine over Wi-Fi
instantly. The website never falters, because the tunnel is **outbound** from the Pi and never
touches the path that is broken.

**The cause, found 2026-10-31 after about five hours: PORT ISOLATION was switched on on the wired
switch the Pi is plugged into.** With it on, every port reaches the **uplink** but no port reaches
another port, and the two machines happened to be in adjacent ports. One toggle in the switch's
settings fixed it immediately. The switch was believed to be unmanaged; it is not. (Which switch
and which setting is in Lutan's network notes on his Desktop, not in this public repo.)

**Check it in one minute, before theorising about either end.** From the machine that cannot
reach the Pi: ping the **gateway**, then ping **any other device on the same wire**. Reaching
*only* the gateway is the signature of port isolation.

- **Bind the ping to the interface's own ADDRESS, not to the interface.** On Windows
  `ping -S <that interface's address> <target>`; on Linux `ping -I <address>`, never `-I eth0`.
  On a machine with both a cable and Wi-Fi, an unbound ping silently leaves by the other
  interface and reports a success that means nothing. **That mistake was made twice on the night
  and once again on 2026-11-01, and every time it inverted the conclusion.**
- **To prove WHERE the packets die, needing no `sudo`:** run `ss -tnH state syn-recv` on the Pi
  while the other machine tries to connect. If the SYNs **arrive and sit half-open**, the loss is
  on the **return** path, not the way in. Then `ip neigh show dev eth0` on the Pi: it showed the
  other machine's wired address `FAILED` while its Wi-Fi address was `REACHABLE`.
- **Eliminated by measurement, so nobody re-walks it:** the segmenting firewall and its ACL
  (unplugged entirely, no change), an address handed out by the wrong DHCP server (survived a
  reboot onto a new address), both machines being dual-homed, a firewall on the Pi (there is
  **none** installed — no `ufw`, no `nftables`, no `fail2ban`), the USB ethernet adapter's
  checksum offload (disabled, no change), and three VPN/remote-desktop services on the PC
  (stopped or uninstalled, no change).
- **A related trap on the Pi itself:** it used to carry `eth0` and `wlan0` on the same subnet with
  two default routes, which masked the fault and made the answer change between attempts. The
  Pi's Wi-Fi radio has been **off** since 2026-11-01, when it moved behind its own firewall.

**The lesson, which would have found it in ten minutes:** when **one** destination fails from
**one** machine, test from a **second machine** and from the **far end** before theorising about
either end.

**Before any hands-on session at the Pi, check this precondition in one line** — from the machine
you will actually work from, on the connection you will actually use:

```bash
ssh lutan@lanna-pi.local hostname
```

It was assumed rather than checked on 2026-10-31, and the whole evening went on this fault instead
of on the three tests that were planned.

## The Pi is sick and nobody can sign in

**This is the emergency switch. It is not the fix.** The permanent fix is the failover work in
`docs/pi-failover.md` (making saves safe to retry). Until that is built, this is what you pull at 9pm.

### Do you need it? How to tell

You need it only if **all** of these are true:

1. Public pages still open (the home page, the adoption pages), but **signing in or saving fails**,
   typically with a plain page saying *"The shelter's server did not answer in time"*.
2. The Pi is not coming back in the next few minutes: you have checked the power, the router and the
   cable, and `ssh lutan@lanna-pi.local` does not answer, or answers and `systemctl is-active lanna-care cloudflared`
   shows one of them is not `active` and restarting it did not help.
3. From any computer, this prints `pi-timeout` (or nothing at all):

```bash
curl -s -m 30 -D - -o /dev/null -X POST -d x=1 https://lannacareforanimals.org/drill-probe | grep -i x-lanna-served-by
```

**Do not pull it for a power cut that is only seconds old.** When the tunnel program on the Pi is
gone, Cloudflare answers 530 and the Worker already takes over saves by itself (`docs/decisions/2026-10-02-origin-write-fallback.md`).
Wait two minutes and try the command again. If it says `worker`, nothing more is needed.

### What to do

On the PC, in the main checkout (`C:DevelopmentAnimal_Shelter_App`, on `main`), run:

```bash
node scripts/deploy.mjs --env production --no-pi
```

It builds (about four minutes of quiet, as for any release) and deploys. Nothing in `wrangler.jsonc`
changes and nothing is committed; the flag only tells that one deploy to leave the Pi's address empty. Its
first lines say `--no-pi: ORIGIN_HOST will be EMPTY on production`. Without `--skip-build` on purpose: a
leftover build from an older release would put old code live.

To see exactly what it will run without doing anything, add `--plan`: it prints the one `wrangler deploy`
line (ending `--var ORIGIN_HOST:`) and stops before building. The production deploy itself is Lutan's to run.

### What it costs

The Worker now draws every page itself, which is the CPU load the Pi was adopted to avoid. It ran this
way until 2026-09-30, so it works, but expect **some staff pages to be slow and an occasional "Error 1102"**
on the heavy ones. Public pages are unaffected. The Pi is simply not asked.

**Test is on the same Pi** (`test-pi.lannacare.org`) and is down too. Pull the switch there only if you
need to check something: `node scripts/deploy.mjs --env test --no-pi`.

### How to know it worked

1. The `curl` above now prints `x-lanna-served-by: worker`.
2. Sign in on `https://lannacareforanimals.org` and save something small.
3. Settings → System status: the Pi tile is **grey, "Not in use"**. That is expected, not a fault, and a grey
   tile does not send an alert, so the "Pi is down" mail stops coming.

### How to put it back

Once the Pi is healthy again (`systemctl is-active lanna-care cloudflared` both `active`, and the Pi tile is
not red when you look), deploy normally:

```bash
npm run deploy:prod
```

That is the whole undo, because the Pi's address lives in `wrangler.jsonc` and the flag never touched it.
**It also happens by itself:** the next ordinary release deploy puts the Pi back. So the one way to get
this wrong is to forget, and the cost of forgetting is only the slower pages above. After it, repeat
"How to know it worked" and expect `x-lanna-served-by: pi` and a green Pi tile.

### Not yet proved on the real thing

The code path (empty address means the Worker serves saves too) is tested (`node scripts/check-worker-origin.mjs`),
and `--var ORIGIN_HOST:` was checked to override the config in wrangler's own dry run. No one has yet pulled
it on production. The first real use is its test, so after it, write down in the next release record what happened.

## After a power cut: what the boot log shows (and what it does not mean)

Measured once, 2026-11-01, in the power-pull drill (backlog `#f1wp1`). One sample, so suggestive rather than proven.

- **A `cloudflared` start-failure is expected after a power cut.** The log shows
  `lookup _v2-origintunneld._tcp.argotunnel.com ... dial udp <the router>:53: connect: network is unreachable`,
  then a restart, then a tunnel connection. That is not a fault. The unit ordering is already right
  (`After=` and `Wants=network-online.target`); "the network is up" and "names resolve" are just not the same
  moment right after an abrupt power loss. A clean `sudo reboot` did not show it (0 failures, first tunnel
  connection at 12.2 s against 20.5 s after the cut).
- **Early timestamps after a power cut are wrong.** The clock reads `1970-01-01` until it is set, so the first
  lines of the boot log carry 1970 dates. This happens **only** on power loss; a clean reboot sets the clock
  correctly at boot. Read the monotonic offsets (`journalctl -b -o short-monotonic`) when you need an order of events.
- **What the change does.** `setup.sh` installs a drop-in,
  `/etc/systemd/system/cloudflared.service.d/10-wait-for-dns.conf`, with a bounded wait (at most 15 s, then it
  starts anyway) for a Cloudflare tunnel name to resolve, plus `RestartSec=1s` as a backstop. It cuts the
  unchosen 6-second retry; it does **not** make the Pi boot faster, fix the 1970 clock, or help if DNS stays down
  longer than 15 s (then `cloudflared` starts, fails and retries every second). Reasoning:
  `docs/decisions/2026-11-11-pi-cloudflared-race.md`.
- **Installing it is a step on the Pi, not a deploy:** re-run `scripts/pi/setup.sh <tunnel-id>` there (re-runnable),
  or write the same drop-in by hand, then `sudo systemctl daemon-reload`. `cloudflared` is one service shared by
  prod, test and UAT, so `setup-test.sh` and `setup-uat.sh` do not carry it.
- **How to prove it (needs an abrupt power loss; a clean reboot proves nothing):** after the Pi is back,
  `journalctl -u cloudflared -b -o short-monotonic`. Compare (1) start-failures with `network is unreachable`
  (expect 0; was 1) and (2) seconds to the first `Registered tunnel connection` line (was 20.5 s; clean reboot 12.2 s).

## Shutting down before the UPS battery runs out

`ups-shutdown.service` watches the UPS **battery voltage** and powers the Pi off cleanly while
there is still charge in the pack. It runs alongside `nut-monitor`, which keeps its own shutdown:
two mechanisms with different triggers, because this gets one chance a year.

**Why not just use NUT's own.** `upsmon` is armed on `battery.charge.low` (10 on this unit). On
2026-12-01 a real mains cut showed that reading to be about **35 points optimistic under load** — it
said 95% when the truth was ~58% — so a shutdown armed at 10% fires long after the battery has
collapsed, or never. `battery.voltage` was honest throughout the same hour. Full reasoning and every
number: `docs/decisions/2026-12-01-ups-shutdown-on-voltage.md`.

### Is it working?

```bash
systemctl status ups-shutdown --no-pager
cat /var/lib/ups-shutdown/status.json     # what it last read and what it decided
```

`status.json` should say `"readable": true`, `"action": "none"` and `"why": "on mains"`, with the
volts it read. To see it decide without touching anything:

```bash
sudo systemctl stop ups-shutdown
cd ~/Animal_Shelter_App && UPS_VOLT_LOG=/tmp/v.csv UPS_STATUS_FILE=/tmp/s.json \
  node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/pi/ups-shutdown.mjs --once
sudo systemctl start ups-shutdown
```

`--once` prints one decision and exits, and **can never shut the machine down** — it returns before
the shutdown branch. `--dry-run` runs the real loop and orders nothing; `--max-polls N` stops after
N readings.

### After the next real power cut, read the log

`/var/log/ups-voltage.csv` gains a line every 20 seconds **while on battery**: time, seconds on
battery, volts, status, the (unreliable) charge, and what it decided. **This is the point of it.**
`UPS_SHUTDOWN_VOLTS=23.5` is a conservative default from the chemistry, not a measurement of this
battery, because nobody has run it flat. One real cut leaves the curve, and then the floor can be
set from this pack. Copy the file off `/var/log` before anything rotates it.

### Every real mains cut so far (read from the journal, 2026-12-14)

`nut-monitor` logs each transition, and the Pi's journal is **persistent** (`/var/log/journal`),
reaching back to 2026-11-11. It holds exactly two cuts:

| | On battery | Back on mains | On battery for |
|---|---|---|---|
| 2026-12-01 | 12:33 | 13:32 | **59 minutes** |
| 2026-12-13 | 07:19 | 07:57 | **38 minutes** |

```bash
journalctl -u nut-monitor --since "2026-11-01" | grep -E "on battery|on line power"
```

**Production stayed up through both, network chain included** — the Pi, the switch and the router
all run through the one UPS, which is the case that usually catches people out: the server survives
and nobody can reach it because the network gear died. That much is proven.

**What is NOT proven is duration.** The longest real cut so far is an hour. Where this pack actually
runs out is still unknown, and an impression of "plenty left" afterwards is weak evidence here, since
this unit's `battery.charge` was shown on 2026-12-01 to read about 35 points optimistic under load.

**Neither cut left a voltage curve, and that is a consequence of a decision rather than an oversight.**
Lutan ruled on 2026-12-01 (`#upsdn`, closed) that the watcher stays **uninstalled**: the Pi is held to be
protected by `nut-monitor`, and `ups-shutdown` would cut power after 90 minutes whatever the voltage.
**Do not install it, and do not put that ruling to him again.** What follows is simply that no cut will
ever leave a curve while that stands, so the floor below cannot be set from this pack.

**One thing in that ruling is worth settling, and it is `#upsgp`, not a reopening of `#upsdn`.** The same
closing note gives `nut-monitor` as the protection and then says NUT's own 10% trigger *"fires too late or
never"*, because the charge reading it watches was measured ~35 points optimistic under load. Both cannot
be true. **Neither real cut tested it**, since neither came near the floor. `#upsgp` asks what would
actually fire, without waiting for a long outage.

**A note on reported durations.** The 13 December cut was first reported as about four hours. The
journal says 38 minutes, and the journal is what the machine experienced; the longer figure may well
be true of the building rather than of this supply. **Take the timestamps, not the recollection** —
including a friendly one, and including your own.

### Tuning it

Every threshold is an `Environment=` line in the unit, so this is one edit and a restart, no release:

```bash
sudo systemctl edit --full ups-shutdown     # or edit /etc/systemd/system/ups-shutdown.service
sudo systemctl daemon-reload && sudo systemctl restart ups-shutdown
```

`UPS_SHUTDOWN_VOLTS` (23.5), `UPS_WARN_VOLTS` (24.3), `UPS_SHUTDOWN_MINUTES` (90),
`UPS_WARN_MINUTES` (60), `UPS_POLL_SECONDS` (20).

**What is actually on the Pi (read 2026-12-01, re-read 2026-12-14, `#upsbk`).** This watcher is **not installed, and that is Lutan's decision of 2026-12-01 (`#upsdn`), not a job anyone is waiting to do**: the block below has deliberately not been run, so `systemctl status ups-shutdown` answers `not-found` and that reading is true. `ups-shutdown.service` is the name it will have once it is. Do not read `ups-monitor.service` instead: that is Debian’s old NUT name, shipped **masked** (a link to `/dev/null`, so it can never start), and it is not this watcher. What runs today is NUT itself: `nut-driver@ups`, `nut-server` and `nut-monitor` (also called `upsd` and `upsmon`). `docs/decisions/2026-12-01-ups-backstop-read.md` has the detail.

### One-time setup (Lutan, on the Pi)

It runs as root because it calls `systemctl poweroff`, so every step below needs the password.

```bash
cd ~/Animal_Shelter_App
sed -e "s|__REPO__|$HOME/Animal_Shelter_App|g" scripts/pi/ups-shutdown.service \
  | sudo tee /etc/systemd/system/ups-shutdown.service > /dev/null
sudo systemctl daemon-reload
sudo systemctl enable --now ups-shutdown
systemctl status ups-shutdown --no-pager
cat /var/lib/ups-shutdown/status.json
```

The last two lines are the proof: `active (running)`, and a status file reading `"on mains"` with a
sane voltage. Re-running the whole block is safe — it overwrites the unit and restarts the service.

## Building the box (what was done on 2026-09-30)

The NVMe SSD is on a HAT, and there was no adapter to flash it from a laptop, so:
flash a micro SD with Raspberry Pi Imager (Lite 64-bit; hostname, user, SSH and the
Bangkok time zone set in Imager's settings), boot from it, SSH in, then copy the
running system to the NVMe drive with `rpi-clone`
(`sudo rpi-clone nvme0n1 -f`, from github.com/geerlingguy/rpi-clone) and pull the SD
card. The boot order on this Pi was already `0xf146` (NVMe first), so no change was
needed; `df -h /` showing `nvme0n1p2` confirms it booted from the SSD. `rpi-clone`
erases the destination: read the source and destination lines before typing `yes`.

**Where reality differed from the plan** (all fixed in the scripts):

- Cloudflare's apt repo has no `trixie` suite (404), only `any`. `setup.sh` and the
  commands above use `any`, which also works on bookworm.
- `pg_dump` 17 needs no extra repo on trixie (`postgresql-client-17` is 17.11 there).
  On bookworm the package is 15 and `pg_dump` refuses a 17 server.
- `deploy.mjs` deploys production only from a clean, pushed `main` and only as a
  written-down release, so switching `ORIGIN_HOST` had to go through a PR and a
  release cut, not straight from a feature branch.

**Failover drill, run 2026-09-30, both halves passed.** With `lanna-care` stopped,
the header went `pi` → `worker` and every request still returned 200; after `start` it
went back to `pi`. The same with `cloudflared` stopped. A cold first request while the
Worker discovers the Pi is down takes about one to two seconds; the rest are fast.

## Backups on this Pi

The same box takes the daily database backup (README "Backups"): a cron job runs
`scripts/backup.mjs --env production --keep-days 14 --local-copy ~/backups/lannacare` every
day at 03:00, which uploads to Drive and removes dumps older than 14 days from Drive and
the SSD, printing each one it removes. It never removes the newest five, and removes
nothing at all on a run whose upload was not confirmed. `scripts/pi/setup.sh` (step 7)
installs the cron line. Needs `postgresql-client-17` (above) and `.env.deploy.production` with the public key and `SUPABASE_DB_URL` (no token; see below).

When `BACKUP_R2_*` is in the Pi's `.env.deploy.production`, the same run also copies the dump to
Cloudflare R2 (README "Backups").

Holding a production dump on an internet-reachable render box means the old "no data
on the Pi" rule no longer holds, so:

- **The dumps are encrypted and the Pi cannot read them.** `backup.mjs` encrypts with the
  administrator's age *public* key (`BACKUP_AGE_RECIPIENT` in `.env.deploy.production`)
  before the Drive upload and before the local copy, and never writes a plaintext file.
  The private key is in Lutan's password manager and is never on the Pi, so a read of
  `~/backups` by a compromised app gives ciphertext only. It refuses to run with no key.
  The session tables are left out of the dump and the Drive link is no longer logged.
  **Setup on the Pi:** add the `BACKUP_AGE_RECIPIENT=age1…` line, `git pull && npm ci`
  (adds `age-encryption`), then run `node scripts/backup.mjs --env production --local-copy ~/backups/lannacare`
  once by hand. Then handle what predates encryption: **delete the plaintext
  `~/backups/lannacare/*.dump` files** (the run names each one it finds), and **remove
  or truncate `~/backups/backup.log`**, which holds a live Drive link for every earlier
  week (`: > ~/backups/backup.log`). Assume those links are exposed until the Drive
  folder is re-shared (README "Backups").
- **The backup has its own Google token, kept only on the Pi.** `backup.mjs` reads
  `BACKUP_GOOGLE_OAUTH_CLIENT_ID`, `_CLIENT_SECRET` and `_REFRESH_TOKEN` from
  `.env.deploy.production`, so the token the app uses for photos (on the Worker, the Pi and the
  laptop) cannot also trash or empty the backups. Without them the script stops before the dump
  with a plain message; it never quietly uses the app's token. `--shared-drive-token` is the
  explicit, warned-about way back to the shared token.
  **Interim, decided by Lutan 2026-10-13: the Pi's cron line carries `--shared-drive-token`** (live crontab edited by hand 2026-10-13, previous one saved at `~/backups/crontab.before-2026-10-13.bak`; it is inert on the pre-#600 code and takes effect on the next pull, so nobody needs to redo it), so
  backups keep running on the app's token and the warning shows in `backup.log`. The identities
  are NOT separate yet: the app's token can still delete backups. The split waits for production's
  own Google account (backlog: *Give production its own Drive tree*), after which
  `lannaanimalfoundationbwm` becomes the shelter's spare. **When that happens (guided, one step at a time):**
  1. **Reuse the existing Desktop client** "Lanna Care Drive Access" in Lanna Care - Dev; do **not**
     create a new project or client (a new one starts in Testing and its tokens die after 7 days).
  2. Have a **different** Google account consent to that client with `scripts/google-oauth-setup.mjs`.
     The consenting account is the separation; a folder inside one account cannot be hidden from that account's own token.
  3. On the Pi, add `BACKUP_GOOGLE_OAUTH_CLIENT_ID`, `_CLIENT_SECRET`, `_REFRESH_TOKEN` and a
     `BACKUP_DRIVE_FOLDER_ID` (a folder in the *new* account's Drive) to `.env.deploy.production`.
  **Superseded 2026-11-19:** the backup gets its own Google client, not a second account on the shared one (`docs/decisions/2026-11-19-backups-own-client.md`). Mint with `node --env-file=.env.local scripts/google-oauth-setup.mjs --backup` (reads `BACKUP_GOOGLE_OAUTH_CLIENT_ID`/`_SECRET`, prints `BACKUP_GOOGLE_OAUTH_REFRESH_TOKEN`). Once all three are in `.env.deploy.production`, **drop `--shared-drive-token` from the cron line**. If any is missing afterwards, `backup.mjs` stops before the dump with a message naming the missing names; it does not fall back to the app's token silently. The older steps, kept for the record:
  4. Remove `--shared-drive-token` from the cron line, run one backup by hand, check the file lands in the new folder and the warning is gone.
- The Tunnel is outbound-only and `next start` listens on `127.0.0.1` only, so nothing
  is exposed to the internet directly. The exposure is a compromised app, not an open port.
- The dump folder is `0700` and each dump `0600`, outside the repo (`backup.mjs` refuses a
  folder inside it), so nothing the app serves can reach it.
- **Was a known limit (closed 2026-10-22):** the app service and the backup ran as the same user, so a compromised
  app process could read the dumps and the env files anyway. Splitting the app onto its
  own user is now done (2026-10-22), see "Moving the app to its own user".
- **Drive stays the off-site copy.** The Pi is in the same house as the origin it
  protects; a flood or theft takes both.

## Spare boot drive (USB SSD)

**Status 2026-11-01: this IS a spare, and it is proven.** The boot test below ran with
Lutan at the Pi: with the NVMe physically out the Pi booted `/dev/sda2`, `cloudflared`,
`lanna-care` and `lanna-care-test` all came up `active`, `vcgencmd get_throttled` was
`0x0`, and both sites answered `x-lanna-served-by: pi`. The NVMe was then refitted and
root re-verified as `nvme0n1p2`, with the spare present, unmounted, and
`spare-clone.timer` still armed. **No hand clone was taken first, on purpose:** the
weekly job had succeeded at 05:04 that morning, so the drive was booted exactly as the
unattended job leaves it, which is the state a real failure would rely on.

**Superseded, kept so nobody re-reads an old copy as current — status 2026-10-02:**
*"script, timer and these steps are in; the boot test has not been done, so this is not
yet a spare."* A clone nobody has booted is not a spare, and from 2026-10-02 until
2026-11-01 that was the true state. **It stayed written here after it stopped being
true, and it cost something:** on 2026-10-31 a session believed this paragraph over the
machine, told Lutan the drive was empty, and offered to wipe it for use as a rescue
disk, which would have destroyed the only spare. If you are about to act on a status
line in this file, read the Pi first — `scripts/pi/spare-clone.sh status` answers in a
second.

**What it is.** A USB SSD holding a bootable clone of the NVMe: the OS, `/etc`, and
everything that is not in git (the two env files, the `cloudflared` credentials and config,
the `lanna-care` unit, the encrypted dumps in `~/backups`). It is the quick way back from
a **dead NVMe**: minutes, not a rebuild from `setup.sh` plus hunting for secrets.

**What it is not. Read this before relying on it.** The drive sits in the same box in the
same house. Theft, fire, flood or a power surge takes the NVMe *and* the spare together.
**Drive and GitHub stay the off-site copies. The USB drive is not the backup.** Nobody
should restore the database from it when a Drive copy exists.

### One-time setup

1. Plug the drive into a **blue USB 3 port** and check it is the drive you mean:
   `lsblk -o NAME,SIZE,MODEL,TRAN` and `ls -l /dev/disk/by-id/ | grep usb`.
   Check it is not throttling: `vcgencmd get_throttled` must say `0x0` (the 27 W supply).
2. **Check the drive is real before it holds anything** (see "The first drive" below):
   `sudo apt install f3 && sudo f3probe --destructive --time-ops /dev/sdX`.
3. `sudo scripts/pi/spare-clone.sh init /dev/disk/by-id/usb-<the one from step 1>`.
   It refuses the disk the Pi booted from, refuses a non-USB disk, makes you retype the
   device name, **fails a drive slower than about 9 MB/s**, then writes a 512 MB FAT32 boot
   partition and a 64 GB ext4 root (`ROOT_SIZE=` to change) and **leaves the rest
   unpartitioned** for a data partition (the archive mirror, a separate backlog item).
   It clones, checks the clone's `cmdline.txt` names the clone's own root partition, and
   installs `spare-clone.timer`. The drive is recorded by its `by-id` name in
   `/etc/default/lanna-spare`, **never `/dev/sda`**, so a different drive that enumerates
   first is not touched. The mount by UUID requirement does not arise: nothing mounts the
   spare except the clone script, and the clone's own `fstab` uses PARTUUIDs.
4. Do the **boot test** below once, then record the date here. **Done 2026-11-01** (the
   status paragraph at the top of this section has what it showed). Re-do it after any
   change to the boot chain — a bootloader update, a new `BOOT_ORDER`, a different drive —
   not on a schedule.

### Keeping it current

`spare-clone.timer` runs Sundays 05:00, two hours after that morning's daily backup, so each clone
carries that day's encrypted dump (the dumps live in `~/backups`, which `rpi-clone`
copies like everything else; there is no separate "copy the dumps to the USB drive" step).
Missed runs fire at the next boot. It runs `rpi-clone -u`, which **cannot erase**: if the
layout no longer matches it stops and says so rather than re-initialising.

- Look: `scripts/pi/spare-clone.sh status` (prints the age; exits 2 over 9 days) and
  `systemctl list-timers spare-clone.timer`; `journalctl -u spare-clone -n 50` for a run.
- **Before an OS upgrade**, clone first: `sudo scripts/pi/spare-clone.sh`.
- Skipped: `~/photo-cache`, `~/.cache`, the npm cache (rebuildable).
- `/var/lib/lanna-spare/status.json` is `{"lastAttempt","lastSuccess","result","detail"}`
  with `result` one of `ok | failed | absent` (drive unplugged). **That file is the
  clone-age tile for the Home Assistant item**: show `lastSuccess`, go amber past 8 days
  and red on `failed`/`absent`. Nothing is built for it here; that item owns the dashboard.

### Boot test (the point of the item)

`BOOT_ORDER=0xf146` reads right to left: **6 NVMe, then 4 USB, then 1 SD**, then retry. With
the NVMe present it always wins, so to test the clone you must take the NVMe out of the
running.

1. `sudo scripts/pi/spare-clone.sh` (fresh clone), then `sudo poweroff`; wait for the LED to go dark.
2. **Unplug the power**, then remove the NVMe HAT (or its ribbon cable). Keep the USB drive in.
3. Power on. Wait two minutes. `ssh` in (the hostname and `authorized_keys` came across).
4. `findmnt /` must say `/dev/sda2`; `systemctl is-active lanna-care cloudflared` both `active`;
   `curl -sI https://lannacareforanimals.org/ | grep -i served-by` says `pi`.
5. Power off, put the NVMe back, power on, and confirm `findmnt /` is `nvme0n1p2` again.

If step 3 never gets an IP: attach a monitor. A rainbow screen or a blank one means the
bootloader found nothing bootable on USB; check `sudo rpi-eeprom-config | grep BOOT_ORDER`
and that `/boot/firmware` on the USB drive has `cmdline.txt` naming its own `PARTUUID`.

### Recovery: the NVMe is dead and you have no context

1. **Do not panic; the site is still up** through the Worker fallback (staff pages are
   slower and may show a 1102 now and then). Drive has the data; GitHub has the code.
2. Power the Pi off at the wall. Take out the dead NVMe (or leave it; USB is tried second).
3. Leave the USB drive in a **blue** port. Power on. It boots from the spare in about a minute.
4. `ssh lutan@lanna-pi.local`. Check `findmnt /` is `/dev/sda2`, then
   `systemctl is-active lanna-care cloudflared` and the `curl` from the boot test.
5. The site now runs from the spare, and **it is not noticeably slower** — measured
   2026-11-01 while booted from the USB drive: **0.10–0.35 s a page on USB against
   0.08–0.21 s on the NVMe**, because what a page costs here is network, not disk. (This
   replaces an earlier "at USB speed" warning, which overstated it and could put somebody
   off running from the spare for longer than they needed to. Running on the spare is a
   fine place to be for a few days; the reason to get off it is that it is then your only
   copy, not that it is slow.) **Fit a replacement NVMe**, then copy
   back onto it with `sudo rpi-clone nvme0n1 -f` (as in "Building the box": it erases the
   destination; read the two disk lines before typing `yes`). Reboot; `findmnt /` should be
   `nvme0n1p2`. Then re-run `sudo scripts/pi/spare-clone.sh` to make the spare current again.
6. If the spare also will not boot: `git clone` the repo, copy the two env files from the
   dev machine (not from the Pi), and follow "Pi side (once)" and `setup.sh`. The
   `cloudflared` credentials JSON can be re-created in the Zero Trust dashboard.

### Encryption: decided how (see `docs/decisions/2026-10-02-spare-boot-drive-not-encrypted.md`)

The clone holds the env files and the tunnel credentials in plain text, because a Pi
that must come back unattended after a power cut cannot wait for a LUKS passphrase. The
dumps in it are already age-encrypted (`.dump.age`; the key is not on the Pi). So keep
the drive **plugged into the Pi and out of sight**, never lend or post it, and treat a
lost or stolen drive like a lost laptop: rotate the secrets in the decision's list.

### The first drive (2026-10-02): a counterfeit, rejected

The first USB SSD tried sold itself as 2 TB (`idVendor=048d idProduct=1234`, product
`VendorCo ProductCode`, enumerating at USB 2 speed). A raw `dd` to it ran at **40 to 50 kB/s**
(a healthy USB 2 link does 30 MB/s or more) and `mkfs.ext4` of the full size ran over half an
hour without finishing. `init` now fails a slow drive for this reason. **Use a branded
500 GB to 1 TB SSD** from a reputable shop (the clone needs about 7 GB; the archive less than
that), and run `f3probe` on it before first use.

## Drive mirror (a cache on the USB drive; Drive stays the source of truth)

**STAGE 2 IS SETTLED. Lutan, 2026-11-07, asked directly: the Pi copy is the CACHE and Drive is the
fallback.** So the app reads a file from the Pi when the mirror has it and goes to Drive on any miss —
which is what the code has always done (`src/lib/mirror-read.ts` calls itself *"a cache, not a
primary"*), so **the decision required no change and nothing to deploy.** The measurement it was taken
on is `#prr9h`, settled on the Pi on 2026-11-06: 47 files, mirror **27 ms** against Drive **14.66 s**
at concurrency 4.

**Three things the backlog item warned about therefore do not apply, and that is the half worth
knowing.** `noauto` in `/etc/crypttab` **stays**: after a power cut the mirror comes back locked and
the nightly job fails visibly, which is right for a cache and is the one thing that would otherwise
have forced an auto-unlocking key and its security cost. The Cloudflare Worker fallback **has no
disk**, and that now costs nothing, because Drive is still serving when the Pi is down. And Drive
stays a live **off-site** copy, rather than the drive beside the Pi being the only one.

**What actually reads it — because "Drive stays primary" in this heading used to suggest nothing did,
and on 2026-11-07 that sent a wrong answer to Lutan.** `MIRROR_DEST` is written for **production
only** (`scripts/pi/write-env.mjs`), and three call sites read through `src/lib/mirror-read.ts`:
`src/app/api/photos/[fileId]/route.ts`, `src/app/api/documents/[fileId]/route.ts` and
`src/lib/google/stream-video.ts`. So on production, staff photos, documents **and videos** are served
from the Pi's copy whenever it holds them. It decides nothing about who may see a file: the caller has
asked the database first, and this holds bytes only.

`scripts/pi/drive-mirror.mjs` copies everything under **every connected shelter's** Drive root
(residents, photos, documents, blood work, procedures and `Residents/Deceased/`) onto the encrypted
part of the USB drive, one folder per shelter (`<dest>/<shelters.key>`). Each run reads the shelters and
their stored Google connections from the database and decrypts them with `DRIVE_CREDENTIALS_KEY`; the
fallback shelter with no connection of its own uses `GOOGLE_OAUTH_*` and `GOOGLE_DRIVE_ROOT_FOLDER_ID` from
`.env.deploy.production`. A connected shelter it could not copy is named and fails the run
(`docs/decisions/2026-11-29-drive-mirror-multi-shelter.md`). `--plan` copies nothing and says, per shelter,
what a run would do and whether its token works.

- **It never writes to Drive.** Read-only calls only. This is a rule, written in the script's header.
- **Incremental.** A file is copied when it is new or its Drive `modifiedTime` changed, so a
  regenerated archive PDF or `index.html` is picked up.
- **Nothing is ever deleted from the drive.** A file that vanishes from Drive stays here and is
  logged in `_mirror/gone.log`. A renamed file appears at its new path; the old copy stays.
  Google Docs, Sheets, Slides and Drawings are saved as PDF. Shortcuts are skipped.
- **Google files that are not Docs editors — a Form, a Site, a Jamboard, a Map — are SKIPPED and
  named in the log every run.** Drive has no file behind them to export, so there is nothing to copy
  and no retry would help. They count as `skipped`, never `failed`. Before 2026-11-04 the mirror
  asked Drive to export every native file as a PDF, Drive answered `HTTP 400` for these, and because
  **any** failed file makes the run exit 1, two such files in `Admin/Bulk Uploads` turned the nightly
  unit permanently red while 1,104 of 1,107 files were copying perfectly. **A light that is always
  red cannot report a real failure** — that was the fault, not the copying
  (`docs/decisions/2026-11-04-drive-mirror-skip-unexportable.md`).
- **A download cut off mid-file is retried twice** before it counts as failed. A `4xx` is not
  retried: the file will not appear by asking again.
- **Layout:** `/mnt/lanna-mirror/<shelter>/<same folders as Drive>/`; state in `_mirror/`.

### One-time setup (Lutan, on the Pi)

**Run end to end on this Pi for the first time on 2026-11-04**, which is where the three
corrections below came from — each of them stops the install dead, and each only shows up when
someone actually types the commands.

The clone uses the first 64 GB of the 1.8 TB drive (`sda1`, `sda2`); the mirror goes in a third,
**encrypted** partition made from the free space. The clone half stays unencrypted on purpose
(`docs/decisions/2026-10-02-spare-boot-drive-not-encrypted.md`).

1. Make partition 3 from the free space. **Read the drive's own `by-id` path first** —
   `ls -l /dev/disk/by-id/ | grep usb`, or `cat /etc/default/lanna-spare`, which records the drive
   the clone actually uses — then `sudo fdisk /dev/disk/by-id/usb-<that one>`, `n`, `p`, `3`,
   defaults, `w`, then `sudo partprobe`. This does not touch `sda1` or `sda2`.
   **Why this step names no drive** (changed 2026-11-01): it used to carry one particular drive's
   `by-id` string. That is wrong twice over. `fdisk` is destructive, and a hard-coded device in a
   destructive command is a command that quietly points at the wrong disk the day the drive is
   replaced — which is the same reason this section already says to mount **by UUID**, never
   `/dev/sda`, and why steps 2 and 3 take `<that partition's by-id path>` rather than a literal. And
   a `by-id` string carries the drive's serial number, which does not belong in a public repository.
2. **Install `cryptsetup-bin` first** — `sudo apt install cryptsetup-bin` — because it is not on the
   Pi and this step opens with a `cryptsetup` command (`sudo: cryptsetup: command not found`).
   **`cryptsetup-bin`, NOT the full `cryptsetup` package, and the reason is the opposite of the
   obvious choice:** the full package adds initramfs hooks and boot-time unlocking, which is exactly
   what this design refuses — the volume is `noauto` so that a power cut never leaves the Pi waiting
   at a passphrase prompt — and installing it would regenerate the initramfs on a box serving
   production, for a feature we do not want. The kernel side is already fine (`dm-crypt` is present
   and loads on first use), so the binary is the whole gap. **The trade-off worth knowing:** without
   the full package nothing acts on `/etc/crypttab`, so the entry added in step 3 is a *record* of
   the LUKS UUID rather than something systemd runs — which changes nothing, because `noauto` meant
   it would not run at boot anyway.
   Then: `sudo cryptsetup luksFormat <that partition's by-id path>` (choose a passphrase; store it
   with the backup key, not on the Pi), `sudo cryptsetup open <path> lanna-mirror`,
   `sudo mkfs.ext4 -L lanna-mirror /dev/mapper/lanna-mirror`.
3. Mount **by UUID**, never `/dev/sda3`: `sudo blkid` for the ext4 UUID inside the mapper, and
   `sudo mkdir /mnt/lanna-mirror`. Add to `/etc/crypttab` the partition's **LUKS UUID** with the
   option `noauto`, so a power cut never waits for a passphrase. After a reboot the mirror is simply
   not mounted and the job fails visibly (below); unlock with `sudo cryptsetup open` + `sudo mount UUID=<uuid> /mnt/lanna-mirror`.
   **Then hand the mount point to the user the service runs as, or the first run dies with a
   permission error:** `sudo chown $USER:$USER /mnt/lanna-mirror && sudo chmod 700 /mnt/lanna-mirror`.
   `drive-mirror.service` carries `User=__USER__` while `sudo mkdir` leaves the directory root-owned,
   so a write test as that user fails before the mirror ever starts. **`700` rather than the default
   `755`, for reasons that are checkable rather than taste:** the volume holds medical history and
   names carers and adopters; the **production** app service runs as that same user, so stage 2 can
   still serve from it; and the **test** service runs as root, which must always read Drive and never
   the Pi copy — so shutting it out is the intended effect, not collateral.
4. Install the timer. **`cd` to the repository on its own line, as a separate command** — the `sed`
   below substitutes `$PWD`, and a shell expands `$PWD` *before* it runs a `cd` placed beside it, so
   `cd ~/repo && sudo sed -e "s|__REPO__|$PWD|g" …` writes whoever's **old** directory into the unit
   file:
   ```
   cd ~/Animal_Shelter_App
   sudo sed -e "s|__REPO__|$PWD|g" -e "s|__USER__|$USER|g" scripts/pi/drive-mirror.service | sudo tee /etc/systemd/system/drive-mirror.service
   ```
   **Read the unit it prints before going on** and check `WorkingDirectory=` and `User=` are what you
   expect. Then `sudo cp scripts/pi/drive-mirror.timer /etc/systemd/system/`,
   `sudo systemctl daemon-reload`, `sudo systemctl enable --now drive-mirror.timer`.
   Run once now with **`--no-block`**: `sudo systemctl start --no-block drive-mirror.service`, then
   watch `journalctl -u drive-mirror -f`. Without `--no-block` the terminal hangs for the whole first
   sync — it is a `oneshot` with `TimeoutStartSec=6h`, and the first run pulls the entire tree (about
   25 minutes and 1,104 files on 2026-11-04).

Free space first: `df -h /mnt/lanna-mirror`. On dev the tree measured 1.1 GB (934 files, 2026-10-29);
production's was not measured, but the partition is over 1.7 TB.

### Is it working?

`node scripts/pi/drive-mirror.mjs --dest /mnt/lanna-mirror --status` prints
`{"lastAttempt","lastSuccess","result","detail","counts","shelters","disk"}` (the file is `_mirror/status.json`; `disk` is the mirror's size, the disk's used and free bytes and a sample a day, #pigrw).
`systemctl list-timers drive-mirror.timer`. If the drive is locked or unplugged the unit fails
and the status stays at the last good time.

**For the Home Assistant item (not built here): the "last mirror sync" tile** reads
`lastSuccess` from `/mnt/lanna-mirror/_mirror/status.json`, and should go amber after 2 days and
red after 4, the way `spare-clone.sh status` ages the clone.

### Shelter export job (a shelter's own data, asked for in the console)

`scripts/pi/shelter-export-job.mjs` performs the exports a product administrator asks for on the platform console's Close tab
(`docs/decisions/2026-12-05-shelter-export-job.md`, migration `0487`). Every 10 minutes it claims the oldest pending request, runs
`scripts/shelter-export.mjs` for that shelter, uploads the two **plain** files to the private Supabase bucket `shelter-exports`
and deletes them from the drive at once. It deletes the stored copy after 7 days, or an hour after both files were taken through
the link (`docs/decisions/2026-12-07-shelter-leave-export.md`). It uses the Pi's `.env.deploy.production`: the service-role key for the request rows and the bucket,
and `SUPABASE_DB_URL` for reading the shelter's rows with `psql`. The Pi holds **no** Management API token and must not be given one
(`docs/decisions/2026-12-07-export-project-scoped-route.md`). **Updating an installed job** is the ordinary Pi deploy of the release that carries it, after
`0495` is applied to production: the timer runs the script from the checkout, so no unit changes. Install, after `0487` is applied to production and the drive is mounted:

```
cd ~/Animal_Shelter_App && git pull
sudo sed -e "s|__REPO__|$PWD|g" -e "s|__USER__|$USER|g" scripts/pi/shelter-export-job.service | sudo tee /etc/systemd/system/shelter-export-job.service
sudo cp scripts/pi/shelter-export-job.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now shelter-export-job.timer
```

Read the unit it prints (`WorkingDirectory=`, `User=`) before the next lines. Check: `node scripts/pi/shelter-export-job.mjs --plan`
(writes nothing), `node scripts/pi/shelter-export-job.mjs --status`, `systemctl list-timers shelter-export-job.timer`.

### Restoring a folder to Drive by hand

Stay calm: the mirror is a plain folder tree, and Drive is untouched by it.

1. Unlock and mount (step 3 above). Find the folder under `/mnt/lanna-mirror/<shelter>/`,
   for example `Residents/Deceased/<Name> (<ID>)/`. Files deleted from Drive are listed in `_mirror/gone.log` (with their old path). Each night the run also sends that list (from `state.json`) to the database (`drive_mirror_gone`, migration 0562), and Management → Drive links says, on a missing record, that the Pi still has the file and where. After restoring, use **Repoint** there with the new file's link: a restored copy gets a new Drive id. This reaches the Pi with the next Pi release, and the migration must be applied to that database first.
2. Copy it to a computer (`scp -r lutan@lanna-pi.local:/mnt/lanna-mirror/lanna/<folder> .`).
3. In the shelter's Drive, open the matching parent folder and drag the copied folder in
   (Drive: New, then Folder upload). Keep the **folder names exactly** as they were: the app finds
   residents by folder name.
4. Files restored this way get new Drive IDs, so photos that the app linked by ID need re-attaching
   (or the resident's records re-linked); that is a repair job, not a copy job. Tell the developer which resident.
5. The next nightly run copies the restored files under the new IDs and leaves the old copies in place.

## The dev machine is gone

**Not a decision yet.** This section records what the runbook assumes and what losing the
dev PC would cost (`#pistb` t1, measured 2026-12-18). The options at the end are waiting for
Lutan's answer; nothing here changes custody until he gives it.

### Where `.env.deploy.production` exists (names compared, values never read)

- **Dev PC, main checkout** — established by `ls` and by reading key *names* only: 40 names,
  6,741 bytes, last written 2026-12-18.
- **Home Pi, `~/Animal_Shelter_App/`** — established over `ssh lanna-pi-mesh` with `ls -l` and
  key *names* only: mode 600, 29 names, 4,331 bytes, written **2026-12-08**. **It is a stale,
  partial copy**: 15 names exist only on the PC (among them `CLOUDFLARE_API_TOKEN`,
  `CLOUDFLARE_PURGE_TOKEN`, both extra zone ids, `SHELTER_ID`, the four `BACKUP_R2_*` names,
  `LABEL_DRAFT_*`), and 4 older names exist only on the Pi (`SUPABASE_DB_URL`,
  `GOOGLE_OAUTH_CLIENT_ID/SECRET/REFRESH_TOKEN`). So **the Pi cannot stand in for the PC today**:
  it cannot deploy the Worker or purge the cache.
- **The Pi's spare boot drive** carries a clone of the Pi's copy (see "Spare boot drive"), so it
  is the same stale file, in the same house.
- **Anywhere else: not established.** No document names another copy, and no other worktree
  holds one (`C:\Development\*` was checked). If Lutan keeps one in a password manager or on
  the hardware USB, nothing in the repo says so.

**So the file exists in one building (two machines, one house).** The backup key has custody
(settled 2026-10-02); this file has none.

### What losing the dev PC costs

What keeps working: the live site, the Pi, nightly backups and the Worker's own secrets,
because those live in Cloudflare and Supabase, not on the PC.

What stops, each a step the runbooks assume the PC performs:

1. **Worker deploy** (`deploy.mjs --env production`, `release-procedure.md`) — needs
   `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID`; the Pi's copy has no API token.
2. **Pushing or rotating secrets** (`deploy.mjs --secrets`) — reads every runtime value from
   the file; the Pi's copy lacks several.
3. **Applying migrations to production** — needs `SUPABASE_DB_PASSWORD`/the management token,
   and the Supabase token is deliberately kept off the Pi.
4. **Cache purge after a release** — `CLOUDFLARE_PURGE_TOKEN` and both extra zone ids are PC-only.
5. **"Pi side (once)" and spare-drive step 6** — both say *copy the file from the dev machine*,
   and the spare-drive recovery says not to copy it from the Pi.
6. **Pi deploys** (`deploy-pi.sh`, `write-env.mjs`) and every `.env.deploy.uat`/test copy —
   also taken from the PC.
7. **Recreating Google sign-in or Drive connections** — the client secrets sit in this file.
8. **The repo itself** — git is on GitHub, so code survives; worktrees do not.

### Which keys a rebuild actually needs

- **To deploy and purge:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`,
  `CLOUDFLARE_PURGE_TOKEN`, the zone ids.
- **To push the Worker's secrets:** `SUPABASE_SERVICE_ROLE_KEY`, `ORIGIN_KEY`,
  `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, `DRIVE_CREDENTIALS_KEY`, `GOOGLE_SIGNIN_CLIENT_ID/SECRET`
  (plus the COOPERJAIDEE one), `GOOGLE_CONNECT_CLIENT_ID/SECRET`, `SEND_EMAIL_HOOK_SECRET`,
  `RESEND_API_KEY`. Several of these cannot be re-read from Cloudflare once set.
- **To migrate:** `SUPABASE_DB_PASSWORD`.
- **To keep backups running:** the `BACKUP_*` names. (The backup decryption key is separate and
  already has custody.)
- Everything else in the file is recreatable from a dashboard.

### Options (waiting on Lutan; one word answers)

- **(a) A copy on the hardware USB beside the backup key.** Zero cost, off-site if the USB
  lives off-site, one more thing to keep current.
- **(b) The password manager** (as a secure note). Zero cost, and reachable from anywhere.
- **(c) A second Pi at the shelter** (`#pistb`). Costs hardware, and still needs (a) or (b) to
  be useful, because its copy would go stale the same way.

**Recommendation: (b), then (a) as a second copy.** Either way, refresh the copy whenever
a key is added (`deploy.mjs` could warn when the file's names change; not built). A second
Pi does not close this gap by itself.

## Second Pi (later)

There is **no second connector today**. This section is for if one is ever added.

Same `setup.sh` with the **same tunnel id** and a copy of the same
credentials file. Cloudflare balances between the connectors and drops
one that stops answering. Put it somewhere with different power and
internet — the shelter itself is the obvious place — and run
`deploy-pi.sh` on both after each merge.

## Photo cache on the Pi

`/api/photos/<id>?w=160|400|1200` serves Drive's own sized copy of a public photo
(`docs/decisions/2026-10-01-public-photo-sizing.md`). On the Pi each size is also kept
in `~/photo-cache/<fileId>/<w>.jpg` (`PHOTO_CACHE_DIR`, written into
`.env.production.local` by `write-env.mjs` on every `deploy-pi.sh`), capped at 1 GiB
(`PHOTO_CACHE_MAX_MB`) with oldest-first eviction. It is disposable: not in the
backups, and `rm -rf ~/photo-cache` is always safe. The Worker fallback has no disk
and goes to Drive. To see it working: request a size twice; the second is served
from the folder with no Drive call.

On the Pi, staff (non-public) photos are also read from the Drive mirror when `MIRROR_DEST` is set (`write-env.mjs` writes it for production; `src/lib/mirror-read.ts`, `docs/decisions/2026-10-29-pi-file-cache.md`). Locked or empty mirror: Drive, as before.

## Swap (why the Pi carries 14 GB of file swap)

`next build` needs more memory than this 4 GB Pi has. On 2026-10-17 the build was
killed by the kernel three times running at **4 GB RAM + 2 GB swap**, then went
through first try with a **4 GB file-backed swap file** added and nothing else
changed. So its peak is above 6 GB; the true figure has not been measured yet
(the cause of the 2026-10-19 failures turned out to be the build cache, below).

- **The file does the work, not the zram.** Raspberry Pi OS's 2 GB swap is
  zram, i.e. compressed RAM, and adds little real headroom. `/swapfile2` (4 GB,
  on disk) is what got the build through. Check with `swapon --show`.
- `scripts/pi/setup.sh` (step 2b) creates `/swapfile2` (4 GB) and `/swapfile3` (10 GB) and their `/etc/fstab`
  lines, so a rebuilt Pi gets the 14 GB the live Pi builds on. 4 GB of file swap alone is not enough.
- `deploy-pi.sh` **refuses** to start if the box has under 13 GB of FILE-backed swap
  (`/proc/swaps`, type `file`; zram is not counted) (exit 2, before anything is touched), saying the number and why. `--force
  "why"` turns the refusal into a warning.
- The cost: a 4 GB machine permanently carrying 4 GB of disk-backed memory for one
  stage of one command. The alternative that removes the demand instead of housing
  it is not typechecking on the Pi; that waits on the measurement above
  (`docs/decisions/2026-10-18-pi-deploy-safety.md`).

- **Priority matters.** `setup.sh` writes `/swapfile2` with `pri=200`, above zram. zram is compressed RAM and spends RAM to save RAM; the disk file should be used first. Without `pri=` a rebuilt Pi gets the file *below* zram.
- **Build cache.** `deploy-pi.sh` deletes `.next/cache` when it exceeds 1 GB (it prints what it removes). Diagnose with `du -sh .next .next/cache node_modules`.

## Edge cache notes

The Worker caches anonymous GETs of `/`, `/adopt…`, `/our-work…`,
`/foster…`, `/volunteer…`, `/donate…` for 10 minutes per Cloudflare data
centre, per `locale` cookie. A change on `/admin/website` or to a
resident's public profile can therefore take up to 10 minutes to appear
to visitors (staff, being signed in, always bypass). Photos are cached
separately by the proxy's own headers (a day). To flush early: Cloudflare
dashboard → Caching → Configuration → **Purge Everything** (free; the
edge cache and the photo cache both go).

**`/_next/static/**` is cached for a year and never revalidated** (`immutable`).
If Cloudflare stores a 404 or half-written file for a stylesheet while a deploy is
rewriting `.next`, that edge serves an unstyled app for a year (found 2026-10-17;
it looked fine from the laptop and broken on a phone). `deploy-pi.sh` now ends by
fetching the served stylesheet and comparing it with the build
(`scripts/pi/check-assets.mjs`) and fails loudly if they differ; the fix is a manual
**Purge Everything** (`docs/release-procedure.md`, "Purge the Cloudflare cache").

## Keeping the Supabase token off the Pi

`SUPABASE_ACCESS_TOKEN` runs arbitrary SQL against both Supabase projects through the
Management API. Nothing on the Pi needs it: the running app never reads it, and the daily
backup only used it to look up the pooler host, which `SUPABASE_DB_URL` replaces. The app
and the backup run as the same Pi user, so a token on the Pi is a token a compromised app
process can read.

- **`.env.local` is never copied to the production Pi.** Everything the Pi needs, the Google
  Drive set included, goes in the Pi's own `.env.deploy.production` (`.env.deploy.production`
  is layered over `.env.local` on the dev machine, so copy the Drive lines into it there and
  scp that one file). The test clone is the one exception and holds the dev `.env.local`,
  with the token line deleted.
- **The Pi refuses to carry the token.** `scripts/pi/check-no-forbidden.mjs` runs from
  `setup.sh`, `setup-test.sh` and `write-env.mjs` (so every `deploy-pi.sh`) and stops, naming
  the file and the variable but never the value, if any env file in the checkout sets it.
  The list is the `neverOnPi` flag in `scripts/lib/runtime-config.mjs`.
- **Order matters when taking it off an existing Pi.** The daily backup uses the token until
  `SUPABASE_DB_URL` is set, and a failed backup writes only to `~/backups/backup.log`.
  Set `SUPABASE_DB_URL` in `.env.deploy.production`, run the backup by hand, confirm a new
  dump appeared, and only then delete the token line from every file. Then rotate the token.

## Moving the app to its own user (one time, on the Pi)

Until 2026-10-22 the app ran as your own user, the same one that owns the backups. Now it
runs as `lannacare-app` (production) and `lannacare-test` (test): accounts that cannot log
in, own nothing but the two small caches, and can read only the built site and their own
settings file. Nothing changes for visitors. You do this once; it can be repeated safely.

**Do the test copy first, then production.** Open a terminal on the Pi (ssh in, as usual).

1. Update the test copy and run its setup:

   ```bash
   cd ~/Animal_Shelter_App_test && git fetch origin && git reset --hard origin/main && ./scripts/pi/setup-test.sh
   ```

   It asks for your password a few times. Near the end you should see
   `lanna-care-test runs as lannacare-test and answers`. If you see
   `did not come up ... Putting the previous arrangement back`, the test site is back as it
   was; send the lines printed above that message to Claude and stop.

2. Check test still works: open `https://test.lannacare.org` and sign in.

3. Then production, the same way:

   ```bash
   cd ~/Animal_Shelter_App && git fetch origin && git reset --hard origin/main && ./scripts/pi/setup.sh <tunnel-id>
   ```

   You should see `lanna-care runs as lannacare-app and answers`. The site is down for a
   few seconds while it restarts. It stops with a message, and leaves the old arrangement
   running, if `.env.local` is in the production folder: move it off the Pi and run it again.

4. Check it: open `https://lannacareforanimals.org`, then run
   `ps -o user= -p $(systemctl show -p MainPID --value lanna-care)` — it should print
   `lannacare-app`. This proves the site still works *and* who it runs as:

   ```bash
   sudo -u lannacare-app ls ~/backups/lannacare
   ```

   should say `Permission denied`. That is the whole point.

5. Log out of the Pi and back in once, so your login joins the new groups (the next
   `deploy-pi.sh` needs this to clear the app's build cache).

**What the app can and cannot read now.** It cannot open `~/backups` (the encrypted dumps),
`.env.deploy.production`, your ssh keys or anything else in your home. It still holds what it
must to run: the settings file it is given (`.env.production.local`, which carries the
database service key and, for now, the Google Drive token the backup borrows). Both are
readable by the app. See `docs/decisions/2026-10-22-pi-app-own-user.md`.

**Going back:** `sudo sed -i 's/^User=.*/User=lutan/;/^Group=/d' /etc/systemd/system/lanna-care.service && sudo systemctl daemon-reload && sudo systemctl restart lanna-care`
(same for `lanna-care-test`). The app reads fine as you; only the protection is lost.

## Google Drive buckets (2026-11-07)

Each environment writes into its own folder inside the one Drive account: **Production**, **UAT** and **Test**
roots under the old shared root. `GOOGLE_DRIVE_ROOT_FOLDER_ID` points an environment at its bucket (values and
files in `docs/decisions/2026-11-07-drive-buckets.md`); change it in the environment's secret file and restart the
service. UAT's bucket is empty until UAT's data restore copies Prod into it. Sorting was done by
`scripts/drive-partition-tree.mjs` then `scripts/drive-remap-ids.mjs --env test`.

**The buckets cost the mirror one full re-pull, and the old copies stay. Measured 2026-11-07.**
`drive-mirror.mjs` skips a file only when its Drive `modifiedTime` **and** its path are both unchanged
(`prev.path === want`), and its layout is `<dest>/<shelter>/<Drive path>`. Sorting the tree into
buckets changed every file's path, and pointing production at the Production bucket changed the root as
well, so the first run after 2026-11-07 treats the whole tree as changed and copies it again — about
**915 files / 1.1 GB** for the Production bucket, in one re-pull rather than two, because the sort and
the root switch happened the same day. **Nothing is deleted:** the old pre-bucket copy stays on disk
beside the new one, by the rule in the script's own header, so the mirror's footprint roughly doubles.
That is affordable, and it was checked rather than assumed — `/mnt/lanna-mirror` is **1.8 TB with
1.3 GB used and 1.7 TB free** (`df -h /mnt/lanna-mirror`, 2026-11-07), so the re-pull takes it to about
2.4 GB.

**Reads do not break while it happens, in either direction.** `src/lib/mirror-read.ts` resolves a file
by its Drive **id** through `_mirror/state.json`; a Drive id survives a move, and the old copy is still
on disk until the entry is rewritten, so a request hits the old path before the run and the new path
after it. `src/lib/photo-cache.ts` is keyed by file id too and is untouched.

**If you are reading this because the encrypted partition grew, this is why.**
`du -sh /mnt/lanna-mirror/lanna` and `cat /mnt/lanna-mirror/_mirror/status.json` confirm it (a run
reporting a large `changed` count once, then `same` thereafter). Nothing needs clearing, and the kept
old copy is the one thing a mirror exists for.

## UPS staleness setting (`MAXAGE`)

**Effective value: 25 seconds, set in `/etc/nut/upsd.conf` (since 2026-12-03).** NUT 2.8.1 (Debian
`2.8.1-5+deb13u1`, read from the installed man pages `upsd.conf(5)` and `upsmon.conf(5)` on the Pi)
defines `MAXAGE` only in `upsd.conf`: how long `upsd` lets the driver stop answering before it calls
the data stale (default 15 s). `upsmon.conf` has no such directive, so the old line there was rejected
at every start (`invalid directive MAXAGE 25`, 2026-11-29 and 2026-12-01) and the default applied.
To tune it, edit `upsd.conf` and restart `nut-server`. `upsmon`'s own limit is a separate
`DEADTIME` (default 15 s), unchanged. Script: `scripts/pi/move-nut-maxage.sh`; decision:
`docs/decisions/2026-12-02-nut-maxage-belongs-in-upsd-conf.md`. **Run on 2026-12-03 and verified from the Pi: `upsd.conf`
line 5 is `MAXAGE 25`, `upsmon.conf` has none, both services are active, and no `invalid directive`
line has been logged since that restart (the 4 historic ones, 2026-11-29 and 2026-12-01, stay in the
journal). Both files are backed up on the Pi as `*.bak-maxage`.**
