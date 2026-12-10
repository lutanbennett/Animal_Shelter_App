# The agreed microchip line goes on the International adoption page

2026-12-10. Lutan: "Wording has been agreed for chpap, please put this on the appropriate page."

**What changed.** One paragraph added to `internationalStarter.body` in `en.ts` and `th.ts`, in
*Paperwork and health requirements*, after the bullet list and before "We work through what your
country asks for". Wording is the text Lutan agreed on 2026-11-20, verbatim. The lead-in is bold
using the site body mark `{b}…{/b}`. The English keeps กรมปศุสัตว์ in brackets so an overseas adopter
can show it to a vet; the Thai keeps it unchanged. The Thai was drafted by Claude, not a Thai speaker;
the Director's wording wins except for กรมปศุสัตว์.

**The limit.** `sitePageStarter()` returns this text only while a shelter's `site_pages` row has no
body of its own. **A shelter that has written its own International adoption page sees no change and
needs the line added by hand in the website editor. Lanna may be one**: whether her row has a body was
not established (production reads refused; the live site is still under construction, `#pl7aq`).

**`#chpap` stays open.** Its open task is the Director's paper form, which this page does not
replace. A `done` task records the page; the `director` task follows it.
