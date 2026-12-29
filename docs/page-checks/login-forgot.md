# Page check: /login/forgot (pgchk.t7)

Checked 2026-12-29 at 17b64edbe. Screenshots: `.local/page-checks/login/` (`login-forgot-*`). Method as in [`login.md`](login.md).

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none | language switch (36) | language switch (36) | n/a |
| Seen by eye | fits one screen | fine | fine | fine |

The email box is 41 px on the phone and 38 px from 768 up.

## Card gating
Signed out: no card-gated controls (language, send reset link, back to sign in).

## Timings
Site: test, signed out. Rounds: 3, PC CPU 18% at the end.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| /login/forgot | 1681 | 1685 | 1972 | 2842 / 3495 | 0 | 20 / 901 |

## Feel
- Something useful straight away: the form at first paint.
- Page jumps: none. The email box takes the cursor on load.
- A press responds: the button disables and says "Sending..." (from the code; not pressed, it would send mail).

## What Lutan said about the UI (2026-12-29)
Shown to him on: phone / iPad / PC.

| Point | Raised by | His answer | Built? |
|---|---|---|---|
| A note that this page is only for email and password sign-in; Google users manage the password with Google. Search other sites for wording | Lutan | Chose "short and clear" of three wordings | yes, English, Thai, Lao; drawn only where Google sign-in is offered |
| Email box 44 px on touch screens | stream | Yes (asked for both pages together) | yes |

## Wording elsewhere (searched 2026-12-29)
No standard wording: Chess.com says Forgot Password may not apply and to use the original method; DocuClipper says no reset email is sent for Google accounts; Zoom's mail points back to the Google button.
