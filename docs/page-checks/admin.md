# Page check: /admin (pgchk.t4)

Checked 2026-12-29 on `claude/pgchk-t4` at 132dcd7a1 (no app file changed). Screenshots: `.local/page-checks/admin/` in the main
checkout (not in the repository). Sizing and card checks: `next dev` on this PC, dev database. Timings and presses: the test site.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | none on the page | header language and account buttons (36 px) | header language and account buttons (36 px) | n/a |
| Seen by eye | one long column, about 3,000 px; clear | two tile columns, clear | three columns, clear | three columns, width well used |

Seen as Admin, who draws every tile. Lao was not looked at.

## Card gating
| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| Section tiles (links only) | each page's own (route registry, `hubTiles`) | only the tiles the card opens: `edit_reference_types` drew five (immunization, procedure and blood test types, medications, units) |
| "Set up your shelter" link, Drive line, calendar line | Admin only (`perms.isAdmin`) | no |

A login holding only `view_residents` is sent to "no access". The page has no form or button of its own for these logins.

## Labels and both languages
No dictionary gap seen in Thai. Left in English inside Thai sentences: "Google Drive", "Google", "CBC", "Lifecycle", "migration", "Pi".
The subtitle says Settings covers **"the public website"**, in both languages, but no website tile is here (Website sits under
Management).

## Timings
Site: **test** (`test.lannacare.org`, dev database). Rounds: 3. First round is the slow one (the worst column).

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| card `edit_reference_types` | 1332 | 1333 | 1476 | 1732 / 4451 | 0 | 146 / 890 |
| Admin (draws the Drive line) | 1356 | 1358 | 1552 | 1927 / 5973 | 0 | 199 / 895 |

Times in milliseconds. Machine load, card run: cpu 8-23%, no build. Admin run: cpu 17-64% with a build running, so its "usable"
is inflated (first byte and server done come from the server and stand). No search or filter on this page.

## Feel
- Something useful straight away: after about 1.3 s normally; 3.8 to 5.2 s on the first visit.
- Page jumps: no.
- A press responds: **not within 150 ms.** Pressing Medications or Units changed nothing on screen at 150 ms; the new page was
  there after 1.6 and 2.4 s.

## Suggested changes (for t125, not built)
1. **A pressed tile should show it was pressed** (dim it, or a spinner), since the next page takes 1.5 to 2.5 s. (speed, shared)
2. Take "the public website" out of the subtitle, in every language. (UI)
3. **Give tiles their own pictures.** Diets, Units, Stocktaking and Origins all show a knife and fork; System status, Files held,
   Google connection and Assistant log all show the same pulse line. (UI)
4. Plain words in tile sentences: "lifecycle pseudo-enclosures", "Lifecycle pseudo-zone", "migrations", "the Pi". (UI)
5. Phone: the page is very long. Shorter tile sentences, or hide them on a phone, or move the "larger screen" pages to the end.
   (sizing)
6. iPad: make the header's language and account buttons 44 px high (same finding as on the residents list). (sizing)

## Talked through with Lutan (2026-12-29)

1. His own point: "Daily operations" does not belong. Agreed: drop the heading; Stocktaking goes under System; Correct an intake date and Origins under a new "Residents" heading.
2. Every tile gets its own picture.
3. Plain words in the tile sentences, and no website mention under the title (English and Thai).
4. Phone: hide the tile sentences, and make the sections an accordion, closed on a phone and open on iPad and PC (his addition).
5. A pressed tile shows a spinner (every tile page).

Built the same day in this stream. Sizing re-run afterwards at 375, 768 and 1440 (English): no sideways scroll. Timings were not re-taken.
