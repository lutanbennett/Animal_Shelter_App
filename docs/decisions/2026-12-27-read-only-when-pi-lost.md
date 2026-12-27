# Read only when the Pi is lost, and no more "You're offline" bar (#pirdo)

2026-12-27, `claude/pirdo-readonly`. Supersedes the offline-banner half of `2026-10-01-confirm-dialogs-and-offline-banner.md`.

## The banner is removed outright
`OfflineBanner` switched on from `navigator.onLine` and from any rejected fetch, on every page, so it flashed on login and on
the public site. No version of the device-offline message could be shown not to flash without measuring browsers we do not
have, so none was kept. The stocktake sheet's own "no signal" message is separate and unchanged.

## How the Worker knows
`GET /api/pi-status`, answered by the Worker and never proxied (`worker/pi-status.mjs`): a `HEAD` to the Pi's `/api/version`,
5 s limit, down on a throw or any `ORIGIN_DOWN_STATUSES`; an app 500 is "up". Kept 8 s per isolate. No new paid service,
no stored flag. With `ORIGIN_HOST` empty the Worker is the app, so it answers up.

## How a signed-in page learns it
`PiLostNotice` (mounted only for a signed-in login, never on the public site) asks every 30 s while the tab is visible,
again 3 s after one bad answer, and every 5 s while lost. **Two bad answers in a row** before anything changes. A failed
request is not "lost": the phone's own signal is not the Pi. Cost: about 120 Worker requests an hour per open tab, of the
free plan's 100,000 a day.

## What read only turns off
Everything on the page: every other child of `<body>` is `inert`. It can be read and scrolled; nothing can be pressed or
typed. Chosen over disabling saves one by one, which would mean finding every button in about 125 action files and missing the
next one. Links are off too, and lose nothing: the Worker refuses app pages while the Pi is away.

A save already in flight, or pressed before the first poll notices, gets the Worker's `pi-unavailable` / `pi-timeout`
answer. If a fresh check agrees the Pi is lost, the answer is **held** rather than handed to Next, which would throw and
replace the page, losing what was typed. The notice says the save was not sent (or may not have been).

## Recovery
The next good answer removes the notice and the lock. If a save was held, a line stays with a Reload button: the held
press never finishes. It is not replayed, since the person was told it was refused.

## Limits
- A save in the first seconds, answered 502/504 while a check still says up, ends as it did before.
- A form with typed text that was not saved stays on screen but is locked until the server is back.
- The stocktake sheet's counting is locked too while the Pi is lost (not when only the phone loses signal).
- `deploy.mjs --env test --pi-host=<name>` points one test deploy at a host that is not there, to watch this.
