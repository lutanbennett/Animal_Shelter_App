/**
 * The names Lanna goes by, used ONLY when there is no request scope at all (a cron job, scripts/deploy.mjs).
 * A shelter row with empty names no longer falls back to these: namesFromRow() reads PRODUCT_NAMES. Imports nothing, so a Node script can load it by type stripping. This file and
 * shelter-settings.ts are the only places outside the manual and the recorded files that may name Lanna
 * (docs/shelter-settings-registry.json, scripts/check-no-lanna-literal.mjs).
 */
export type ShelterNames = { displayName: string; shortName: string };

export const DEFAULT_SHELTER_NAMES: ShelterNames = {
  displayName: "Lanna Care for Animals",
  shortName: "Lanna Care",
};

/**
 * The names the PRODUCT goes by, answered when a request names no shelter at all: the platform's own host
 * (shelter_hosts.shelter_id NULL) or an address nobody registered. Widen, never narrow (#cjlgn, the #g5z6q family):
 * when nothing is known the page carries the product's identity, never a customer's. One word, never with a space.
 */
export const PRODUCT_NAMES: ShelterNames = {
  displayName: "CooperJaidee",
  shortName: "CooperJaidee",
};

/**
 * A shelters row's names, falling back per field to PRODUCT_NAMES: a shelter that has typed no name reads as the product,
 * never as another customer (the same answer #cjlgn gave a request naming no shelter). Widen, never narrow. Pure, so a
 * test can resolve two shelters. DEFAULT_SHELTER_NAMES is no longer reached from here.
 */
export function namesFromRow(row: { display_name?: string | null; short_name?: string | null } | null | undefined): ShelterNames {
  return {
    displayName: row?.display_name?.trim() || PRODUCT_NAMES.displayName,
    shortName: row?.short_name?.trim() || PRODUCT_NAMES.shortName,
  };
}
