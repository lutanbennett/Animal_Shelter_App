# A shelter chooses the colours of its own public pages (#thmcl)

2026-12-05. Option (a) of the item: a short list of ready-made themes, not a free colour picker.

## Where it is stored
`site_content.colour_scheme` (migration `0486`), one nullable text column, beside the other website choices (`0481`, `0484`). The
Settings -> Website form already saves to `site_content`, so there is no second write path. `public_site_content` is restated
with the one appended column (same WHERE as `0430`/`0481`/`0484`; registered in `docs/hard-coded-security-registry.json`).
The DB check is only "a short lowercase word", not a list of keys, so a new theme needs no migration; the app treats an
unknown key as the standard palette. Null = standard, so every shelter looks as today until it picks.

## The themes: three, plus Standard
Three is enough to feel like a choice and few enough to measure properly: **ocean** (blue), **meadow** (green), **berry**
(rose). Each redefines the whole `--site-*` set in a `:root[data-site-theme="…"]` block in `globals.css`; the default block is
untouched. Contrast is checked pair by pair by `scripts/check-theme-contrast.mjs`, extended to assemble every theme under
production, dev and UAT (9 palettes). Worst text pair per theme: ocean 5.59:1, meadow 5.32:1, berry 5.64:1 (AA needs 4.5:1);
weakest outline (`site-line-strong` on cream) 3.58 to 3.83:1 (needs 3:1). The checker also fails if the picker's swatch copy
in `src/lib/site/theme.ts` drifts from the CSS.

## The environment marker keeps winning
The theme blocks sit before the dev and UAT `--site-*` blocks (same specificity, later wins), so on dev/UAT the environment's
cream, paper, sand, line, action and footer override the shelter's. Proven on a real dev page (see the test plan): shelter
with Ocean saved, dev page shows `data-site-theme="ocean"`, ink `#17222e` (Ocean's) but action `#0f6b63`, cream `#eef3ec`,
footer `#1c2422` (dev's). The contrast check runs each theme *with* the environment's overrides on top, since that mix is what
renders there.

## The control
A radio group of swatches at the top of the settings form (`SiteSettingsForm`), drawn only when `canEdit || canPropose`, the
same condition that draws Save. Saved by the existing action (`parseSiteTheme` in the patch). A login holding Manage website
publishes straight away (no approval step, as ruled 2026-12-05); a proposer's change goes in the draft as everything else on
that form does.

## Found, not fixed
- The settings form sits under the **Contact** tab of Website, so colours are found there. Moving it would restructure the
  screen, which the brief rules out.
- `npx tsc --noEmit` in a fresh worktree reports `Cannot find name 'PageProps'` (generated route types); unrelated to this change.
- **Why the column is `colour_scheme`, not `site_theme`.** `scripts/check-translations-unlisted.mjs` matches `(\w+_th)` with no
  word boundary, so `site_theme` is read as a Thai column `site_th` and the test suite fails. The first draft used `site_theme`;
  it was reverted on dev (drop view, drop column, restate the view) and `0486` re-applied under the new name. The regex is a
  false positive worth a `\b` for the planner to file; I did not touch that gate.
- Re-proved on the form after the rename: Meadow saved, read back, and on dev the page carries `data-site-theme="meadow"`
  with the theme's ink and dev's action colour.
