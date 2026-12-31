# Page check: /residents (pgchk.t1, the worked example)

Checked 2026-12-28 on `claude/pgchk-setup` (main at 7c730dc46; no residents file changed). Screenshots:
`.local/page-checks/residents/` (not in the repository). Sizing: `next dev` on this PC, dev database.
Card and press checks: the test site. The sibling change to the search box (#onebx t1, one box for name, ID or chip) merged after this was checked.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | **38 px** / none | none / none | none / none |
| Buttons under 44 px | none of the shared ones | header, Filter, row copy (36 px) | header, Filter, row copy (36 px) | n/a |
| Seen by eye | see 1, 2, 3, 6 | see 9, 10 | rows wrap to 2 or 3 lines, usable | see 8 |

At 375 the tool only measures the shared button components. By hand: the row's edit pencil is 24x24 (the copy button beside it 44x44),
and the "Resident" column heading link is 76x20.

## Card gating
| Control | Activity its action asks | Drawn for View residents (read only)? |
|---|---|---|
| Download spreadsheet | `resident.record` read (export route) | yes, correct |
| New resident, and the same on a chip not found | `resident.register` | no |
| Edit pencil | `resident.record` edit | no |
| Log immunizations | `medical.immunizations` edit | no |
| Book clinic visit | `visit.book` | no |
| Copy link, checkboxes, filters | none (copy, select, read) | yes, correct |

The Residents card draws New resident and the pencil, and neither booking button. Nothing was offered that would be refused.

## Labels and both languages
No English left in the Thai view apart from names typed as data (zones without a Thai label, resident names). No hard-coded strings in
the two page files.

## Timings
Site: **test** (`test.lannacare.org`, a deployed build on the dev database). Card: `residents`. Rounds: 3.
**Taken while other streams were building (PC at 88 to 96%)**: first byte and server done come from a remote server and stand;
first paint and usable include this PC's browser and are inflated. A quiet re-run was tried and the builds did not stop.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| the list | 1771 | 1780 | 2284 | 3440 / 9116 | 0 | 205 / 891 |
| show deceased | 1568 | 1572 | 2228 | 3763 / 9320 | 0.001 | 207 / 891 |
| enclosure filter | 1357 | 1361 | 1764 | 2831 / 2837 | 0 | 71 / 885 |
| status chip | 1411 | 1417 | 1752 | 2707 / 7155 | 0 | 73 / 885 |
| zone chip | 1365 | 1368 | 1652 | 2687 / 3019 | 0 | 58 / 882 |
| search | 1711 | 1713 | 1984 | 2624 / 3110 | 0 | 75 / 884 |
| unallocated | 1597 | 1599 | 1868 | 2423 / 4005 | 0.001 | 140 / 886 |

Times in milliseconds. Dev holds less data than production, so treat list and search times as a floor.

## Feel
- Something useful straight away: heading and list arrive together at about 1.7 to 2.3 s; on a phone no resident is on the first screen (first row at 812 px of 800).
- Page jumps: no (layout shift 0 to 0.001).
- A press responds: **no**. Pressing the Adopted chip showed no change and no busy mark at 150 ms; the new list arrived after 0.8 to 1.1 s (3 presses, test site, while builds were running).

## Suggested changes (for t125, not built)
1. **Phone: the list starts below the first screen.** Scan box, zone chips, search, eight chips, four buttons and the sort row come first. Put filters and the two bulk buttons behind one control each.
2. **Phone: the zone chips are one strip 2164 px wide in 375**, with nothing to say more are off screen. (Dev has extra test zones; fewer on production.)
3. **Phone: make the edit pencil 44x44**, like the copy button beside it.
4. **Every chip and filter press should show at once** that it was pressed (pressed look or a spinner). This probably applies to other pages too.
5. ~~One search box, not two~~: done the same day by #onebx t1, merged after this check. Figures and screenshots here are from before it.
6. **Phone: "Sort by" wraps onto two lines** in both languages.
7. **About 890 KB is downloaded on every first visit**, 205 KB of it the page itself for 50 rows; worth looking at together with other pages rather than alone.
8. **PC: zone chips and status chips take several lines** and the scan box sits on a line of its own, so the first resident is at 526 px of 900.
9. **iPad upright: the page does not fit.** In English "New resident (intake)" sticks out 38 px, the four bulk buttons crush "Select residents to act on several at once" into a column that overlaps Download, and the table shows only as far as the Status column (cut off; it scrolls inside its box).
10. **iPad, both ways: buttons shrink to the PC's 36 px** (header, Filter, copy link) although it is a touch screen. This comes from the shared components, so it is every page's, not this one's.

## What Lutan agreed (2026-12-28), and built the same day

Gone through with him one point at a time. The checks above describe the page **before** these.

1. iPad upright: bulk buttons two by two; no Zone or On-site/Off-site columns.
2. Both iPad sizes: phone-size (44 px) buttons, on every page.
3. "Can we build an accordian to open close the filter chips and search box": one bar, closed on a phone (and iPads, our reading), open on a laptop.
4. A filter chip shows as pressed at once, with a spinner.
5. The edit pencil is off the list; the hub's pencil asks the same card. Copy link stays, "to enable the user to quickly share on a post".
6. A posted link's preview shows the animal's photo (the public view's: approved, never medical).
7. A small profile photo on each row. In his words, "if it slows down teh page load too much we can revert to a camera mark", or "a camera mark that is green if approved for public and red if photo exists but none approved for public and then no camera for no photos (and this should exclude medical photos)".

After: no sideways scroll at 375, 768, 1024 or 1440. **The photos' effect on load is not measured**: dev has 3 profile photos on the first page, so it cannot show it.

# Re-check of /residents, and /residents/[id] (pgchk.t11)

Checked 2026-12-31 at 25a5d97ea. Screenshots: `.local/page-checks/residents-hub/` (not in the repository). Sizing: `next dev` on this PC,
dev database, Admin login (it draws every control). Step zero: the list was checked as t1 (above); the resident page had not been.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | list none; page: Share 38, Overview and Medical tabs 36 | Share 38; header account menu 36 | same | n/a |
| Seen by eye: list | first resident on the first screen | fits | fits | fits |
| Seen by eye: resident page | long name takes six lines, so the tabs start far down | **tiles break words** ("Reside / nt", "missin / g") and cut titles ("Housi...") | two tile titles cut | fine |

## Card gating
| Control | Activity | `view_residents` (read only) | `residents` (edit) |
|---|---|---|---|
| New resident | `resident.register` | not drawn | drawn |
| Edit pencil on the resident page | `resident.record` edit | not drawn | drawn |
| Foster / adopt, Move | `placement.rehome`, `placement.move` | not drawn | drawn |
| Record death, medical add buttons, campaign | `placement.death`, `medical.*` edit, `appeal.run` | not drawn | n/a (not in the card) |
| Share, view photo, tiles (links) | none | drawn | drawn |

Nothing offered to a read-only card would be refused.

## Labels and both languages
No English left in the Thai screenshots apart from typed data.

## Timings
Site: test (`test.lannacare.org`, deployed build on the dev database). Card: `residents`. Rounds: 3. Machine load: cpu 13-31%, no build.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| list | 1347 | 1352 | 1540 | 3806 / 6344 | 0 | 181 / 910 |
| resident page | 1379 | 1381 | 1580 | 3263 / 4378 | 0 | 46 / 911 |
| list, filters and search | 1146 to 1440 | 1148 to 1443 | 1336 to 1648 | 1686 to 3933 / 4193 | 0 | 68 to 185 / about 905 |

An earlier run the same evening, while the dev database was timing out, gave 9279 ms (worst 29653) for the list and showed the offline
page twice. Read that as the database that evening, not the page.

## Feel
- Something useful straight away: about 1.5 s to first paint, 3 to 4 s to usable on the test site.
- Page jumps: no.
- A press responds: not re-timed; the pressed look and spinner were built after t1.

## Sizing and speed suggestions
1. iPad upright, resident page: give the tiles one column per group, or the two groups one under the other, so words stop breaking.
2. Phone: make Share and the Overview / Medical tabs 44 px.

## What Lutan said about the UI (2026-12-31)
Shown to him: phone, upright iPad and PC pictures of both pages. Asked first what he would change: "They look ok".

| Point | Raised by | His answer | Added to #pgfix as |
|---|---|---|---|
| Upright iPad, resident page: General Information above Medical, full width | Claude | "Yes, add it" | t1 |
| Phone: Share and Overview / Medical 44 px (Share on iPads too) | Claude | "Yes, add that too" | t2 |
| iPads, every page: account menu 44 px (sizing fix, first put to him in the full list) | Claude | "Yes, file all three" | t3 |

No speed changes.
