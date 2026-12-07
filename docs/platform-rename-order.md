# Renaming the platform's `Lannacare` names to `cooperjaidee`: the measurement and the order (`#rnmcp`)

**Status: PROPOSED, 2026-12-07. Nothing has been renamed. Nothing below is to be done until Lutan has approved the order.**

## The recommendation in six lines

1. **The Pi** becomes `cooperjaidee-pi`, new SSH shortcut added beside the old one first.
2. **The three tunnel hostnames** move to `pi.cooperjaidee.org`, `test-pi.cooperjaidee.org`, `uat-pi.cooperjaidee.org`.
3. **The two platform test addresses** move from `cooperjaidee-test.lannacare.org` / `cooperjaidee-uat.lannacare.org` to `test.cooperjaidee.org` / `uat.cooperjaidee.org`.
4. **The Workers**, last, become `cooperjaidee-test`, `cooperjaidee-uat`, `cooperjaidee`: renamed in place, after a trial on a throwaway Worker.
5. **`test.lannacare.org` and `uat.lannacare.org` stay.** This differs from the backlog item, which lists them. They are the Lanna shelter's own test and UAT addresses on the shelter's own domain, decided "unchanged" on 2026-11-15 (`docs/decisions/2026-11-14-cooperjaidee-hostnames.md`), and the account-move runbook says never rename the shelter's things.
6. Each step is separate, on its own day, and can be undone before the next starts.

## Constraints

| # | Constraint | State read on 2026-12-07 |
|---|---|---|
| C1 | **No step on the same day as an account move, and none until the moves are finished.** | **NOT CLEAR.** `#acctm` is open. The repository is still owned by the personal GitHub login (`gh repo view`) and the Cloudflare account still carries the personal login's name (`wrangler whoami`). Which of the moves have been done was not established beyond those two. |
| C2 | **No step during a release.** Check `gh pr list` and `docs/releases/` on the day. | Last release 0.54.0, 2026-12-06 (`docs/releases/`). No release PR open (#2147 and #2148 are feature PRs). |
| C3 | **No deploy of an environment between renaming its Worker in Cloudflare and merging the new name.** A deploy with the old name would create a second Worker and could take the addresses to it. | Applies from step 4. |

## Inventory

**The rule for history: a document that records what was true on a date keeps the name that was true on that date.** History is `docs/releases/`, `docs/test-plans/`, `docs/decisions/`, `docs/decisions.md`, `docs/uat/`, dated reviews, past entries in `src/lib/releases.ts` and applied migrations. None of these is ever edited by this rename.

### Worker names

| Name | Where it is read | Live or history |
|---|---|---|
| `lanna-animal-care`, `-test`, `-uat` | `wrangler.jsonc` (top-level `name` and three `env.*.name`) | **Live** |
| all three | `src/lib/platform/worker-domains.ts` (`WORKER_FOR_ENV`: which Worker the product console attaches a shelter address to) | **Live, at runtime** |
| `lanna-animal-care` | `package.json`, `package-lock.json` (package name; no tie to the Worker) | Live, cosmetic |
| `lanna-animal-care` | `scripts/deploy.mjs` (inside a comment quoting an old error) | History inside a live file; leave |
| all three | `docs/shelter-settings-registry.json` (reason text of one exempted file) | **Live file.** Read by `scripts/check-no-lanna-literal.mjs` and `scripts/check-shelter-settings.mjs` (CI checks), not by the app. Only the prose names the Workers. |
| all three | `README.md`, `docs/domain-checklist.md`, `docs/account-move-runbook.md`, `docs/google-cloud-inventory.md`, `docs/uat-finalisation.md`, open items in `docs/backlog.md` | Live documents |
| all three | 46 of the 59 files naming `lanna-animal-care` | History |

Live places no file can tell you:

| Place | What was found | How and when |
|---|---|---|
| Worker secrets | test: 19 names, uat: 9, production: 23 | `wrangler secret list --env …`, 2026-12-07 (names only) |
| Deployments | all three exist, last deployed 2026-12-06 | `wrangler deployments list`, 2026-12-07 |
| Cron | configured on test and production (`*/15`), none on uat | `wrangler.jsonc`. **Live triggers not established.** Page: Workers & Pages → the Worker → Settings → Triggers. |
| Custom domains | configured as in `wrangler.jsonc`, plus any the console attached | **Live list not established.** Page: Workers & Pages → the Worker → Settings → Domains & Routes. |
| Git-connected builds | not expected (deploys are by `deploy.mjs`) | **Not established.** Same Settings page, "Build". |
| Account | one Cloudflare account holds all three zones, all three Workers and the tunnel | `docs/account-move-runbook.md` step 0, read 2026-12-06 |

### Hostnames

All seven resolved at 1.1.1.1 on 2026-12-07, to Cloudflare's proxy. `pi.`, `test-pi.` and `uat-pi.` answer **403** to a stranger; `test.` and `uat.` answer **200**; `cooperjaidee-test.` and `cooperjaidee-uat.` answer **307** to `/platform/about`.

| Name (`.lannacare.org`) | Where it is read (live) | Moves? |
|---|---|---|
| `pi`, `test-pi`, `uat-pi` | `wrangler.jsonc` `ORIGIN_HOST`; `scripts/pi/cloudflared-config.yml` and the Pi's `/etc/cloudflared/config.yml` (read over SSH 2026-12-07: all three present); Cloudflare DNS; the WAF custom rule on the `lannacare.org` zone; `scripts/pi/setup*.sh` messages; `scripts/check-site-hosts.mjs`; `docs/pi-hosting.md` | Yes, step 2 |
| `cooperjaidee-test`, `cooperjaidee-uat` | `wrangler.jsonc` routes, `PLATFORM_HOST`, test's `STATUS_ALERT_SITE`; `scripts/lib/purge-zones.mjs`; `shelter_hosts`; Supabase redirect list; **dev's Supabase Site URL is `https://cooperjaidee-test.lannacare.org`** | Yes, step 3 |
| `test`, `uat` | `wrangler.jsonc` routes, `APP_HOST`, `PUBLIC_HOST`; tunnel `httpHostHeader`; `scripts/pi/deploy-pi.sh`; `scripts/lib/purge-zones.mjs`; `scripts/purge-cache.mjs`; `scripts/pi/drill-probe.mjs`; manual and release page text; `shelter_hosts`; Supabase redirect lists; the Google Drive/Calendar connect client's redirect URIs | **No** |

Live lists outside the repository:

| Place | What was found | How and when |
|---|---|---|
| Dev `shelter_hosts` | `test.` and `cooperjaidee-test.` both have rows | `node scripts/check-deployed-hosts.mjs --env test`, 2026-12-07 |
| Dev Supabase redirect list | `localhost:3000`, `test.` (callback and `/**`), `lannacare.org` (stale), `cooperjaidee.org`, `cooperjaidee-test.` | same run |
| UAT and production `shelter_hosts` and redirect lists | **Not established**: this worktree holds no values file for either. The same script with `--env uat` / `--env production` from the main checkout reads them. | |
| Google sign-in clients | Their redirect URI is the Supabase project's own callback, so **no hostname rename touches them** | `docs/google-cloud-inventory.md` (read 2026-10-09 and 2026-11-08) |
| Google Drive/Calendar connect client | 19 redirect URIs of the form `<host>/admin/google/callback`, including `test.` and `uat.` | Same document, dated 2026-11-21; **the values themselves were never read.** Page: Google Cloud console → project `cooperjaidee` → Google Auth platform → Clients → the Web client. |
| WAF rule | **Not established live** (the 403 could come from the rule or from the Pi's own key check). Page: Cloudflare → `lannacare.org` → Security → Security rules. | |

### The Pi

| Name | Where it is read (live) | Notes |
|---|---|---|
| `lanna-pi` (the Pi's own hostname, confirmed by `hostname` over SSH 2026-12-07) and `lanna-pi.local` | `docs/pi-hosting.md`, `docs/release-procedure.md`, `docs/domain-checklist.md`, `docs/self-hosted-model-runbook.md`, `docs/uat-finalisation.md`; his `~/.ssh/config` (`Host lanna-pi.local lanna-pi`) and allow rule `Bash(ssh lutan@lanna-pi.local *)` | |
| `lanna-pi-mesh` (an SSH shortcut on his PC) | the same documents; `scripts/check-backlog-waiting.test.mjs` (sample text only); his `~/.ssh/config` and allow rule `Bash(ssh lanna-pi-mesh *)` | Read 2026-12-07 |
| `/tmp/lanna-pi-build.lock` | `scripts/pi/deploy-pi.sh` | A file path, not the hostname. Nothing depends on the two matching. |
| 30 of the 38 files naming `lanna-pi` | | History |
| Meshnet device name | **Not established.** Page: the NordVPN app → Meshnet → the Pi. | |

## Can a Worker be renamed at all?

**Cloudflare offers an in-place rename; what travels with it is not documented.** Read 2026-12-07:

- The Workers API has a stable Worker ID with a changeable `name` (`PATCH /accounts/{account}/workers/workers/{id}`, beta), and the 4 September 2025 changelog says Terraform can now rename a Worker without destroying and recreating it.
- No page says whether secrets, custom domains, cron triggers or version history follow.
- A deploy under a new name in `wrangler.jsonc` is a different matter: it targets a Worker by that name, so it would make a new, empty one.

So the runbook's "a new name is a new Worker" holds for **editing the config**, and perhaps not for **renaming in Cloudflare first**. Step 4 settles it on a throwaway Worker. Renaming in place is preferred because secrets cannot be read back out of a Worker: standing a new one beside the old means every secret must be re-pushed from the values files, and one set only by hand would be lost.

## The order

"His hands" means a dashboard or his own PC. "Stream" means a Claude session can do it.

### Step 1. The Pi (lowest risk: nothing the public touches)

| | |
|---|---|
| Do | **His hands:** add `Host cooperjaidee-pi cooperjaidee-pi-mesh` entries to `~/.ssh/config` beside the old ones, and allow rules for the new shortcut. Then on the Pi `sudo hostnamectl set-hostname cooperjaidee-pi` and the matching line in `/etc/hosts` (not covered by the Pi's passwordless sudo), and rename the device in Meshnet. **Stream:** change the live documents. |
| Must change together | If Meshnet's name changes, the `HostName` in both SSH entries, in the same sitting. |
| Check first | That nothing on his router or the Meshnet entry addresses the Pi by the old name (not established). |
| It worked | `ssh cooperjaidee-pi-mesh hostname` prints the new name; the three services are running; the three sites load. |
| Way back | `hostnamectl set-hostname lanna-pi`; the old shortcuts were never removed. Remove them a few weeks later. |

### Step 2. The three tunnel hostnames (test first, then UAT, then production)

| | |
|---|---|
| Do, per environment | **His hands first:** a WAF rule on the `cooperjaidee.org` zone blocking the new host without `x-origin-key` (the existing rule is per zone and does not cover it). Then a proxied DNS record for the new host pointing at the same tunnel. **Stream (his hands for `/etc` and the cloudflared restart):** add the new ingress entry **beside** the old one, same `httpHostHeader`. **Stream:** change `ORIGIN_HOST`, merge, deploy test or UAT. **His:** the production deploy. |
| Must change together | WAF rule, then DNS, then tunnel entry, then `ORIGIN_HOST`. In that order nothing ever points at a missing name. |
| Not needed | Google, Supabase or `shelter_hosts`: visitors never see these hosts. |
| It worked | `x-lanna-served-by: pi` on that environment's `/login`; the new host answers 403 to a stranger. If it says `worker`, the Worker has fallen back and the step has **not** worked, although the site still loads. |
| Way back | Set `ORIGIN_HOST` back and deploy. The old entries are still there. Remove them only after one full release. |

### Step 3. The platform's test and UAT addresses

| | |
|---|---|
| Do, per environment | **Stream:** add the new route beside the old; add the `shelter_hosts` row (matching the old row, which belongs to no shelter: migration `0474`); add the new zone to `scripts/lib/purge-zones.mjs`. **His hands:** add `https://<new>/auth/callback` to that Supabase project's Redirect URLs (dashboard field only), and for dev change the Site URL; add `<new>/admin/google/callback` to the connect client **only if** the old platform host is listed there. Deploy. Then **stream:** switch `PLATFORM_HOST` and `STATUS_ALERT_SITE`, deploy. |
| Must change together | Redirect URL and `shelter_hosts` row **before** `PLATFORM_HOST` points at the new name, or sign-in there lands on the wrong site or shows nothing. |
| Decide in this step | The purge token for test and UAT is limited to `lannacare.org`; purging the new hosts needs a token covering `cooperjaidee.org`, which is also production's platform zone. Recommended: do not widen it; let the new test hosts go unpurged and say so in the script. |
| It worked | `check-deployed-hosts.mjs` passes for that environment, and a Google sign-in on the new address stays on it. |
| Way back | Put `PLATFORM_HOST` back and deploy. The old route, row and redirect entry were kept; remove them after one release. **Add only; never edit or delete a Google redirect or touch the Google provider.** |

### Step 4. The Workers (highest risk: production sign-in and the live site)

**4a. Trial (stream).** Create a throwaway Worker with a secret, a cron and a custom domain on `cooperjaidee.org`, rename it by the API, and record what survived. Delete it. **If anything does not survive, stop and re-plan.** This is the only unknown in the order.

**4b. Rename, test, then UAT, then production, with at least a few days of test running first.**

| | |
|---|---|
| Before | List the Worker's secret names, domains and cron, and keep the list. Have the PR changing `wrangler.jsonc`, `worker-domains.ts` and their live documents green and **unmerged**. No deploy of that environment from this point (C3). |
| Do | **His hands (or a stream for test and UAT):** rename in Cloudflare. **Straight after:** merge, `deploy.mjs --env … --plan`, then deploy (production deploy is his). `--secrets` is not needed if the trial showed secrets survive. |
| Must change together | The Cloudflare name, `wrangler.jsonc` and `WORKER_FOR_ENV` in `src/lib/platform/worker-domains.ts`. If the last is missed, the product console attaches new shelter addresses to a Worker that does not exist. The Pi must be redeployed too, because it runs that code. |
| With the production rename | `package.json` and its lock file, the top-level `name`, the registry's reason text. Any allow rule of his that names a Worker (none found in his user settings, 2026-12-07). |
| It worked | Same list of secrets, domains and cron; every address loads; a Google sign-in works on each; the next cron run is recorded; attaching and detaching a trial address in the console works. |
| Way back | Rename back in Cloudflare, revert the PR, deploy. If the old Worker has meanwhile been recreated by a stray deploy, move its domains back and delete it first. |

## Not renamed

- The shelter's own domains and branding: `lannacareforanimals.org`, `lannacare.org`, including `test.`, `uat.` and the mail senders on them.
- Supabase project references. Google clients, their names and existing redirects.
- Every history file (the rule above), including the roughly forty release records and test plans.
- Not in this item, left as they are: the Pi's service names (`lanna-care*`), its clone folders (`Animal_Shelter_App*`), the tunnel name and token names (these ride with the account moves), `x-lanna-served-by`, the manual's PDF file name.
