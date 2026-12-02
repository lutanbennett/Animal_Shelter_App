# The contrast gate now sees the website and product-page palettes (#ctrsc)

`scripts/check-theme-contrast.mjs` read only `:root` and `:root[data-theme]`, and its token regex matched a
literal `#rrggbb`. So `:root:has([data-public-site])` (every shelter's website) and
`:root:has([data-product-site])` (the five product pages), and every value written `var(--site-action)`,
were invisible to it. `#cjcol` (PR #2013) repainted the accents and passed a gate that could not see them.

## How it works now

- **Assembly copies the dev/UAT mechanism.** For each of production, dev and UAT: `:root`, then that
  environment's `:root[data-env]` block, then `:root:has([data-public-site])` (website), then
  `:root:has([data-product-site])` on top (product pages). Later wins, as in the browser. Six palettes in all.
- **`var()` resolution.** `rawTokens()` reads `#rrggbb` or `var(--name)`; `resolveAll()` follows references
  **up to 5 hops** within the assembled palette. Only the plain `var(--name)` form is supported (no fallback).
- **An unresolvable token FAILS out loud**: undefined name, cycle, deeper than 5, or unsupported form each
  print `FAIL <palette>: --token cannot be resolved (<why>)`, and any pair using it prints
  `FAIL unchecked`. Nothing is skipped silently.
- **Pairs gated** (the ones the `globals.css` comment names, plus the website's own): ink, muted and action
  as text on ground, card and sand band (4.5:1); white on action and action-hover; danger/success; the
  website's footer, accent and soft-accent pairs; `--site-line-cooper` and `--site-line-strong` outlines (3:1).

## Result

Every pair passes in all six palettes; the figures reproduce the hand-measured ones (e.g. product ink on
ground 9.77, muted on sand band 4.98, action as text 4.88). **No colour was changed. No failing pair.**

## Proved to bite

Lightening `--site-action` to `#c08a5e` failed 6 pairs (2.34 to 2.98:1); misspelling `var(--site-actoin)`
failed loudly with the token named. Both were reverted and the script returned to green.

## Not done

- **Not added to CI.** `public-views` has about 90 s headroom (`#pvtmo`); this script runs in well under a
  second and needs no build, so it could join an existing cheap job. For the planner to file.
- The product block's grounds are not env-tinted (by design), so that is not checked per environment.
- The `globals.css` comment now says the figures are gated; the hand figures are kept as the record.
