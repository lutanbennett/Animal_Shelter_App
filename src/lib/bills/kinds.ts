import { can, type Permissions } from "@/lib/permissions/can";

/**
 * What an invoice is for. The CATALOGUE of kinds is data (bill_kinds, 0305): a kind is added in Bills settings
 * without a deploy. What a kind ASKS FOR on the form is its stored `bill_kinds.behaviour`
 * (0535), chosen when the kind is made and kept wherever it is moved (docs/decisions/2026-12-13-kind-tree-depth-and-behaviour.md).
 * Pure and client-safe.
 */
export type BillKind = { id: string; key: string; label: string; parentId: string | null; behaviour: KindRoute; sort: number; archived: boolean };

/**
 * The record a kind of bill is usually ATTACHED to, which decides what the Bills screen suggests matching it with and which card is
 * asked when it is attached there. It is an affordance, never a requirement: "utility" also needs the month covered.
 */
export const KIND_ROUTES = ["visit", "delivery", "job", "utility", "general"] as const;
export type KindRoute = (typeof KIND_ROUTES)[number];

export type KindTailoring = { route: KindRoute; premises: boolean; account: boolean };

/**
 * Every field a kind implies is optional (Answer B). Every behaviour offers a place and an account, both optional
 * (docs/decisions/2026-12-10-bill-category-is-not-a-route.md). The kind's parent is never read: a move groups reporting only.
 */
export function tailoringOf(kind: BillKind): KindTailoring {
  return { route: kind.behaviour, premises: true, account: true };
}

/** Which of the two the CSV import and its template call a bill of this route: a utility bill (it names the month covered) or a general one. */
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
    case "utility":
    case "general":
      return can(perms, "bills.all");
  }
}

/**
 * The kinds this login may choose, derived from its cards like photoCategoriesFor(): a kind is offered when the login holds bills.all,
 * or the activity of the record it attaches to (stock.delivery, medical.visits). Archived kinds are not offered.
 */
export function kindsFor(perms: Permissions | null | undefined, all: readonly BillKind[]): BillKind[] {
  return all.filter((k) => !k.archived && (can(perms, "bills.all") || mayFileRoute(perms, tailoringOf(k).route)));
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
