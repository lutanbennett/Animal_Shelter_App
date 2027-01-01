/**
 * PostgREST `or` expression for "not dead".
 *
 * Deceased residents are history: the residents list hides them unless asked,
 * and the clinic-visit / immunization pickers never offer them. `current_status`
 * is null for a resident whose placement hasn't been written yet, and a plain
 * `neq` would drop those rows too (SQL `<>` is null-unsafe), so the null case
 * is spelled out.
 */
export const NOT_DECEASED =
  "current_status.neq.Deceased,current_status.is.null";

/** The same, plus the animals a page was opened for: a dead one takes late entries from its own record (#dclck t3). */
export const notDeceasedOr = (ids: Iterable<string>) => {
  const named = [...ids].filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  return named.length ? `${NOT_DECEASED},resident_id.in.(${named.join(",")})` : NOT_DECEASED;
};

/** The status value itself, for the matching "only the dead" filter. */
export const DECEASED = "Deceased";

/** Adopted: history like Deceased, so no On-site / Off-site place holds them. */
export const ADOPTED = "Adopted";

/** At the shelter with no enclosure yet: the Unallocated chip on /residents. */
export const UNASSIGNED = "Unassigned";
