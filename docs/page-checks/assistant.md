# Page check: /assistant (pgchk.t4)

Checked 2026-12-29 on `claude/pgchk-t4` at 132dcd7a1 (no app file changed). Screenshots: `.local/page-checks/admin/` in the main
checkout, the `*_assistant.png` files (not in the repository). Sizing and card checks: `next dev` on this PC, dev database.
Timings and presses: the test site.

**What could not be shown:** dev has no language model, so only the keyword reader answered. Not seen: a model's reply, the
"answer a question" dialog, the used-up-allowance notice. Confirm cards were not opened (no write sentence was sent).

## Sizing
| | 375 phone | 768 iPad upright | 1024 iPad sideways | 1440 PC |
|---|---|---|---|---|
| Sideways scroll, English / Thai | none / none | none / none | none / none | none / none |
| Buttons under 44 px | the example sentences (20 px; the long one 40) | examples, header language and account (36 px) | examples, header (36 px) | n/a |
| Seen by eye | fits, box at the bottom | a large gap above the box | narrow column, large gap | column of 672 px in a wide page, much empty space |

## Card gating
| Control | Activity its action asks | Drawn for a login without it? |
|---|---|---|
| Typing box, Send, example sentences | `assistant.ask` | no: `view_residents` alone sees "Your account can't use the assistant." |
| Examples that record something | `assistant.record` plus the tool's own activity | no: the `assistant` card alone drew only the five question examples |

Only the `assistant` card holds `assistant.ask`, and it also records, so there is no read-only card to test with.

## Labels and both languages
Thai view reads as Thai apart from typed data (animal, enclosure and clinic names). Lao was not looked at. The subtitle says the
assistant "fills a form in" and "understands a fixed list of requests": the first is untrue for a login that may only ask, and the
second may be out of date where a model is connected (not tested).

## Timings
Site: **test** (`test.lannacare.org`, dev database). Card: `assistant`. Rounds: 3. Machine load: cpu 8-23%, no build.

| Load | first byte | server done | first paint | usable (median / worst) | jump | HTML KB / all KB |
|---|---|---|---|---|---|---|
| the page | 1524 | 1526 | 1672 | 1950 / 4001 | 0 | 124 / 885 |

Times in milliseconds. No search or filter on this page.

## Feel
- Something useful straight away: after about 1.5 s normally, 3.4 s on the first visit.
- Page jumps: no.
- A press responds: **yes.** Pressing an example fills the box; Send shows "Looking..." within 150 ms.

## Suggested changes (for t125, not built)
1. **Make each example a full-height (44 px) row**, and show fewer (five or six) with "more" for the rest. (sizing, UI)
2. **"11 free (0 of 11)" is hard to read** in the answer to "Which enclosure has space?". "0 of 11 used" would say it. (UI)
3. The same answer ends "the enclosures list has them all" without a link to that list. Add one. (UI)
4. Subtitle: say only what this login can do. (UI)
5. PC and iPad: keep the box close under the examples while the conversation is empty, or centre the column. (sizing)
6. iPad: the header buttons are 36 px, as elsewhere. (sizing)

## Talked through with Lutan (2026-12-29)

1. His own point: remove the suggestions box. Agreed: everywhere (page and pop-out), with a small lightbulb that opens the suggestions in a popup (his idea).
2. Keep the typing box high on iPad and PC until a conversation starts.
3. "0 of 11 used" instead of "11 free (0 of 11)", and a link to the enclosures list.
4. Title line, written for the end state with the AI connected: "Ask a question or tell it what happened, in your own words. Nothing is saved until you confirm." Ask-only login: "Ask a question about the shelter in your own words."

Built the same day in this stream. Sizing re-run afterwards at 375, 768 and 1440 (English): no sideways scroll. Timings were not re-taken.
