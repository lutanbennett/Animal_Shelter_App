# Page check: /account/home-screen-icons (pgchk.t2)

Checked 2026-12-28 on `claude/pgchk-access` (main at 5650e9276; the page's files are unchanged by that merge).
Screenshots: `.local/page-checks/home-screen-icons/` (not in the repository). Sizing: `next dev` on this PC, dev database.
Press checks: the test site. No saving on a real phone or iPad was tried.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | Dark, Light, With name, Icon only 34; search box 37; Save and Copy 30 | same, plus the shared header buttons 36 | same, plus the shared header buttons 36 | n/a |
| Seen by eye | very long list, one card per row | two cards per row, clear | three per row, clear | three per row, lines of small text |

The tool exits 0 at 375 because these are plain buttons, which it only notes. By the 44 px rule they are all too small.

## Card gating
| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| Colours, name under icon, search, clear | none (changes the picture on screen) | yes, correct |
| Save 180 px, Save 1024 px, Copy address | none (made in the browser) | yes, correct |

No control writes anything. The list itself is filtered by cards. For a login holding only View residents (`residents`),
13 icons were drawn and all 13 addresses opened without being refused (checked on `next dev`).

## Labels and both languages
No English left in the Thai view apart from addresses. No hard-coded strings in the two page files. The dictionaries hold a
"shared folder in Google Drive" link and hint (`driveLink`, `driveHint`) that the page does not show.

**Two icons can have the same name.** For the View residents login "Residents" appears twice: the residents list and the
residents **import** page (`/admin/setup/import/residents`). Saved, the two files get the same name.

## Timings
Site: **test** (`test.lannacare.org`, a deployed build on the dev database). Rounds: 3. Machine load: CPU 12 to 18%, 0 builds.
Two logins: `residents` (13 icons) and Admin (104 icons, the longest the page gets).

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| View residents, 13 icons | 2940 | 2942 | 3236 | 3649 / 4567 | 0.009 | 62 / 908 |
| Admin, 104 icons | 3656 | 3658 | 4048 | 4517 / 6016 | 0.009 | 356 / 935 |

Times in milliseconds. The search box filters in the browser, with no new request.

## Feel
- Something useful straight away: **no**, 3 to 4 s of nothing, then everything. On a phone the first icon card starts at 374 px of 800.
- Page jumps: no (0.009).
- A press responds: yes for Colours and name (changed within 150 ms), search (at once) and Copy ("Copied"). **Save shows
  nothing on the page**: the file downloads, and whether the person notices depends on the browser.

## Suggested changes (for t125, not built)
1. **Phone: the page is enormous for a login with many pages**: 28,578 px for Admin (104 icons), 3,894 px for 13. Show icons
   two or three across on a phone, with the three buttons behind a press on the icon. (UI / sizing)
2. **The page address under every icon takes two lines** and is only needed for a Shortcut. Keep "Copy address", drop the
   printed address or show it on request. (UI)
3. **Make every button and the search box 44 px high** on phone and iPad. (sizing)
4. **Say what each icon is when two share a name**, for example "Import residents", or leave setup pages out. (UI)
5. **Check saving on a real iPhone**: the intro says "save one to your phone", and a download there goes to Files rather than
   Photos on many setups (not tested). If so, say how on the page. (UI)
6. After Save, show "Saved" on the button, as Copy does. (UI)
7. About 900 KB is downloaded on a first visit, as on other pages. (speed)

## With Lutan (pgchk.t125, 2026-12-29)

- *"Does copy address copy the page adress that the icon relates to or is it a link to the icon ? it's unclear"*: renamed **Copy page link**, printed address removed, one line of instruction.
- *"Why do we give two size options"*: one button, **Save picture** (1024 px).
- *"With that simplification can we reduce the size of the cards"*, then *"Yes, build it like that"*: 2 across on a phone, 4 on iPad, 6 on a wide PC, 44 px buttons.
- Offered *"Import contacts"* naming for icons of import pages: *"Yes, rename them"*.
- Offered *"Manage contacts"* (and suppliers, clinics, enclosures) and *"All bills"* for the other repeated names: *"yes name them so"*.
- He asked whether the page is limited to the login's own cards. It is; checked with a one-card login.
