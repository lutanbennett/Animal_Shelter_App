# Menu tiles are one size, and the residents list loses a column (2026-12-30)

Lutan, from his iPad: *"All the menu items on my iPad are different sizes, let's pick a size and stick to that"*, *"on the residents page can we remove the on-site/off site column, this is still searchable"*, and, of the console, *"convert those links at the top to buttons"*.

- **One size is 140px, from `md` up.** It holds a name on two lines with a three-line sentence, the tallest tile there is. Measured in English and Thai at 820, 1000 and 1440 wide on nine hub pages, `/admin`, `/management` and `/operations`: every tile 140. A first try at 132 left one Settings group at 138. `auto-rows-fr` keeps a grid even if a longer sentence is ever written. Phones are unchanged there: tiles stay short, because the sentence is hidden.
- **`/suppliers` is no longer a tile.** It only forwards to `/management/suppliers`. Both carry the label Suppliers and a hub draws a label once, so the forwarding address won and its missing sentence with it.
- **The On-site / Off-site column is gone from the table, not from sorting.** `?sort=location` still works, so an old link does not break and a phone's Sort by keeps the choice. The Off-site chip and the spreadsheet's Place column are unchanged.
- **Found, not changed:** ten tiles have no sentence (Documents not yet filed, Add Shelter Photos, Photos to approve and seven "Add a ..." pages).
