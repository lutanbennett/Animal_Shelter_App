import { jsonLdScript } from "@/lib/site/json-ld";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n/get-t";
import { isPlatformSearchOpen } from "@/lib/public-site";
import { PRODUCT_FEATURE_SLUGS, PRODUCT_HOME, productFeaturePath } from "@/lib/platform-features";
import { createClient } from "@/lib/supabase/server";
import { loadProductPage, productImageUrl, overlayProductText, productPhotoId, productText } from "@/lib/site/product-content";
import { getSiteOrigin } from "@/lib/site-origin";
import { isPlatformHostname, platformHost, requestHost } from "@/lib/site-hosts";
import listShot from "./screens/residents-list.png";
import recordShot from "./screens/resident-record.png";
import phoneShot from "./screens/resident-record-phone.png";
import { ProductMockup } from "../../about/ProductMockup";
import { ProductNav } from "../../about/ProductNav";

/**
 * A product feature page (#psubp): the detail behind one band of the product home page (/platform/about).
 * Same rules as that page: static words only, no table read, no shelter or account listed, every link a plain link,
 * so nothing here asks a card. Each page carries its own canonical, its own language links and its own JSON-LD, and
 * overrides the /platform layout's blanket noindex with the same switch the home page follows (PLATFORM_SEARCH, #cjseo),
 * so the page, robots.txt and the sitemap always agree. The addresses come from src/lib/platform-features.ts.
 */
type Props = { params: Promise<{ slug: string }> };

type Feature = {
  searchTitle: string;
  metaDescription: string;
  kicker: string;
  heading: string;
  lead: string;
  sections: { name: string; text: string; mock: { title: string; sub: string; rows: string[][]; tags: string[] } }[];
  alsoTitle: string;
  also: string;
  noteTitle: string;
  note: string;
  /** Real screens of the app, from an invented shelter (#shwpr). Only a page that has them (residents) carries this. */
  screens?: Record<"list" | "record" | "phone", { alt: string; caption: string }> & { title: string; note: string };
};

async function feature(slug: string) {
  if (!(PRODUCT_FEATURE_SLUGS as readonly string[]).includes(slug)) return null;
  const { t, locale } = await getT();
  const base = (t.admin.productAdmin.about.features as Record<string, Feature>)[slug];
  if (!base) return null;
  // The console's rows (page "feature-<slug>", #pcmsx) laid over the dictionary, which stays the fallback so a missing row never blanks the page.
  const content = await loadProductPage(await createClient(), `feature-${slug}`);
  const f = overlayProductText(content, locale, base);
  // The page's photo (key "photo", #pcmsx): none until a console line holds one; then it shows under the lead.
  const photo = productPhotoId(content, "photo");
  const photoAlt = productText(content, "photo", locale);
  return { f, t, locale, photo, photoAlt };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const got = await feature(slug);
  if (!got) return { robots: { index: false, follow: false } };
  const { f, t, locale } = got;
  const open = isPlatformSearchOpen();
  const origin = await getSiteOrigin();
  const en = productFeaturePath(slug);
  const th = productFeaturePath(slug, true);
  const self = locale === "th" ? th : en;
  return {
    ...(origin ? { metadataBase: origin } : {}),
    title: { absolute: f.searchTitle },
    description: f.metaDescription,
    robots: { index: open, follow: open },
    alternates: { canonical: self, languages: { en, th, "x-default": en } },
    openGraph: { type: "website", url: self, siteName: t.admin.productAdmin.platformName, title: f.searchTitle, description: f.metaDescription, locale: locale === "th" ? "th_TH" : "en_US" },
    twitter: { card: "summary", title: f.searchTitle, description: f.metaDescription },
  };
}

const cta = "inline-block rounded bg-primary px-6 py-3 text-base font-medium !text-white hover:opacity-90";

export default async function FeaturePage({ params }: Props) {
  const h = await headers();
  if (platformHost() && !isPlatformHostname(requestHost((n) => h.get(n)) ?? "")) notFound();
  const { slug } = await params;
  const got = await feature(slug);
  if (!got) notFound();
  const { f, t, locale, photo, photoAlt } = got;
  const a = t.admin.productAdmin.about;
  const origin = await getSiteOrigin();
  const self = productFeaturePath(slug, locale === "th");
  const jsonLd = jsonLdScript({
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: f.searchTitle,
    description: f.metaDescription,
    inLanguage: locale === "th" ? "th" : "en",
    isPartOf: { "@type": "SoftwareApplication", name: t.admin.productAdmin.platformName, applicationCategory: "BusinessApplication", operatingSystem: "Web" },
    ...(origin ? { url: new URL(self, origin).toString() } : {}),
  });
  const home = locale === "th" ? `/th${PRODUCT_HOME}` : PRODUCT_HOME;
  return (
    <main data-public-site data-product-site className="flex flex-1 flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <ProductNav bands={a.bands} homeLabel={a.navHome} navLabel={a.navLabel} menuButton={a.menuButton} menuFeatures={a.menuFeatures} menuAbout={a.menuAbout} faqLabel={t.admin.productAdmin.faq.navLabel} current={slug} th={locale === "th"} />
      <section className="mx-auto w-full max-w-6xl px-6 pt-8">
        <a href={home} className="text-sm font-medium text-foreground underline hover:text-primary">
          ← {a.backHome}
        </a>
      </section>
      <section className="mx-auto w-full max-w-3xl px-6 py-10">
        <p className="text-sm font-medium uppercase tracking-wide text-primary">{f.kicker}</p>
        <h1 className="mt-2 text-4xl font-semibold text-foreground">{f.heading}</h1>
        <p className="mt-4 text-lg text-foreground">{f.lead}</p>
      </section>
      {photo && (
        <section className="mx-auto w-full max-w-3xl px-6 pb-10">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-surface">
            <Image src={productImageUrl(photo, 800)} alt={photoAlt} fill sizes="(min-width: 768px) 768px, 100vw" className="object-cover" />
          </div>
        </section>
      )}

      <div className="border-t border-border">
        {f.sections.map((s, i) => (
          <section key={s.name} className={`border-b border-border ${i % 2 === 1 ? "bg-surface" : ""}`}>
            <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-6 py-12 md:grid-cols-2 md:gap-12">
              <div className={i % 2 === 1 ? "md:order-2" : ""}>
                <h2 className="text-2xl font-semibold text-foreground">{s.name}</h2>
                <p className="mt-3 text-foreground">{s.text}</p>
              </div>
              <div className={i % 2 === 1 ? "md:order-1" : ""}>
                <ProductMockup mock={s.mock} />
              </div>
            </div>
          </section>
        ))}
        <p className="mx-auto max-w-6xl px-6 py-3 text-xs text-muted">{a.sampleNote}</p>
      </div>

      {f.screens && slug === "residents" && (
        <section className="mx-auto w-full max-w-6xl px-6 py-12">
          <h2 className="text-2xl font-semibold text-foreground">{f.screens.title}</h2>
          <div className="mt-6 grid items-start gap-8 md:grid-cols-[2fr_1fr]">
            <div className="grid gap-8">
              <figure>
                <Image src={listShot} alt={f.screens.list.alt} sizes="(min-width: 768px) 700px, 100vw" className="h-auto w-full rounded-xl border border-border shadow-sm" />
                <figcaption className="mt-2 text-sm text-muted">{f.screens.list.caption}</figcaption>
              </figure>
              <figure>
                <Image src={recordShot} alt={f.screens.record.alt} sizes="(min-width: 768px) 700px, 100vw" className="h-auto w-full rounded-xl border border-border shadow-sm" />
                <figcaption className="mt-2 text-sm text-muted">{f.screens.record.caption}</figcaption>
              </figure>
            </div>
            <figure>
              <Image src={phoneShot} alt={f.screens.phone.alt} sizes="(min-width: 768px) 340px, 100vw" className="mx-auto h-auto w-full max-w-xs rounded-xl border border-border shadow-sm" />
              <figcaption className="mt-2 text-sm text-muted">{f.screens.phone.caption}</figcaption>
            </figure>
          </div>
          <p className="mt-4 text-xs text-muted">{f.screens.note}</p>
        </section>
      )}

      <section className="mx-auto w-full max-w-3xl px-6 py-12">
        <h2 className="text-2xl font-semibold text-foreground">{f.noteTitle}</h2>
        <p className="mt-2 text-foreground">{f.note}</p>
        <h2 className="mt-8 text-xl font-semibold text-foreground">{f.alsoTitle}</h2>
        <p className="mt-2 text-foreground">{f.also}</p>
      </section>

      <section className="border-y border-border bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-3 px-6 py-12">
          <h2 className="text-2xl font-semibold text-foreground">{a.joinTitle}</h2>
          <p className="text-foreground">{a.joinText}</p>
          <a href="/platform/enquire" className={cta}>
            {a.enquire}
          </a>
          <a href={home} className="text-sm font-medium text-foreground underline hover:text-primary">
            {a.otherPages}
          </a>
        </div>
      </section>
    </main>
  );
}
