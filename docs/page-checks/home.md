# Page check: /home (pgchk.t5)

Checked 2026-12-29. Screenshots: `.local/page-checks/home/` in the main checkout (not in the repository). Sizing and card checks:
`next dev` on this PC, dev database. Timings and presses: the test site, **which still had the old Admin home**.

/home draws one of two pages: Admin's own home, or, for any other login, a tile per job its cards open.

## Changed in the same PR (Lutan's instruction while the page was being checked)
Admin's home was 1,407 px tall on a 1440 PC and 3,129 px on a phone before the last layout. It is now: assistant box, one What is
waiting card with the grand total, Pinned, Recently used. From 1024 px wide, Pinned and Recently used are two columns of links and
the six section cards are left to the left menu. Measured after: no scrolling at 1366x768, 1440x900 or 1024x768; 1,767 px on a phone.

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai, tiles home | none / none | none / none | none / none | none / none |
| Sideways scroll, Admin home, new layout (English) | none | not looked at | none | none |
| Buttons under 44 px | Admin home's Unpin, about 30 px | same, plus shared header buttons 36 | same; the links themselves are 44 | n/a |
| Seen by eye (tiles home) | two columns of large tiles, clear | three across | four across | four across |

Thai on the new Admin layout was not looked at. Lao was not looked at.

## Card gating
| Control | Activity its action asks | Drawn for a read-only card? |
|---|---|---|
| Job tiles (links) | each page's own (route registry) | only what the card opens: `view_residents` drew Residents; `medical_triage` drew medical emails; both also drew manual, release notes, change password |
| What is waiting card (Admin home) | `hub.waiting` | Admin only page |
| Pin / Unpin (Admin home) | own login's rows (`pins-actions.ts`) | Admin only page |

A login holding two roles (the switch between groups) was not tried.

## Labels and both languages
No English left in the Thai tiles home. No hard-coded strings seen in the page files.

## Timings
Site: **test** (`test.lannacare.org`, dev database). Rounds: 3. **Three builds were running on this PC**, so "usable" is inflated;
first byte and server done come from the server.

| Login | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB | CPU |
|---|---|---|---|---|---|---|---|
| `view_residents` | 1395 | 1396 | 1648 | 2451 / 4830 | 0 | 37 / 885 | up to 100% |
| `medical_triage` | 1567 | 1568 | 1756 | 2048 / 5337 | 0 | 38 / 885 | 38% |
| Admin (old layout) | 3383 | 3385 | 3532 | 3869 / 5662 | 0 | 374 / 932 | 19% |

Times in milliseconds. No search or filter.

## Feel
- Something useful straight away: tiles home after about 1.5 s; Admin's old home after about 3.5 s.
- Page jumps: no.
- A press responds: **not within 150 ms** on any of the three; the next page arrived after 0.4 to 1.0 s.

## Suggested changes (for t125, not built)
1. A pressed tile or link should show it was pressed. (speed, shared)
2. Re-time Admin's home once the new layout is deployed; the old one sent 374 KB of page against 37 KB for a tiles home. The card
   picker (every card, hidden in "Pin a card") is still sent with it. (speed)
3. Make Unpin 44 px on phone and iPad. (sizing)
4. Phone, Admin: the six section cards are half the page's length; shorter sentences, or none. (sizing)
5. About 885 KB is downloaded on a first visit, as on other pages. (speed)

## Talked through with Lutan (2026-12-29)

1. Admin home, phone: hide the six section cards' sentences. Agreed.
2. A pressed tile or link shows a spinner. Agreed (all tile pages).
3. Tiles with a waiting count moved to the top: **no**. "Given the ordering is set by admin for each role this is not going to work."
4. Nothing of his own to add.

Built the same day in this stream. Sizing re-run afterwards at 375, 768 and 1440 (English): no sideways scroll. Timings were not re-taken.
