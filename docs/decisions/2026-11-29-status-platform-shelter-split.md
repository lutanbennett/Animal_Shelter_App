# System status: platform versus shelter (#stspl, with #pjmal folded in)

2026-11-29. Lutan asked which indicators belong on a **platform** status page and which on a **shelter** one
(confirmed the same day: platform versus shelter). One health report fed one shelter page and mailed every red to
one list of admins, so a shelter administrator was shown, and mailed about, the Pi's UPS, the spare boot disk and the
Cloudflare tokens: things they cannot see, reach or fix, and that affect every shelter at once.

## The test

For each check: **can the person reading this act on it, and is it about their shelter's data?** Both yes is a
shelter tile. Anything else is the platform's: it reaches the product administrators **once**, not each shelter's
admins. `both` is a check with a platform half and a shelter half.

## The sort (declared once, in `src/lib/status/scope.ts`)

| Check | Scope | Why |
|---|---|---|
| `database` | platform | One database serves every shelter; a shelter admin can do nothing about it. |
| `drive` | **shelter** | The shelter's own Google Drive connection. Their data, and they fix it by reconnecting in Settings. |
| `migrations` | platform | Schema against deployed code: a deploy fault. |
| `release` | platform | What is deployed and waiting: the operator's schedule, the same for everyone. Arguable (users notice a release), but nobody at a shelter can act on this tile. |
| `releaseMail` | platform | One Worker mail binding for the platform. |
| `backup` | platform | Arguable the other way: it holds the shelter's data. But it is one nightly dump of the shared database, and nothing a shelter admin does restarts it. Both halves of the test must be yes; the first is no. |
| `origin` | platform | The Pi that serves every shelter. |
| `cronJobs` | platform | The scheduled database jobs run once for the platform. |
| `ups` | platform | The Pi's battery. |
| `driveMirror` | **both** | Whether the mirror runs at all is the platform's (the Pi, its encrypted disk). Whether **this shelter's** Drive was copied last night is the shelter's, reported per shelter from the mirror's own `status.json` (`shelters`, since #mrmlt). |
| `spareClone` | platform | The Pi's spare boot disk. |
| `credentials` | platform | The deployment's Cloudflare tokens. Not in the item's first-pass list (added by #1942 after it was measured). |

`scope.test.mjs` pins this table, so changing who a check is for is a visible decision.

## How it is applied, and what it is not

- **The checks run once.** `runHealthChecks()` is unchanged and still cached for a minute; the split is in how the
  one report is **drawn** (`src/app/admin/status/health-tiles.tsx`, `audience`) and **routed** (`alerts.ts`).
- **It is not access control.** `/admin/status` keeps its Admin gate and `/platform` its product-administrator list,
  exactly as they were; no role is named. Moving a tile between pages grants and denies nothing.
- `/admin/status` now draws: Drive, Drive space, the calendar, and **Backup copy of your Drive** (the shelter's half
  of the mirror). `/platform` draws the other nine and the mirror whole. Measured on dev with an Admin login that is
  also a product administrator.

## The mail

- A platform red goes to the **product administrators** (`product_admins`), resolved by
  `worker/product-admins.mjs`, lifted out of `worker/trial-notice.mjs` so there is one resolver, not two.
- A shelter red goes to **that shelter's** admins (`adminEmailsOf`, by `roles.is_admin`, from
  `shelter-drive-tokens.ts`). Which shelter: for a per-shelter mirror row, the shelter it names; for `drive`, the
  run's own shelter header, else (the Worker cron sends none) the fallback shelter, because with no header the Drive
  check reads the environment's credentials, which are that shelter's. Every other shelter's Drive token is already
  checked and mailed per shelter by `checkShelterDriveTokens` on the same cron.
- **No migration.** `status_alert_checks.check_key` is text, so a shelter's half is one more row,
  `driveMirror:<shelters.key>`. A shelter row missing from a run (the Pi's feed not read) is left as it was, never
  "recovered" by its absence.
- **Shelter-facing words name only app screens.** `SHELTER_ADVICE` holds the two shelter lines; the Pi commands
  stay in `ADVICE`, which only the platform mail uses.
- The **test** button on a shelter's System status now mails that shelter's admins (the audience a shelter red
  reaches), not every admin.

## #pjmal: the Worker reads the Pi's two jobs

`checkDriveMirror` and `checkSpareClone` returned grey off the Pi, so the Worker's alert run never saw them. They now
ask the Pi's `/api/status/health` with `x-origin-key` and `STATUS_READ_TOKEN`, as `checkUps` did, through **one shared
read** for all three (`pi-feed.ts`: a fetch-shaped wrapper answering every caller within ten seconds from one
response). No new Pi route. Landed after the split and routing on purpose: made visible before them, both would have
mailed Raspberry Pi instructions to every shelter admin.

The feed never carries a shelter's folder name (`check-status-health.mjs` asserts it), so each shelter's half is keyed
by a **tag**, the first 16 hex of SHA-256(`<token>:<shelters.key>`). The Worker holds the same token and every key and
maps tags back; a reader with the token but not the keys learns only how many shelters there are.

**Production needs `STATUS_READ_TOKEN` set as a Worker secret** (outstanding from #upsml; Lutan's). Until then the
three Pi checks stay grey on the production Worker, and the mail never sees them.

## Not proved

The per-shelter mirror row from a real second shelter: there is no second production shelter with a connected Drive.
The path is covered by unit tests (`pi-feed.test.mjs`) and by reasoning, not by a real run.
