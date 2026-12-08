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
import { costSpent, costToday, formatCostDate, formatMoney, toCosts, totalSpent, type Cost, type CostRate, type CostRow } from "@/lib/site/spending";

/**
 * Where the contributions go (#cstrn): the PROJECT's own expenses (equipment, subscriptions). The words are the dictionary's with the
 * console's lines (page "spending") laid over them; the costs are the ledger (public_platform_costs, 0503) and the totals are worked out
 * here on each read, never stored (docs/decisions/2026-12-08-spending-tally.md). This is not a shelter's spending. Public, no card.
 */
async function load() {
  const { t, locale } = await getT();
  const supabase = await createClient();
  const [home, rows] = await Promise.all([loadProductPage(supabase, "home"), loadProductPage(supabase, PRODUCT_SPENDING_PAGE)]);
  const s = overlayProductText(rows, locale, t.admin.productAdmin.spending);
  return { t, locale, home, s };
}

async function loadCosts() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("public_platform_costs").select("*").returns<CostRow[]>();
  // A failed read must not look like "nothing has been spent".
  if (error) throw new Error(error.message);
  return toCosts(data ?? []);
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
  const costs = await loadCosts();
  const today = costToday();
  const money = (amount: number, currency: string, approximate: boolean) => {
    const sum = formatMoney(amount, currency, locale, approximate);
    return approximate && amount >= 1000 ? `${s.about} ${sum}` : sum;
  };
  const rateLine = (c: Cost, r: CostRate) => {
    // An amount nobody knows is left blank. Zero would read as free.
    if (r.amount === null) return "";
    const every = c.kind === "one_off" ? s.oneOff : c.periodMonths === 1 ? s.monthly : s.everyMonths.replace("{n}", String(c.periodMonths));
    const parts = [`${formatMoney(r.amount, c.currency, locale)} ${every}`];
    // A changed rate is shown as its history, each with its dates.
    if (c.rates.length > 1 && r.startsOn) parts.push(s.from.replace("{date}", formatCostDate(r.startsOn, locale, r.approximate)));
    if (r.endsOn) parts.push(s.until.replace("{date}", formatCostDate(r.endsOn, locale, false)));
    return parts.join(", ");
  };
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
        {costs.length === 0 ? (
          <p data-section="empty" className="mt-3 text-foreground">{s.empty}</p>
        ) : (
          <>
            <div data-section="total-out" className="mt-3 rounded-lg border border-border bg-surface p-4">
              <p className="text-sm text-muted">{s.totalLabel}</p>
              {totalSpent(costs, today).map((x) => (
                <p key={x.currency} className="mt-1 text-3xl font-semibold text-foreground">{money(x.amount, x.currency, x.approximate)}</p>
              ))}
              <p className="mt-3 text-sm text-muted">{s.approxNote}</p>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table data-section="spending-list" className="w-full border-collapse text-left text-foreground">
                <thead>
                  <tr className="border-b border-border text-sm text-muted">
                    <th scope="col" className="py-2 pr-4 font-medium">{s.colWhat}</th>
                    <th scope="col" className="py-2 pr-4 font-medium">{s.colDate}</th>
                    <th scope="col" className="py-2 pr-4 font-medium">{s.colCost}</th>
                    <th scope="col" className="py-2 font-medium">{s.colSpent}</th>
                  </tr>
                </thead>
                <tbody>
                  {costs.map((c) => {
                    const spent = costSpent(c, today);
                    const first = c.rates[0];
                    return (
                      <tr key={c.id} className="border-b border-border align-top">
                        <td className="py-2 pr-4">{c.name}</td>
                        <td className="py-2 pr-4">{first?.startsOn ? formatCostDate(first.startsOn, locale, first.approximate) : ""}</td>
                        <td className="py-2 pr-4">
                          {c.rates.map((r, n) => (
                            <span key={n} className="block">{rateLine(c, r)}</span>
                          ))}
                        </td>
                        <td className="py-2 whitespace-nowrap">{spent ? money(spent.amount, c.currency, spent.approximate) : ""}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
