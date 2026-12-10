import { can, type Permissions } from "@/lib/permissions/can";

/**
 * What an invoice is for. The CATALOGUE of kinds is data (bill_kinds, 0305): a kind is added in Bills settings
 * without a deploy. What a kind ASKS FOR on the form is code, keyed by `bill_kinds.key`, and is the table below.
 * A kind the table does not know (one added in settings) gets the plain form and is filed as a general bill:
 * the unrecognised value is widened to the plain case, never narrowed to a named kind (docs/decisions/2026-11-03-bills-interface-half.md).
 * Pure and client-safe.
 */
export type BillKind = { id: string; key: string; label: string; parentId: string | null; sort: number; archived: boolean };

/**
 * The record a kind of bill is usually ATTACHED to, which decides what the Bills screen suggests matching it with and which card is
 * asked when it is attached there. It is an affordance, never a requirement: "utility" is the one route with a table of its own
 * (it needs the month covered), and every other kind may also be filed on its own as a general bill (see filedAs).
 */
export type KindRoute = "visit" | "delivery" | "job" | "utility" | "general";

export type KindTailoring = { route: KindRoute; premises: boolean; account: boolean };

/**
 * Every field a kind implies is optional (Answer B): Other, and anything unknown, is the plain form. The plain form offers a place
 * and an account too, both optional (docs/decisions/2026-12-10-bill-category-is-not-a-route.md): a shelter that files a bill on its own
 * still knows who it was from and where it was for.
 */
const PLAIN: KindTailoring = { route: "general", premises: true, account: true };

const KNOWN: Record<string, KindTailoring> = {
  vet_appointment: { route: "visit", premises: true, account: true },
  food: { route: "delivery", premises: true, account: true },
  medicine: { route: "delivery", premises: true, account: true },
  maintenance: { route: "job", premises: true, account: true },
  materials: { route: "general", premises: true, account: true },
  cleaning_products: { route: "general", premises: true, account: true },
  utilities: { route: "utility", premises: true, account: true },
  other: PLAIN,
};

/** The tailoring of a kind: its own key's, else its nearest known ancestor's (a utility type under Utilities), else plain. */
export function tailoringOf(kind: BillKind, all: readonly BillKind[]): KindTailoring {
  let k: BillKind | undefined = kind;
  for (let i = 0; k && i < 5; i++) {
    const known = KNOWN[k.key];
    if (known) return known;
    const parent: string | null = k.parentId;
    k = parent ? all.find((x) => x.id === parent) : undefined;
  }
  return PLAIN;
}

/** Where a bill of this route is filed WITHOUT attaching it to anything: utility bills have their own table, every other route is a general bill. */
export function filedAs(route: KindRoute): "utility" | "general" {
  return route === "utility" ? "utility" : "general";
}

/** Whether this login may file a card of this route: the question the route's own action asks. */
export function mayFileRoute(perms: Permissions | null | undefined, route: KindRoute): boolean {
  switch (route) {
    case "visit":
      return can(perms, "medical.visits", "edit");
    case "delivery":
      return can(perms, "stock.delivery");
    case "job":
      return can(perms, "maintenance.bills");
    case "utility":
      return can(perms, "bills.utilities");
    case "general":
      return can(perms, "bills.general");
  }
}

/** Whether this login may file a bill of this kind on its own (no delivery, visit or job): the activity of the table it lands in. */
export function mayFileAlone(perms: Permissions | null | undefined, kind: BillKind, all: readonly BillKind[]): boolean {
  return mayFileRoute(perms, filedAs(tailoringOf(kind, all).route));
}

/**
 * The kinds this login may choose, derived from its cards like photoCategoriesFor(): a kind is offered when the login holds the
 * activity of the table it is filed in on its own (bills.general or bills.utilities), or of the record it attaches to
 * (stock.delivery, medical.visits, maintenance.bills). Archived kinds are not offered.
 */
export function kindsFor(perms: Permissions | null | undefined, all: readonly BillKind[]): BillKind[] {
  return all.filter((k) => !k.archived && (mayFileAlone(perms, k, all) || mayFileRoute(perms, tailoringOf(k, all).route)));
}

/** A kind's key is made once, from its first label, and never changes: the form it asks for is code keyed by it. */
export function keyFromLabel(label: string): string {
  const slug = label
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!slug) return "kind";
  return /^[a-z]/.test(slug) ? slug.slice(0, 40) : `kind_${slug.slice(0, 35)}`;
}
