# Page check: /login (pgchk.t7)

Checked 2026-12-29 at 17b64edbe. Screenshots: `.local/page-checks/login/` (not in the repository). Sizing: `next dev` on this PC,
signed out (`check-phone-width.mjs` skips signed-out pages when narrowed, so a one-off Playwright script shot them at all four widths).

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none | language switch (36) | language switch (36) | n/a |
| Seen by eye | fits one screen | fine | fine | fine |

Email and password boxes are 41 px on the phone and 38 px from 768 up.

## Card gating
A signed-out page: no card-gated controls. Every control (language, sign in, forgot password, Google, how to get access, home) is open to anyone.

## Timings
Site: **test** (signed out, no card). Rounds: 3, PC CPU 18% at the end (81% at the start, so round 1 of /login is slow).

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| /login | 1861 | 1861 | 2116 | 2929 / 6380 | 0 | 21 / 904 |

## Feel
- Something useful straight away: the whole form at first paint, about 2 s.
- Page jumps: none.
- A press responds: Sign in and Google disable and Sign in says "Signing in..." while pending (from the code).

## Sizing and speed suggestions
1. Language switch is 36 px on the iPad (shared component, `src/app/LanguageSwitcher.tsx` `md:min-h-9`).
2. Boxes are under 44 px; make them 44 on touch sizes.
3. About 900 KB arrives for a sign-in screen (mostly scripts); first byte of 1.8 s is the larger delay.

## What Lutan said about the UI (2026-12-29)
Shown to him on: phone / iPad / PC. Asked first what he would change.

| Point | Raised by | His answer | Built? |
|---|---|---|---|
| What would you change? | Lutan | A note on the reset page about Google sign-in, wording checked against other sites (see login-forgot.md) | yes |
| Put Continue with Google above the email and password boxes | stream | Yes, Google first | yes |
| Make Sign in an outline button so Google leads | stream | No change | n/a |
| Boxes and language switch 44 px on touch screens, PC unchanged | stream | Yes | yes; measured 44 at 375, 768 and 1024, PC unchanged |
| Should "How to get access" say request access? | Lutan | Yes, "Request access" | yes, link and page title, English, Thai, Lao |

The language switch is shared, so its change applies on every page that shows it, on touch screens from 768 wide.
