# Page check: /login/request (pgchk.t8)

Checked 2026-12-30 at 9f5e4383f. Screenshots: `.local/page-checks/login-request/` (not in the repository). Sizing: `next dev`,
signed out (`check-phone-width.mjs` skips signed-out pages when narrowed, so a one-off Playwright script shot them).

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | email link (18) | email link (18) | email link (18) | n/a |
| Seen by eye | fits one screen | fine | fine | fine |

## Card gating
Signed out: no card-gated controls (language, Google or Microsoft as offered, email link, back to sign in).

## Timings
Site: **test** (signed out, no card). Rounds: 3. Another stream's build was seen on this PC (CPU 68% at the end), so
"usable" is inflated.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| /login/request | 1644 | 1645 | 1872 | 2229 / 4180 | 0 | 21 / 906 |

## Feel
- Something useful straight away: the whole page at first paint.
- Page jumps: none.
- A press responds: not pressed (it starts Google sign-in).

## Sizing and speed suggestions
1. The shelter's email link is 18 px tall; give it a 44 px target and say what it is (the unused "Email the shelter" text exists).
2. About 900 KB for a sign-in screen, as on /login (mostly scripts).

## What Lutan said about the UI (2026-12-30)
Shown to him on: phone / iPad / PC. Asked first what he would change.

| Point | Raised by | His answer | Built? |
|---|---|---|---|
| Should there be a place to type your email address? | Lutan | "some staff may not have google email addresses" | answered by the next row |
| Say "No Google account? Email the shelter and we will set one up for you", address easy to tap (an administrator can already create such a login) | stream | Yes, add that wording | yes: English, Thai, Lao, manual; link measured 44 px at 375, 768 and 1440 |
