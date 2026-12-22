import { labelOr, type Labels } from "@/lib/i18n/labels";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

/**
 * The homepage's impact band (docs/design/homepage-desktop.png): four big
 * numbers on the forest band under the hero.
 *
 * The mockup asks for "300+ in our care today", "animals rehomed since
 * [YEAR]", "sterilisations in local villages" and "temple and community
 * dogs supported". Only the first has data today, so until part 4 of the
 * redesign answers the other three (backlog, "Public site redesign"), the
 * band shows what public_shelter_stats can count — every figure real, none
 * a placeholder (Lutan, 2026-09-26). A new figure is one more entry here
 * and one more column on the view; the band takes 1–4 tiles.
 */

/** public_shelter_stats (0039, 0062, 0073) — counts only, granted to anon. */
export type ShelterStats = {
  // NULL = the count is switched off in Settings -> Website (0328): no tile, whatever the number is.
  in_care: number | null;
  in_foster: number | null;
  in_treatment: number | null;
  adopted_last_7_days: number;
  adopted_this_year: number | null;
};

export const SHELTER_STATS_COLUMNS =
  "in_care, in_foster, in_treatment, adopted_last_7_days, adopted_this_year";

export type ImpactStat = {
  key: string;
  value: number;
  label: string;
};

/**
 * A live count below this is left off the band. "1 adopted this year" and
 * "0 with foster families" are true, and in a band meant to show the
 * shelter's scale they are the two numbers a donor least wants to see
 * (public site review 2026-10-13, §3.7). The tile comes back on its own
 * once the count does. Only the live counts: the baseline figures below
 * are history and always show.
 */
export const LIVE_TILE_MIN = 2;

export function impactStats(t: Dictionary, stats: ShelterStats | null): ImpactStat[] {
  if (!stats) return [];
  const s = t.home.stats;
  return [
    { key: "in-care", value: stats.in_care, label: s.inCare },
    { key: "adopted-this-year", value: stats.adopted_this_year, label: s.adoptedThisYear },
    { key: "in-foster", value: stats.in_foster, label: s.inFoster },
    { key: "in-treatment", value: stats.in_treatment, label: s.inVetCare },
  ]
    // A switched-off count arrives as null (0328) and is no tile; the threshold is a separate rule.
    .flatMap((stat) => (stat.value !== null && stat.value >= LIVE_TILE_MIN ? [{ ...stat, value: stat.value }] : []));
}

/**
 * public_impact_figures (0156): a hand-entered baseline plus a live count
 * since its date, added up by the view on every read. Only figures with a
 * baseline entered are in it, so a figure nobody has set is simply absent.
 * Since 0169 that includes the outreach figures: community_dogs (dogs helped
 * at outreach visits, counted again on each visit) and villages_sterilised,
 * both counted from the visit notes. With no baseline they show no tile at
 * all, never "0 dogs helped", because the Director's starting number is the
 * larger part of the claim.
 *
 * These go first on the band, before today's counts from impactStats: a
 * lifetime total is the shelter's record, and a visitor should meet it
 * before this year's count (review §3.7).
 */
export type ImpactFigure = {
  key: string;
  label: string;
  labels: Labels;
  total: number;
  since_year: number | null;
};

export const IMPACT_FIGURE_COLUMNS = "key, label, labels, total, since_year";

/** Tiles for the band, in the Thai label when the reader wants it and one exists. */
export function impactFigureStats(
  figures: ImpactFigure[] | null,
  locale: "en" | "th",
  sinceTemplate: string,
): ImpactStat[] {
  return (figures ?? []).map((f) => {
    const label = labelOr(f.labels, "label", locale, f.label);
    return {
      key: `figure-${f.key}`,
      value: f.total,
      // No year entered: the label exactly as before, no "since".
      label: f.since_year
        ? sinceTemplate.replace("{label}", label).replace("{year}", String(f.since_year))
        : label,
    };
  });
}

/** impact_baselines (0156), as the Settings editor reads them. */
export type ImpactBaselineRow = {
  key: string;
  label: string;
  labels: Labels;
  baseline_count: number | null;
  baseline_date: string | null;
  since_year: number | null;
  set_at: string;
  /** False = left off the public band while the numbers above stay as entered (0328). */
  show_on_website: boolean;
};
