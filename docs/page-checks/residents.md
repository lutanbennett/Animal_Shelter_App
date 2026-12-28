# Page check: /residents (pgchk.t1, the worked example)

Checked 2026-12-28 on `claude/pgchk-setup` (main at 7c730dc46; no residents file changed). Screenshots:
`.local/page-checks/residents/` (not in the repository). Sizing: `next dev` on this PC, dev database.
Card and press checks: the test site. A sibling stream (onebx-search) is changing the search box; this is the page as on main.

## Sizing
| | 375 English | 375 Thai | 1440 English | 1440 Thai |
|---|---|---|---|---|
| Sideways scroll | none | none | none | none |
| Buttons 44 px (phone) | pass (shared components) | pass | n/a | n/a |
| Seen by eye | see 1, 2, 3, 6 | same | see 8 | same |

The tool only measures the shared button components. By hand: the row's edit pencil is 24x24 (the copy button beside it 44x44),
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
TIMINGS

## Feel
- Something useful straight away: heading and list arrive together at about 1.7 to 2.3 s; on a phone no resident is on the first screen (first row at 812 px of 800).
- Page jumps: no (layout shift 0 to 0.001).
- A press responds: **no**. Pressing the Adopted chip showed no change and no busy mark at 150 ms; the new list arrived after 0.8 to 1.1 s (3 presses, test site, while builds were running).

## Suggested changes (for t125, not built)
1. **Phone: the list starts below the first screen.** Scan box, zone chips, search, eight chips, four buttons and the sort row come first. Put filters and the two bulk buttons behind one control each.
2. **Phone: the zone chips are one strip 2164 px wide in 375**, with nothing to say more are off screen. (Dev has extra test zones; fewer on production.)
3. **Phone: make the edit pencil 44x44**, like the copy button beside it.
4. **Every chip and filter press should show at once** that it was pressed (pressed look or a spinner). This probably applies to other pages too.
5. **One search box, not two:** "Scan a chip" and "Search" send the same thing, and Search already jumps to a chip's resident.
6. **Phone: "Sort by" wraps onto two lines** in both languages.
7. **About 890 KB is downloaded on every first visit**, 205 KB of it the page itself for 50 rows; worth looking at together with other pages rather than alone.
8. **PC: zone chips and status chips take several lines** and the scan box sits on a line of its own, so the first resident is at 526 px of 900.
