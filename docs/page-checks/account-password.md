# Page check: /account/password (pgchk.t3)

Checked 2026-12-29 at be417276b. Screenshots: `.local/page-checks/account-nav-layout-password/` (not in the repository).
Sizing: `next dev` on this PC, dev database, Admin login with a password. Press checks: the test site.
Not seen: a Google sign-in, the forced first-password screen and the reset-link screen. No password was changed.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none | the shared header buttons 36 | the shared header buttons 36 | n/a |
| Seen by eye | fits about one screen, clear | clear | clear | a narrow column in a mostly empty page |

The text boxes look a little under 44 px high; the tool does not measure them. Lao was not looked at.

## Card gating
| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| Save name | none: the signed-in person's own account | yes, correct |
| Change password | none: the signed-in person's own account, with the current password | yes, correct |

## Labels and both languages
**The line under the title is wrong, in English and Thai.** It reads "Every bill, one row each. Open a bill to see its
receipts or change it." Commit `663c7565a` (#blrow, 2026-12-28) put the bills list's new subtitle on
`account.password.subtitle` in `en.ts` and `th.ts`. It was "Choose a new password for your login. Google sign-in is
unaffected." The Lao text for this page was not changed.

The page holds your name as well as your password. The sidebar calls it "Change password" and the account menu
"Your name and password".

## Timings
Site: **test** (`test.lannacare.org`). Rounds: 3.

| Login | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB | Machine load |
|---|---|---|---|---|---|---|---|
| View residents (`residents`) | 1178 | 1190 | 1448 | 2131 / 2133 | 0 | 37 / 875 | no build |
| Admin | 1224 | 1229 | 1588 | 2006 / 2107 | 0 | 145 / 895 | **a build was running** |

Times in milliseconds; CPU 16 to 77% across the run.

## Feel
- Something useful straight away: **no**, nothing for about 1.5 s.
- Page jumps: no (0).
- A press responds: yes. With two passwords that did not match, the button greyed within 150 ms and the message showed in 0.5 s.

## Suggested changes (for t125, not built)
1. **Put the right line back under the title** (a fault, worth fixing ahead of t125). Check the bills list shows the line that
   was meant for it. (UI)
2. **Someone who signs in with Google is asked for a "Current password" they do not have** (from the code:
   `requiresCurrentPassword` does not look at how they signed in; not tried). Staff use Google, so hide the password boxes
   for them or say why they are not needed. (UI)
3. Call the page "Your name and password" everywhere, title included. (UI)
4. On a phone the cursor starts in "Current password", which can open the keyboard and skip past the name. Do not focus a box
   unless the password change is forced. (UI)
5. Make the boxes 44 px high on phone and iPad. (sizing)
6. About 900 KB is downloaded on a first visit, as on other pages. (speed)

## With Lutan (pgchk.t125, 2026-12-29)

Asked about renaming the side-menu link: *"I would remove from the left hand menu and rely on the link from my name"*. Built.
Asked about the home screen tile: *"yes, remove it"*.

*"So this should only show to people who aren't using Gmail to sign in as it's misleading and people might think this is
changing their gmail password"*. Built: a Google sign-in gets the name box only, titled *Your name*. The wrong subtitle
(the bills line, from 663c7565a) is put back. A forced or reset-link change still shows the boxes. The Google case was not
driven: dev has no Google test sign-in; the rule is covered by a unit test on the token.
Asked whether to stop the cursor starting in a password box: *"Yes stop it"*. Built.
Asked about 44 px boxes: *"Yes taller"*. Built.
