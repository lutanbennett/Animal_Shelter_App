import type { ReactElement } from "react";
import { ROUTES, routeFor, routesFor, type RouteEntry } from "@/lib/permissions/routes";
import { CARDS, type CardKey } from "@/lib/permissions/cards";
import type { Permissions } from "@/lib/permissions/can";
import { OUTSIDE_REGISTRY, cardTile, changePasswordTile, manualTile, releaseNotesTile } from "@/lib/home/tiles";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { CatalogueIcon } from "./catalogue-shared";

export type { CatalogueIcon };
export { iconFileStem } from "./catalogue-shared";

type El = { type: unknown; props?: Record<string, unknown> };

const attrName = (k: string) => k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const esc = (v: unknown) => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The drawing inside a lucide icon's <svg>: its shapes, as markup. react-dom/server is not allowed in a page, so the element tree is walked directly. */
function shapes(node: unknown): string {
  if (Array.isArray(node)) return node.map(shapes).join("");
  const el = node as El | null;
  if (!el || typeof el !== "object" || typeof el.type !== "string") return "";
  const { children, ...attrs } = el.props ?? {};
  const a = Object.entries(attrs)
    .filter(([k, v]) => k !== "key" && v != null)
    .map(([k, v]) => ` ${attrName(k)}="${esc(v)}"`)
    .join("");
  return `<${el.type}${a}/>` + shapes(children);
}

/** Calls a lucide forwardRef icon for its element. This lucide version hands its shapes over as props.icon.node ([tag, attrs] pairs). */
function iconInner(icon: RouteEntry["icon"]): string {
  const render = (icon as unknown as { render?: (p: object, r: null) => ReactElement }).render;
  const root = (render ? render({}, null) : (icon as unknown as (p: object) => ReactElement)({})) as unknown as El;
  const node = (root.props as { icon?: { node?: [string, Record<string, unknown>][] } } | undefined)?.icon?.node;
  if (node) return node.map(([tag, attrs]) => shapes({ type: tag, props: attrs })).join("");
  return shapes((root.props as { children?: unknown } | undefined)?.children);
}

type Page = { path: string; label: string; icon: RouteEntry["icon"] };

/** The pages that would otherwise share a name with an everyday one. */
const MANAGE_PAGES = new Set(["/management/contacts", "/management/suppliers", "/management/clinics", "/admin/enclosures"]);

/** The page's own label, except where two icons would look the same. Lower-casing changes nothing in Thai or Lao. */
function iconName(t: Dictionary, p: Page): string {
  const h = t.account.homeIcons;
  const within = (phrase: string) => phrase.replace("{page}", p.label.toLocaleLowerCase());
  if (p.path.startsWith("/admin/setup/import/")) return within(h.importName);
  if (MANAGE_PAGES.has(p.path)) return within(h.manageName);
  return p.path === "/bills/list" ? h.allBills : p.label;
}

function toIcons(t: Dictionary, pages: Iterable<Page>): CatalogueIcon[] {
  const seen = new Set<string>();
  const out: CatalogueIcon[] = [];
  for (const p of pages) {
    if (seen.has(p.path)) continue;
    seen.add(p.path);
    out.push({ path: p.path, label: iconName(t, p), inner: iconInner(p.icon) });
  }
  return out;
}

/** Every page a card opens, with the card's own label and the icon its tile uses (outside-registry pages included). */
function cardPages(t: Dictionary): Page[] {
  return Object.values(CARDS).flatMap((card) =>
    [card.opens].flatMap((path) => {
      const icon = (OUTSIDE_REGISTRY as Partial<typeof OUTSIDE_REGISTRY>)[path]?.icon ?? routeFor(path)?.icon;
      return icon ? [{ path, label: card.label(t), icon }] : [];
    }),
  );
}

/**
 * One icon per page: the route registry first (first entry wins for a shared path, so file names already in the
 * shared Drive folder stay put), then every page a card opens that the registry does not hold (Bills, Residents,
 * Assistant, My tasks), then the user manual, whose tile is on every home whatever the cards, so every tile on a home has an icon. Pass a viewer's permissions to keep only the pages
 * they can open; pass none for the full set (the Drive sync).
 */
export function iconCatalogue(t: Dictionary, perms?: Permissions): CatalogueIcon[] {
  const registry: Page[] = (perms ? routesFor(perms) : ROUTES).map((r) => ({ path: r.path, label: r.label(t), icon: r.icon }));
  const cards = perms ? Object.keys(CARDS).flatMap((key) => cardTile(key as CardKey, perms, t) ?? []).map((x) => ({ path: x.href, label: x.label, icon: x.icon })) : cardPages(t);
  const manual = manualTile(t);
  const always = [manual, releaseNotesTile(t), changePasswordTile(t)].map((x) => ({ path: x.href, label: x.label, icon: x.icon }));
  return toIcons(t, [...registry, ...cards, ...always]);
}
