import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n/get-t";
import { isPlatformSearchOpen } from "@/lib/public-site";
import { PRODUCT_FAQ, PRODUCT_HOME } from "@/lib/platform-features";
import { createClient } from "@/lib/supabase/server";
import { loadProductPage, overlayProductText } from "@/lib/site/product-content";
import { getSiteOrigin } from "@/lib/site-origin";
import { isPlatformHostname, platformHost, requestHost } from "@/lib/site-hosts";
import { ProductNav } from "../about/ProductNav";

/**
 * The product site's questions page (#cjfaq): what a shelter asks before it enquires. The words are the dictionaries'
 * (t.admin.productAdmin.faq), not the console's, so every answer stays tied to the record it came from
 * (docs/decisions/2026-12-01-product-faq.md). Plain links, no table read but the home page's rows for the nav's words, no card.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  const f = t.admin.productAdmin.faq;
  const open = isPlatformSearchOpen();
  const origin = await getSiteOrigin();
  const th = `/th${PRODUCT_FAQ}`;
  const self = locale === "th" ? th : PRODUCT_FAQ;
  return {
    ...(origin ? { metadataBase: origin } : {}),
    title: { absolute: f.searchTitle },
    description: f.metaDescription,
    robots: { index: open, follow: open },
    alternates: { canonical: self, languages: { en: PRODUCT_FAQ, th, "x-default": PRODUCT_FAQ } },
    openGraph: { type: "website", url: self, siteName: t.admin.productAdmin.platformName, title: f.searchTitle, description: f.metaDescription, locale: locale === "th" ? "th_TH" : "en_US" },
    twitter: { card: "summary", title: f.searchTitle, description: f.metaDescription },
  };
}

export default async function FaqPage() {
  const h = await headers();
  if (platformHost() && !isPlatformHostname(requestHost((n) => h.get(n)) ?? "")) notFound();
  const { t, locale } = await getT();
  const f = t.admin.productAdmin.faq;
  const home = await loadProductPage(await createClient(), "home");
  const a = overlayProductText(home, locale, t.admin.productAdmin.about, ["features", "slug"]);
  const homeHref = locale === "th" ? `/th${PRODUCT_HOME}` : PRODUCT_HOME;
  return (
    <main data-public-site data-product-site className="flex flex-1 flex-col">
      <ProductNav bands={a.bands} homeLabel={a.navHome} navLabel={a.navLabel} menuButton={a.menuButton} menuFeatures={a.menuFeatures} menuAbout={a.menuAbout} faqLabel={f.navLabel} current="faq" th={locale === "th"} />
      <section className="mx-auto w-full max-w-3xl px-6 pt-8">
        <a href={homeHref} className="text-sm font-medium text-foreground underline hover:text-primary">
          ← {a.backHome}
        </a>
      </section>
      <section className="mx-auto w-full max-w-3xl px-6 py-10">
        <h1 className="text-4xl font-semibold text-foreground">{f.heading}</h1>
        <p className="mt-4 text-lg text-muted">{f.lead}</p>
        <dl className="mt-8 divide-y divide-border border-y border-border">
          {f.items.map((i) => (
            <div key={i.q} className="py-5">
              <dt className="text-lg font-semibold text-foreground">{i.q}</dt>
              <dd className="mt-2 text-foreground">{i.a}</dd>
            </div>
          ))}
        </dl>
        <a href="/platform/enquire" className="mt-8 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90">
          {f.enquire}
        </a>
      </section>
    </main>
  );
}
