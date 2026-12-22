/**
 * The sidebar's map of every page, grouped by SUBJECT (#mgnav, 2026-12-09).
 *
 * LAYOUT ONLY. Whether an entry is drawn is decided by the login's own cards (canOpen on the
 * registry entry), never by this list; a heading with nothing under it is not drawn. No group
 * names a role, so a shelter may call its roles anything and still gets a complete menu.
 * A path in two groups, or a page that sits on two hubs, is deliberate: both entries show.
 */

export type SubjectGroupKey = "money" | "animals" | "place" | "people" | "publicFace" | "running" | "settings";

export type SubjectGroup = { key: SubjectGroupKey; paths: readonly string[] };

export const SUBJECT_GROUPS: readonly SubjectGroup[] = [
  {
    key: "money",
    paths: [
      "/management/donations", "/management/campaigns", "/management/cashflow", "/management/expenses",
      "/management/tax-pack",
      "/management/purchasing", "/bills/list", "/bills/new", "/bills/owed", "/bills/utilities", "/bills/vet-costs", "/bills/import", "/bills/settings",
      "/management/merch-shop", "/admin/shop",
    ],
  },
  {
    key: "animals",
    paths: [
      "/appointments", "/upcoming-visits", "/management/clinics", "/clinics", "/management/medications",
      "/awaiting-documents", "/uploads/waiting", "/management/diets", "/management/prescription-exceptions", "/management/health-schedule", "/management/sterilisation-drives",
      "/management/animal-reports", "/operations/medication-list", "/operations/feeding-list",
      "/medical/triage", "/medical/weight", "/medical/photos", "/medical/diets", "/photos/add",
    ],
  },
  {
    key: "place",
    paths: ["/enclosures", "/enclosures/playing-cards", "/maintenance", "/stocktake", "/deliveries", "/admin/facility-map"],
  },
  {
    key: "people",
    paths: ["/contacts", "/management/contacts", "/suppliers", "/management/suppliers", "/management/suppliers/remembered-names", "/management/shelter-friends", "/admin/who-does-what"],
  },
  {
    key: "publicFace",
    paths: ["/admin/website", "/website-updates", "/text/approve", "/photos/approve", "/memes", "/reels", "/projects", "/outreach"],
  },
  {
    key: "running",
    paths: [
      "/review", "/management/dashboard", "/management/recurring-jobs", "/management/stock-usage", "/management/translations",
      "/management/files", "/management/drive-links", "/management/foundation-papers", "/management/foundation-papers/board-ids",
      "/management/events",
    ],
  },
  {
    key: "settings",
    paths: [
      "/admin/enclosures", "/admin/zones", "/admin/immunization-types", "/admin/procedure-types",
      "/admin/blood-test-types", "/admin/medications", "/admin/diets", "/admin/sign-in-buttons",
      "/admin/intake-date", "/admin/units", "/admin/setup/import/zones", "/admin/setup/import/enclosures",
      "/admin/setup/import/residents", "/admin/setup/import/contacts", "/admin/setup/import/placements",
      "/admin/status", "/admin/held-files", "/admin/google-connection",
    ],
  },
];

/**
 * What a login's menu draws: per group, the paths it may open, in order. `labelOf` gives a path's
 * label so two entries that read the same (a page on both hubs) draw once, for whichever copy
 * the login can open. Empty groups are left out.
 */
export function subjectMenuFor(
  opens: (path: string) => boolean,
  labelOf: (path: string) => string,
): { key: SubjectGroupKey; paths: string[] }[] {
  return SUBJECT_GROUPS.flatMap((g) => {
    const seen = new Set<string>();
    const paths = g.paths.filter((p) => {
      if (!opens(p)) return false;
      const label = labelOf(p);
      if (seen.has(label)) return false;
      seen.add(label);
      return true;
    });
    return paths.length > 0 ? [{ key: g.key, paths }] : [];
  });
}
