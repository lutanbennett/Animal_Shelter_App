import { PRODUCT_COOPER_PAGE, PRODUCT_FEATURE_SLUGS, PRODUCT_SPENDING_PAGE } from "@/lib/platform-features";
import { COOPER_PHOTO_KEY } from "@/lib/site/cooper-page";
import { homeShape, productPhotoId, productText, type ProductPageContent } from "@/lib/site/product-content";

/**
 * The content console as a mirror of the product pages (#pcedt). For every page the product draws, the slots a visitor would
 * see in the order they would see them, each carrying its EFFECTIVE words in both languages: the saved row where there is one,
 * otherwise the app's own wording from the dictionary. The precedence is `productText`'s (the function every page reads
 * through, and the one `cooperText` is built from), called here rather than written a second time.
 */
export type MirrorSlot = {
  key: string;
  kind: "text" | "photo";
  /** The last part of the key, which decides how the line is drawn (heading, kicker, lead...). */
  role: string;
  /** The key's parent, as a readable trail ("Bands · 1"), or "" for the page's own lines. */
  trail: string;
  en: string;
  th: string;
  /** Whether a saved row exists for this line: false means the words shown are the app's own. */
  hasRow: boolean;
  /** A row exists with English but no Thai, so a Thai visitor is shown the English. */
  thFallsBack: boolean;
  /** The Thai's queue state (pending, draft, stale, approved), or null when there is none or it is not known. */
  thStatus: string | null;
  driveFileId: string | null;
};
export type MirrorPage = { id: string; kind: "home" | "feature" | "cooper" | "spending"; slug?: string; slots: MirrorSlot[]; live: boolean };

type Base = Record<string, unknown>;

function walk(base: unknown, prefix: string, out: { key: string; en: string }[]) {
  if (typeof base === "string") out.push({ key: prefix, en: base });
  else if (Array.isArray(base)) base.forEach((v, i) => walk(v, prefix ? `${prefix}.${i}` : `${i}`, out));
  else if (base && typeof base === "object") for (const [k, v] of Object.entries(base as Base)) walk(v, prefix ? `${prefix}.${k}` : k, out);
}

function at(base: unknown, key: string): string {
  let cur: unknown = base;
  for (const part of key.split(".")) {
    if (cur == null || typeof cur !== "object") return "";
    cur = (cur as Base)[part];
  }
  return typeof cur === "string" ? cur : "";
}

const pretty = (part: string) => (/^\d+$/.test(part) ? String(Number(part) + 1) : part.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()));
const trailOf = (key: string) => {
  const parts = key.split(".");
  return parts.slice(0, -1).map(pretty).join(" · ");
};

function slot(content: ProductPageContent, key: string, enDefault: string, thDefault: string, kind: "text" | "photo" = "text"): MirrorSlot {
  const row = content.get(key);
  return {
    key,
    kind,
    role: key.split(".").pop() ?? key,
    trail: trailOf(key),
    en: productText(content, key, "en", enDefault),
    th: productText(content, key, "th", thDefault),
    hasRow: !!row,
    thFallsBack: !!row && !row.th.trim() && !!row.en.trim(),
    thStatus: row?.thStatus ?? null,
    driveFileId: productPhotoId(content, key),
  };
}

function fromBase(content: ProductPageContent, enBase: unknown, thBase: unknown): MirrorSlot[] {
  const lines: { key: string; en: string }[] = [];
  walk(enBase, "", lines);
  return lines.map((l) => slot(content, l.key, l.en, at(thBase, l.key)));
}

/** `about` and `cooper` are the English and Thai dictionary subtrees (t.admin.productAdmin.about / .cooper). `pages` is every page's rows, by page name. */
export function buildMirror(
  en: { about: Base; cooper: Base; spending: Base },
  th: { about: Base; cooper: Base; spending: Base },
  pages: Map<string, ProductPageContent>,
): MirrorPage[] {
  const empty: ProductPageContent = new Map();
  const out: MirrorPage[] = [];

  const home = pages.get("home") ?? empty;
  out.push({
    id: "home",
    kind: "home",
    live: true,
    slots: [slot(home, "hero.photo", "", "", "photo"), ...fromBase(home, homeShape(en.about), homeShape(th.about))],
  });

  for (const slug of PRODUCT_FEATURE_SLUGS) {
    const base = (en.about.features as Base)[slug];
    if (!base) continue;
    const content = pages.get(`feature-${slug}`) ?? empty;
    out.push({
      id: `feature-${slug}`,
      kind: "feature",
      slug,
      live: true,
      slots: [slot(content, "photo", "", "", "photo"), ...fromBase(content, base, (th.about.features as Base)[slug])],
    });
  }

  // Cooper's page reads five lines in this order (src/app/platform/cooper/page.tsx); the photo's words are its alt text.
  const c = pages.get(PRODUCT_COOPER_PAGE) ?? empty;
  const cs = (key: keyof typeof en.cooper) => slot(c, key as string, String(en.cooper[key] ?? ""), String(th.cooper[key] ?? ""));
  const photo = slot(c, COOPER_PHOTO_KEY, String(en.cooper.photoAlt ?? ""), String(th.cooper.photoAlt ?? ""), "photo");
  out.push({ id: PRODUCT_COOPER_PAGE, kind: "cooper", live: !!photo.driveFileId, slots: [cs("kicker"), cs("heading"), cs("story"), photo, cs("description")] });
  // Where the contributions go (#cstrn): every line of src/app/platform/spending/page.tsx, in the dictionary order. KEEP IN STEP: a line the page starts reading must be in the dictionary subtree, or it is not offered here.
  out.push({ id: PRODUCT_SPENDING_PAGE, kind: "spending", live: true, slots: fromBase(pages.get(PRODUCT_SPENDING_PAGE) ?? empty, en.spending, th.spending) });
  return out;
}
