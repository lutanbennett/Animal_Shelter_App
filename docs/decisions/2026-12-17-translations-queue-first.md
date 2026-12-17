# Translations page: queue first, product site hides approved (#trord)

- The shelter queue (filter, counts, rows) renders above the Product site section.
- The Product site section lists lines that are not yet approved (stale, draft, pending); a two-button switch shows all.
- The switch is its own, not the queue's `?show=`. The queue's default (Missing) leaves out stale rows, its counts never
  include product-site lines, and reaching approved product lines through `?show=all` would list the whole shelter queue too.
- It is page state, not an address: it resets on a reload and survives a change of `?show=`.
- No control gating changed: the switch only shows text the login could already see; approve still asks `translations.product`.
