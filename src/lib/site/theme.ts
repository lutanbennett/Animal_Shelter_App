/**
 * The colour theme a shelter picked for its public pages (#thmcl, migration 0486; docs/decisions/2026-12-05-shelter-theme-colours.md).
 * Each is a `:root[data-site-theme="…"]` block in src/app/globals.css that redefines the `--site-*` tokens the public pages draw
 * from; the standard palette has no block and no attribute. A short, measured list on purpose: every theme's pairs are checked
 * against WCAG AA by `node scripts/check-theme-contrast.mjs`, which is the whole reason this is a list and not a free colour picker.
 *
 * Distinct from src/lib/theme/themes.ts, which is a PERSON's own colour theme for the app.
 */
export const SITE_THEMES = ["ocean", "meadow", "berry"] as const;
export type SiteTheme = (typeof SITE_THEMES)[number];

/** Swatches for the picker: [page, action, footer]. Copies of globals.css values; check-theme-contrast.mjs fails if they drift. */
export const SITE_THEME_PREVIEW: Record<SiteTheme, [string, string, string]> = {
  ocean: ["#eef3f8", "#1d5fa8", "#14202e"],
  meadow: ["#f1f4ea", "#3f6b1f", "#1f2a1a"],
  berry: ["#f8eef1", "#a1264f", "#2e1822"],
};
/** The standard palette's swatches, for the "Standard" choice. */
export const SITE_THEME_STANDARD_PREVIEW: [string, string, string] = ["#f6f1e7", "#8a5429", "#2a2118"];

/** A stored or posted value as a theme, or null for the standard palette. An unknown key (a theme since removed) is null, never an error. */
export function parseSiteTheme(value: unknown): SiteTheme | null {
  return typeof value === "string" && (SITE_THEMES as readonly string[]).includes(value) ? (value as SiteTheme) : null;
}
