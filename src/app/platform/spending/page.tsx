import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n/get-t";
import { isPlatformSearchOpen } from "@/lib/public-site";
import { PRODUCT_HOME, PRODUCT_SPENDING, PRODUCT_SPENDING_PAGE } from "@/lib/platform-features";
import { createClient } from "@/lib/supabase/server";
import { loadProductPage, overlayProductText } from "@/lib/site/product-content";
import { getSiteOrigin } from "@/lib/site-origin";
import { isPlatformHostname, platformHost, requestHost } from "@/lib/site-hosts";
import { ProductNav } from "../about/ProductNav";

/**
 * Where the contributions go (#cstrn): the PROJECT's own expenses (equipment, subscriptions), typed by hand at Platform -> Content as
 * page "spending", with the dictionary as the fallback. Words and figures only, no photograph. One total in, an itemised list out
 * (docs/decisions/2026-12-06-where-the-money-goes.md). This is not a shelter's spending: no app table is read here. Public, no card.
 */
async function load() {
  const { t, locale } = await getT();
  const supabase = await createClient();
  const [home, rows] = await Promise.all([loadProductPage(supabase, "home"), loadProductPage(supabase, PRODUCT_SPENDING_PAGE)]);
  const s = overlayProductText(rows, locale, t.admin.productAdmin.spending);
  return { t, locale, home, s };
}

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale, s } = await load();
  const open = isPlatformSearchOpen();
  const origin = await getSiteOrigin();
  const th = `/th${PRODUCT_SPENDING}`;
  const self = locale === "th" ? th : PRODUCT_SPENDING;
  return {
    ...(origin ? { metadataBase: origin } : {}),
    title: { absolute: s.searchTitle },
    description: s.metaDescription,
    robots: { index: open, follow: open },
    alternates: { canonical: self, languages: { en: PRODUCT_SPENDING, th, "x-default": PRODUCT_SPENDING } },
    openGraph: { type: "website", url: self, siteName: t.admin.productAdmin.platformName, title: s.searchTitle, description: s.metaDescription, locale: locale === "th" ? "th_TH" : "en_US" },
    twitter: { card: "summary", title: s.searchTitle, description: s.metaDescription },
  };
}

export default async function SpendingPage() {
  const h = await headers();
  if (platformHost() && !isPlatformHostname(requestHost((n) => h.get(n)) ?? "")) notFound();
  const { t, locale, home, s } = await load();
  const a = overlayProductText(home, locale, t.admin.productAdmin.about, ["features", "slug"]);
  const homeHref = locale === "th" ? `/th${PRODUCT_HOME}` : PRODUCT_HOME;
  // A row with no "what" is an empty slot, not a line of the list.
  const items = s.items.filter((i) => i.what.trim());
  return (
    <main data-public-site data-product-site className="flex flex-1 flex-col">
      <ProductNav bands={a.bands} homeLabel={a.navHome} navLabel={a.navLabel} menuButton={a.menuButton} menuFeatures={a.menuFeatures} menuAbout={a.menuAbout} faqLabel={t.admin.productAdmin.faq.navLabel} current="spending" th={locale === "th"} />
      <section className="mx-auto w-full max-w-6xl px-6 pt-8">
        <a href={homeHref} className="text-sm font-medium text-foreground underline hover:text-primary">
          ← {a.backHome}
        </a>
      </section>
      <section className="mx-auto w-full max-w-3xl px-6 py-10">
        {s.kicker && <p className="text-sm font-medium uppercase tracking-wide text-primary">{s.kicker}</p>}
        <h1 className="mt-2 text-4xl font-semibold text-foreground">{s.heading}</h1>
        <p className="mt-4 text-lg text-muted">{s.lead}</p>

        <h2 className="mt-10 text-2xl font-semibold text-foreground">{s.inTitle}</h2>
        <div data-section="total-in" className="mt-3 rounded-lg border border-border bg-surface p-4">
          <p className="text-sm text-muted">{s.inLabel}</p>
          <p className="mt-1 text-3xl font-semibold text-foreground">{s.inTotal.trim() || s.notPublished}</p>
          {s.inTotal.trim() && s.inAsOf.trim() && <p className="mt-1 text-sm text-foreground">{s.inAsOf}</p>}
          <p className="mt-3 text-sm text-muted">{s.inNote}</p>
        </div>

        <h2 className="mt-10 text-2xl font-semibold text-foreground">{s.outTitle}</h2>
        {items.length === 0 ? (
          <p data-section="empty" className="mt-3 text-foreground">{s.empty}</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table data-section="spending-list" className="w-full border-collapse text-left text-foreground">
              <thead>
                <tr className="border-b border-border text-sm text-muted">
                  <th scope="col" className="py-2 pr-4 font-medium">{s.colDate}</th>
                  <th scope="col" className="py-2 pr-4 font-medium">{s.colWhat}</th>
                  <th scope="col" className="py-2 pr-4 font-medium">{s.colCost}</th>
                  <th scope="col" className="py-2 font-medium">{s.colKind}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i, n) => (
                  <tr key={n} className="border-b border-border align-top">
                    <td className="py-2 pr-4 whitespace-nowrap">{i.date}</td>
                    <td className="py-2 pr-4">{i.what}</td>
                    <td className="py-2 pr-4 whitespace-nowrap">{i.cost}</td>
                    <td className="py-2">{i.kind}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
