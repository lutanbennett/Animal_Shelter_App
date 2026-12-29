# Page check: /access-requested (pgchk.t2)

Checked 2026-12-28 on `claude/pgchk-access` (main at 5650e9276; the page's files are unchanged by that merge).
Screenshots: `.local/page-checks/access-requested/` (not in the repository). Sizing: `next dev` on this PC, dev database.
Two states were seen: a login with no role anywhere ("no role"), and a login with a role at another shelter only
("elsewhere"). Not seen: access ended (role archived) and "You have asked to join" (needs the button pressed, a write).

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | email link 18 px high | EN, Thai, Lao 36 px high; email link 18 | EN, Thai, Lao 36 px high; email link 18 | n/a |
| Seen by eye | fits one screen, clear | a narrow column, clear | a narrow column, clear | small column in a large empty page |

`check-phone-width.mjs` cannot reach this page (its logins all hold a role), so overflow and tap sizes came from a
throwaway script measuring every button and link, in both states. Lao was not looked at.

## Card gating
| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| Ask to join this shelter | none: a signed-in login with no role here (`actions.ts` checks `my_shelters()`) | not applicable, the page sends any login with a role here away |
| Language switcher, email link, Sign out, Back to home page | none | not applicable |

No card opens or gates this page. It is for logins that hold none.

## Labels and both languages
No English left in the Thai view apart from the email addresses. The strings come from the dictionary. `AskToJoin.tsx` has one
hard-coded error: if the action throws, the person sees a red **"!"** and nothing else (from the code, not reproduced).

## Timings
Site: **test** (`test.lannacare.org`, a deployed build on the dev database). Login: no role (no card applies). Rounds: 3.
Machine load: CPU 9%, 0 builds.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| the page | 5432 | 5435 | 6756 | 7646 / 16461 | 0 (one round 0.031) | 22 / 901 |

Times in milliseconds. The server's first byte was 3.3, 5.4 and 13.3 s: slow and uneven for a page with four lines of
text. The cause was not looked into. A run while other streams were building (CPU 100%) gave 4.2 to 4.9 s first byte.

## Feel
- Something useful straight away: **no**. Nothing shows until the server answers, 3 to 13 s here.
- Page jumps: hardly (0 to 0.031).
- A press responds: not pressed (it writes a row). From the code, the button greys and reads "Asking..." at once.

## Suggested changes (for t125, not built)
1. **A login with no role anywhere is told two opposite things.** The page says "You have asked for access ... your account
   now shows on this shelter's list", and directly below offers **"Ask to join this shelter"**. The page's own notes say such a
   login is already on the list. Show the button only for the "elsewhere" state. (UI)
2. **Find out why the page takes 5 s or more to answer** on the test site, and compare with other pages before treating it as
   this page's fault. (speed)
3. **About 900 KB is downloaded** for a page of four lines; same finding as on the residents list. (speed)
4. Replace the bare "!" error with the usual "something went wrong" words. (UI)
5. Make the email link a full-height (44 px) target. (sizing)
6. iPad: the language buttons are 36 px high, the same shared-component finding as on the residents list. (sizing)

## With Lutan (pgchk.t125, 2026-12-29)

His words: *"ok this seems a bit useless, it says no request made to administrator so you have to talk to your administrator
anyway, what's the point of this page if it doesn't request access"*

Read from the code after that: since CR-02 (2026-12-25) a login with no role anywhere is **not** on any shelter's Security
list. Only a row in `shelter_access_requests` is listed and counted, and only the *Ask to join* button writes one. So the
page's "your account now shows on this shelter's list" is **false**, and suggestion 1 above (hide the button for that state)
is **wrong**: it would leave no way to ask. What to build is put to him; not yet answered.

His next words (the screenshot he sent was of **How to get access**, `/login/request`, on production): *"I was looking at the
production version so that's fine, I think we keep it simple. Something like Thank you for your request for access, your request
has been logged in the system and an administrator will review it. If your request for access is urgent please contact your
shelter administrator to prioritise your request"*, and *"It doesn't matter how the request gets to teh administrator for the
requester, that's a backend problem"*.

**Built:** arriving on the page logs the request; the button is gone; his words, in English, Thai and Lao. A declined or a
failed request says so instead of claiming it was logged (wording ours). Driven on dev with a disposable login holding no role:
no row before, one pending row after three loads; once declined, the page says it was not approved and the row stays declined.
Not driven: the ended-access wording (unchanged) and the failed-write wording.

Then, on refusals: *"Add ask again - limit of three times per day"*, *"per email address"*. Built.

**How to get access** (`/login/request`): offered *"Only people the shelter has added can sign in. Ask your shelter
administrator to add your Google email address, then sign in."*; he said *"Yes, change it"*. Built; the sign-in button and
Microsoft wording are gone from that page.

Shown that new sign-ups are off on production: *"Yes, someone should be able to go to that page and click their gmail account
and request access, this should add to the queue for the administrator to approve / deny. If too many random people start
asking for access we can look at tightening it but I don't think the volumes are going to be high"*. And: only new people use
How to get access. Built (one line and the Google button). **His step after release:** allow new sign-ups in production Supabase.
