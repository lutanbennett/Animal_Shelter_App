# Home screen icons page: a search box (#icnsr t1)

Lutan, 2026-12-23: too many icons to scroll; build a search to narrow the view.

- Client-side filter in `IconLibrary.tsx`; nothing new is fetched. The label it matches is `icon.label`, which the server already translated, so the search matches the language being shown (English or Thai) with no extra code.
- Case-insensitive (`toLocaleLowerCase`), trimmed, substring match. Empty box shows everything; a Clear button appears only while there is text; an empty-state line shows when nothing matches.
- Plain `type="search"` input with an `aria-label`, in both dictionaries (`account.homeIcons.search*`).
- Found, not fixed: nothing. No action here is gated differently by this change; the page stays open to any signed-in login.
- Proof: driven on dev (admin): 95 icons; "ESI" gave 2; no-match gave 0 and the empty line; clear gave 95. Thai: part-label gave 7, no-match line, clear gave 95; no horizontal overflow at 375 px.
