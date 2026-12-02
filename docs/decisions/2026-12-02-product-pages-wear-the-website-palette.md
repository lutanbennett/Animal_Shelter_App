# The product's own pages wear Cooper's coat, not the app's dark default

**2026-12-02.** Lutan, on cooperjaidee.org/platform/about: *"It's still a dark theme I was expecting
something a bit lighter"*, and then, on the first cream attempt: *"With coopers colors"*.

## What he was actually seeing, which was not a deploy fault

He asked why he could not see the new colour scheme and said the release manager had reported it
deployed. The release manager was right, and three separate measurements say so:

- `cooperjaidee.org/api/version` answered `0.52.1` @ `94140ad9`, and `git merge-base --is-ancestor`
  puts PR #2013 (`claude/cooper-colours`) inside that commit.
- The live stylesheet carried all five new sampled values and **zero** of the seven they replaced.
- The rendered page resolved `--primary` to `#e0a064` and the button to `rgb(224, 160, 100)`.

The colours had shipped. What he was meeting is that **`DEFAULT_THEME` is `"dark"` and a signed-out
visitor has no `data-theme` at all**, so every prospective customer met the app's near-black — while
every shelter's public website, the thing the product is selling, has been cream since the redesign.
The shop window did not look like the shop.

**Worth keeping, because the wrong diagnosis was mine and it was nearly acted on:** in the message
before this was understood, the product pages defaulting to dark was offered as a suspected *fault*.
It is not. `docs/decisions/2026-12-02-cooper-colours.md` says in its own first line that *"the app
stays dark"* was one of three recommendations deliberately taken. The dark app is correct; a dark
**shop window** is the thing nobody chose.

## What was built

The five signed-out marketing pages — `about`, `cooper`, `enquire`, `faq`, `features/[slug]` — carry
`data-product-site` on their own `<main>`, alongside the existing `data-public-site`. They keep the
website scope's fonts and its mapping of the generic tokens; a new block at equal specificity,
following it, overrides the grounds.

| Token | Value | Sampled coat colour it comes from |
|---|---|---|
| `--background` | `#f0e2d0` | cream chest `#e9d4ba`, lifted |
| `--surface` | `#fbf5ec` | cream chest, lifted further |
| `--surface-hover` | `#e4d2bb` | cream chest |
| `--border` | `#d8c1a6` | cream chest, deeper |
| `--foreground` | `#492e1a` | dark brown |
| `--muted` | `#754d2d` | mid brown |
| `--primary` / hover | `var(--site-action)` | `#8a5429` / `#6b3f1d` on production, from `#cjcol` |

**Only two values are adjusted, and for one reason:** a page ground has to sit behind its own cards,
so the sampled chest cream is lifted for the ground and lifted again for the card surface. That is
the same move `#cjcol` made when it lightened the tan to sit on near-black. Everything else is the
sample as taken.

**The signed-in screens under the same shell are deliberately not marked** — the console
(`/platform`), `/platform/shelters` and `/platform/content` keep the app's look, because they are
working screens rather than the shop window. The layout's docblock says so, so that adding a page
under `/platform` forces the question.

**Every shelter's own public website is untouched.** The `--site-*` values did not change; only pages
carrying the new marker see the new grounds.

## Contrast: measured, and no bar lowered

Computed pair by pair rather than estimated. Text on ground 9.8:1, on card 11.5:1, on the sand band
8.4:1. Muted 5.8 / 6.8 / 5.0. The action as text 4.9 on ground, 5.7 on card. White on the action
6.2:1, on action-hover 8.9:1. All clear WCAG AA.

The decorative border is **1.4:1** against the ground. That is low, and it is the same decorative role
as the website's own `--site-line`, which is **1.2:1** against its cream — so slightly better rather
than worse. Anything that must read as an outline uses `--site-line-cooper` at 5.8:1.

## The environment tint, and what was traded away

The action colour stays pointed at `var(--site-action)` rather than hard-coded to Cooper's brown, so
the dev and UAT tints still arrive: a product page on dev is **Cooper cream with a teal button**,
which cannot be mistaken for production. Verified in both states.

**The grounds are not environment-tinted, and that is a deliberate trade.** Tinting them would mean
inventing a dev variant and a UAT variant of each of Cooper's five coat colours — five invented
colours apiece, each needing its own contrast pass — to strengthen a signal the action colour and the
footer already carry. If someone later decides the grounds must tint too, the pattern to copy is the
`--site-*` tokens and their two `data-env` blocks.

## Found, not fixed

- **`scripts/check-theme-contrast.mjs` does not cover this block, or the public website's.** It reads
  `:root` and `:root[data-theme="…"]`, and its token regex matches only literal `#rrggbb`, so a block
  addressed by `:has()` and referring to `var(--site-action)` is invisible to it. The site palette has
  always been in the same position — its contrast lives as a measured comment in `globals.css`, which
  is the precedent this change follows. Teaching the script to resolve `var()` and to read the two
  scoped blocks would put both under a gate; it is filed on the backlog rather than bolted on here,
  because half-teaching a contrast gate is worse than knowing it does not cover something.
- **The hero photograph on `/platform/about` is a blank box for signed-out visitors on production.**
  `/api/photos/…` redirects to `/login`, so the single image on the shop window never loads for the
  people it is for. Seen in a browser, not inferred. Nothing to do with this change, and filed.
