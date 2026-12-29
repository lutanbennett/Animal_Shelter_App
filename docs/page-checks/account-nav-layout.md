# Page check: /account/nav-layout (pgchk.t3)

Checked 2026-12-29 at be417276b. Screenshots: `.local/page-checks/account-nav-layout-password/` (not in the repository).
Sizing: `next dev` on this PC, dev database, Admin login (the longest the page gets). Press checks: the test site.
Dragging was not tried, by mouse or by touch.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | Save layout 36, Reset 38 | same, plus the shared header buttons 36 | same, plus the shared header buttons 36 | n/a |
| Seen by eye | about 9,000 px long, one box under another | two boxes, very narrow rows | two boxes, page names wrap to 2 to 4 lines | three boxes, about 4,000 px long, much empty space |

The two drop-downs on every row look about half the 44 px height; the tool does not measure them. Lao was not looked at.

## Card gating
| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| Move to, Replicate, Delete copy, Save layout, Reset to default | none: any signed-in login, its own rows only (`actions.ts`, and the table's policy) | yes, correct |

The list of pages is filtered by cards. A login holding only View residents (`residents`) got 9 rows.

## Labels and both languages
No English left in the Thai view. No hard-coded strings in the three page files.
**Names repeat.** For Admin, "Clinics" and "Suppliers" appear twice in one box, and "Contacts" and "Enclosures" appear twice
too, with more copies under "The shelter". Nothing says which page each one is.

## Timings
Site: **test** (`test.lannacare.org`, a deployed build on the dev database). Rounds: 3.

| Login | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB | Machine load |
|---|---|---|---|---|---|---|---|
| View residents (`residents`) | 1548 | 1552 | 2008 | 2500 / 3916 | 0 | 49 / 876 | no build |
| Admin | 1096 | 1098 | 1424 | 1987 / 3916 | 0 | 248 / 896 | **a build was running** |

Times in milliseconds; CPU 16 to 77% across the run. An earlier run with three builds going (CPU 77 to 100%) gave 9.8 s
usable: that measures this PC, not the page.

## Feel
- Something useful straight away: **no**, nothing for 1.5 to 2 s, then everything.
- Page jumps: no (0).
- A press responds: yes. Replicate showed the copy at once; Save greyed within 150 ms and said "Saved." after 1.3 s;
  Reset was done after 2.4 s.

## Suggested changes (for t125, not built)
1. **Show one box at a time on a phone**, or close the boxes until pressed. 9,000 px of rows is very hard to use. (UI)
2. **Replace the two drop-downs on every row with one "..." button** that offers Move and Copy. They are most of what is on
   screen and squeeze the page names. (UI / sizing)
3. **Tell apart pages with the same name** (for example "Import contacts"). (UI)
4. **Save and Reset are only at the very bottom.** Keep them on screen, and warn before leaving with unsaved changes (none is
   drawn by this page's code; not pressed to confirm). (UI)
5. **Reset to default saves at once, with no "are you sure"** (from the code). Ask first. (UI)
6. The intro says to drag a page, but no drag handle is drawn. Draw one, or say "Move to" first; try dragging on an iPad and
   a phone. (UI)
7. Make Save, Reset and the drop-downs 44 px on phone and iPad. (sizing)
8. About 900 KB is downloaded on a first visit, as on other pages. (speed)

## With Lutan (pgchk.t125, 2026-12-29)

Asked what he would change: *"No change"*. The suggestions above are then put to him one at a time.
- Boxes closed on a phone until tapped: *"Yes, start closed"*. Built.
- *Reset to default* asks first: *"Yes askfirst"*. Built.
- *"This page is really confusing, there are more items than there are menu items"*, then *"yes, only show what's under each
  heading"*. Built: sub-sections and second listings are shown as rows that stay put; other hidden pages are not listed.
- *"And this is only available for admin right ?"* ... *"So ifa role is untucked then they shouldn't have this option"*. Built: no
  link for a login without the left-hand menu. The address still opens: `roles.show_menu` is layout, not a card, so it may not
  refuse a page (CLAUDE.md, hard-coded security).
- *"Yes, but rather than words for replicate and move can we use icons"*. Built: a folder icon (move) and a two-pages icon (copy).
- Asked about empty boxes: *"Rather than having the section can it be a pop up for the move to"*. Built: empty boxes are
  not drawn; move and copy open a pop-up listing the sections, empty ones included.
