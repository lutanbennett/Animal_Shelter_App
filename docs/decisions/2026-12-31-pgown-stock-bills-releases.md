# Stock use, Bills and Release notes load what is shown (#pgown t2, t5), 2026-12-31

## Stock use (t2)
The page has no medicine/food switch: it draws both sections together. The waste was that every date
window was sent to both forecasts, though a window from food counts alone uses no medicine plan.
Each forecast now gets only the windows its own rows use. No switch was added.

## Bills (t5)
The grid needs the cards and their photos. The bill form's pickers, the email text, the delivery's
lines and, for a slip, the 150 newest bills, payee names and match are read by
`bills/card-detail.ts` when a card is opened, and again after anything changes the list. A login
without `bills.all` asks for nothing more: its card has no form that needs it.

## Release notes (t5)
The newest release is sent with the page. Another is read when its row is opened, by a press or a
`#v0.2.0` link, and filtered for the reader on the server as before.
**Cost:** the browser's find-in-page no longer finds words in a release that has not been opened.

## Figures
Dev server, admin login on dev, before and after on the same data. Query counts are Supabase REST
calls seen by a fetch wrapper in the server, including layout calls. Bytes are the uncompressed HTML
of a development build, so read them as a comparison only. No page was timed: machine load was 100%
during the first "before" run and 10% after the last.

| Page | Bytes before | after | Calls before | after |
|---|---|---|---|---|
| `/management/stock-usage` (2 windows) | 176,807 | 176,923 | 51 (4 forecast) | 49 (2 forecast) |
| `/bills` (58 waiting cards) | 383,032 | 231,729 | 210 | 185 |
| `/releases` | 1,350,662 | 610,278 | 34 | 34 |

## Found, not fixed
`/bills` still calls `record_files_waiting` once per waiting card (58 on dev), and reads the Drive
credentials about 40 times, apparently once per picture. The tiles show the held count, so fixing the
first needs a set-returning function (a migration).
