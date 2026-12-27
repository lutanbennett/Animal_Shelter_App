import { jsonLdScript } from "@/lib/site/json-ld";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { demoEntryHref } from "@/lib/auth/demo-guest";
import { getT } from "@/lib/i18n/get-t";
import { isPlatformSearchOpen, isPlatformSiteLocked } from "@/lib/public-site";
import { isProductAdmin } from "@/lib/auth/product-admin";
import { getSiteOrigin } from "@/lib/site-origin";
import { isPlatformHostname, platformHost, requestHost } from "@/lib/site-hosts";
import Image from "next/image";
import { productFeaturePath, PRODUCT_FAQ, PRODUCT_FAQ_ON_OVERVIEW, PRODUCT_SPENDING } from "@/lib/platform-features";
import { createClient } from "@/lib/supabase/server";
import { loadProductPage, productImageUrl, overlayProductText, productPhotoId, productText } from "@/lib/site/product-content";
import { ProductMockup } from "./ProductMockup";
import { ProductNav } from "./ProductNav";
import { ProductLocked } from "./ProductLocked";

/** Locked and not a product administrator (#cjlck): no words, picture or share preview of the site they cannot see. */
async function showsLocked(): Promise<boolean> {
  return isPlatformSiteLocked() && !(await isProductAdmin());
}

/**
 * The words come from the console's rows (#pcmsx, /platform/content) laid over the dictionary, which is the fallback, so a missing row never blanks the page.
 * The product page (#apxld, rebuilt as a product introduction in #cjlnd): what a stranger at cooperjaidee.org lands on.
 * Static words only. It reads no table and lists no shelter or account, so it cannot be used to find out which exist.
 * Every link is a plain link; none is an action that needs a card. With the feature pages under /platform/features/ (#psubp) it is one of the only pages under /platform that are ever
 * for search engines, and only when PLATFORM_SEARCH says "open" (src/lib/public-site.ts, #cjseo): its own robots
 * metadata follows that switch, so the page and robots.txt always agree. Closed is the default.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  if (await showsLocked()) return { title: { absolute: t.admin.productAdmin.platformName }, robots: { index: false, follow: false } };
  const content = await loadProductPage(await createClient(), "home");
  const a = overlayProductText(content, locale, t.admin.productAdmin.about, ["features", "slug"]);
  const open = isPlatformSearchOpen();
  const origin = await getSiteOrigin();
  const en = "/platform/about";
  const th = "/th/platform/about";
  const self = locale === "th" ? th : en;
  return {
    ...(origin ? { metadataBase: origin } : {}),
    title: { absolute: a.searchTitle },
    description: a.metaDescription,
    robots: { index: open, follow: open },
    alternates: { canonical: self, languages: { en, th, "x-default": en } },
    openGraph: { type: "website", url: self, siteName: t.admin.productAdmin.platformName, title: a.searchTitle, description: a.metaDescription, locale: locale === "th" ? "th_TH" : "en_US" },
    twitter: { card: "summary", title: a.searchTitle, description: a.metaDescription },
  };
}

const cta = "inline-block rounded bg-primary px-6 py-3 text-base font-medium !text-white hover:opacity-90";

export default async function AboutPage() {
  const h = await headers();
  if (platformHost() && !isPlatformHostname(requestHost((n) => h.get(n)) ?? "")) notFound();
  if (await showsLocked()) return <ProductLocked />;
  const demo = await demoEntryHref();
  const { t, locale } = await getT();
  const content = await loadProductPage(await createClient(), "home");
  const a = overlayProductText(content, locale, t.admin.productAdmin.about, ["features", "slug"]);
  const heroPhoto = productPhotoId(content, "hero.photo");
  const heroAlt = productText(content, "hero.photo", locale);
  const origin = await getSiteOrigin();
  const jsonLd = jsonLdScript({
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: t.admin.productAdmin.platformName,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: a.metaDescription,
    inLanguage: ["en", "th"],
    audience: { "@type": "Audience", audienceType: locale === "th" ? "ศูนย์พักพิงสัตว์" : "Animal shelters and rescues" },
    ...(origin ? { url: new URL(locale === "th" ? "/th/platform/about" : "/platform/about", origin).toString() } : {}),
  });
  return (
    <main data-public-site data-product-site className="flex flex-1 flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <ProductNav bands={a.bands} homeLabel={a.navHome} navLabel={a.navLabel} menuButton={a.menuButton} menuFeatures={a.menuFeatures} menuAbout={a.menuAbout} faqLabel={t.admin.productAdmin.faq.navLabel} current="home" th={locale === "th"} />
      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-6 py-12 lg:grid-cols-2 lg:py-20">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-primary">{a.kicker}</p>
          <h1 className="mt-2 text-4xl font-semibold text-foreground sm:text-5xl">{a.heading}</h1>
          <p className="mt-4 text-lg text-foreground">{a.lead}</p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <a href="/platform/enquire" className={cta}>
              {a.enquire}
            </a>
            {demo && (
              <a href={demo} className="text-sm font-medium text-foreground underline hover:text-primary">
                {t.admin.productAdmin.demo.link}
              </a>
            )}
            <a href="#features" className="text-sm font-medium text-foreground underline hover:text-primary">
              {a.seeMore}
            </a>
          </div>
        </div>
        {heroPhoto ? (
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-surface">
            <Image src={productImageUrl(heroPhoto, 800)} alt={heroAlt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
          </div>
        ) : (
          <ProductMockup mock={a.bands[0].mock} />
        )}
      </section>

      {/* #cjtwo: the page leads on two things (Lutan, 2026-11-30), then one short list; each subject keeps its own page. */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-6 py-12 md:grid-cols-3 md:gap-10">
          {a.claims.map((c) => (
            <div key={c.name}>
              <h2 className="text-xl font-semibold text-foreground sm:text-2xl">{c.name}</h2>
              <p className="mt-3 text-base text-foreground">{c.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="mx-auto w-full max-w-6xl px-6 py-12">
        <h2 className="text-2xl font-semibold text-foreground">{a.featuresTitle}</h2>
        <ul className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {a.bands.map((b) => (
            <li key={b.slug}>
              <a href={productFeaturePath(b.slug, locale === "th")} className="font-semibold text-primary hover:underline">
                {b.name} →
              </a>
              <p className="mt-1 text-sm text-foreground">{b.text}</p>
            </li>
          ))}
        </ul>
        {!heroPhoto && <p className="mt-8 text-xs text-muted">{a.sampleNote}</p>}
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 py-12">
        <h2 className="text-2xl font-semibold text-foreground">{a.whoTitle}</h2>
        <p className="mt-2 max-w-prose text-foreground">{a.who}</p>
        <p className="mt-3 max-w-prose text-foreground">{a.whoMore}</p>
      </section>

      {/* #objin: the questions that decide an enquiry, read from the FAQ's own items (one source of truth), by position in PRODUCT_FAQ_ON_OVERVIEW. */}
      <section className="mx-auto w-full max-w-6xl px-6 py-12">
        <h2 className="text-2xl font-semibold text-foreground">{a.questionsTitle}</h2>
        <dl className="mt-6 grid gap-8 md:grid-cols-3">
          {PRODUCT_FAQ_ON_OVERVIEW.map((n) => t.admin.productAdmin.faq.items[n]).filter(Boolean).map((i) => (
            <div key={i.q}>
              <dt className="text-lg font-semibold text-foreground">{i.q}</dt>
              <dd className="mt-2 text-foreground">{i.a}</dd>
            </div>
          ))}
        </dl>
        <a href={locale === "th" ? `/th${PRODUCT_FAQ}` : PRODUCT_FAQ} className="mt-6 inline-block text-sm font-medium text-foreground underline hover:text-primary">
          {a.moreQuestions} →
        </a>
      </section>

      {/* #pcost: the figure is Lutan's and is not here yet. Fill priceLine (dictionary or console row) and it shows; nothing else changes. */}
      <section className="mx-auto w-full max-w-6xl px-6 pb-12">
        <h2 className="text-2xl font-semibold text-foreground">{a.costTitle}</h2>
        <p className="mt-2 max-w-prose text-foreground">{a.costText}</p>
        {a.priceLine ? <p className="mt-3 max-w-prose text-lg font-semibold text-foreground">{a.priceLine}</p> : null}
        <a href={locale === "th" ? `/th${PRODUCT_SPENDING}` : PRODUCT_SPENDING} className="mt-3 inline-block text-sm font-medium text-foreground underline hover:text-primary">
          {a.spendingLink} →
        </a>
      </section>

      <section className="border-y border-border bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-3 px-6 py-12">
          <h2 className="text-2xl font-semibold text-foreground">{a.joinTitle}</h2>
          <p className="text-foreground">{a.joinText}</p>
          <a href="/platform/enquire" className={cta}>
            {a.enquire}
          </a>
        </div>
      </section>

    </main>
  );
}
