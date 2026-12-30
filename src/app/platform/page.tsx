import { AlertRecipients } from "@/app/admin/status/AlertRecipients";
import { Pencil, RefreshCw } from "lucide-react";
import { platformAlertPeople } from "@/lib/status/alerts";
import { saveProductAlertMail } from "./actions";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { stepUpHref, hasTwoStep } from "@/lib/auth/two-step";
import { isProductAdmin } from "@/lib/auth/product-admin";
import { getT } from "@/lib/i18n/get-t";
import { deploymentSiteState } from "@/lib/public-site";
import { isPlatformHostname, platformHost, requestHost } from "@/lib/site-hosts";
import { createClient } from "@/lib/supabase/server";
import { checkDatabase } from "@/lib/status/health";
import { runCheck } from "@/lib/status/run";
import { Suspense } from "react";
import { Health } from "../admin/status/health-tiles";
import { Alerts } from "../admin/status/alert-tile";
import { ShelterHealthCards } from "./ShelterHealthCards";
import type { RegionRow, CountryRow } from "./RegionForm";
import type { LanguagesRow } from "./LanguagesForm";
import { ProductAdminPanel, type EnquiryRow, type PersonRow, type ShelterRow, type StorageRow } from "./ProductAdminPanel";

/**
 * The operator console (#shmgt, moved here by #pltfd): the platform's own front door, outside every shelter's
 * site. Who may see it is a list of people, not a role or a card (is_product_admin(); Lutan, 2026-11-18). A login
 * not on the list gets the same not-found as any address that does not exist, so nothing says the page is here.
 * Hiding is the courtesy: the database refuses everything this page reads or writes to anyone not on the list.
 *
 * Where PLATFORM_HOST is set, only that host serves this page; a shelter's own address answers not-found, so the
 * console is not reachable from inside any shelter's site. Unset (next dev, test) it answers wherever it is asked.
 */
export default async function PlatformPage() {
  const h = await headers();
  if (platformHost() && !isPlatformHostname(requestHost((n) => h.get(n)) ?? "")) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { t, locale } = await getT();
  if (!(await isProductAdmin())) {
    // #cjred: a signed-in login that is not on the list is told where to go, and nothing about what is here.
    return (
      <main className="flex flex-1 flex-col gap-3 p-6">
        <p className="max-w-prose text-sm text-foreground">{t.admin.productAdmin.wrongDoor}</p>
        <a href="/platform/shelters" className="w-fit text-sm font-medium text-primary underline">
          {t.admin.productAdmin.wrongDoorLink}
        </a>
      </main>
    );
  }

  const [shelters, people, twoStep, database, enquiries, mine, storage, regions, countries, paid, languages] = await Promise.all([
    supabase.rpc("product_admin_shelters"),
    supabase.rpc("product_admin_people"),
    hasTwoStep(),
    // The one system-wide dot the console shows behind a shelter card, labelled there as the system's, not the shelter's.
    runCheck(checkDatabase, 5_000),
    // The enquiry queue (#shsup): read through the table's own policy, newest first (0427 indexes created_at desc).
    supabase.from("shelter_enquiries").select("id, created_at, shelter_name, contact_name, email, phone, location, message, status, status_note, status_at, wants_trial").order("created_at", { ascending: false }).limit(200),
    // #cjnav: which of these shelters THIS login holds a role at, so each card can say so. my_shelters() takes
    // no argument and answers about auth.uid() only, so it tells the caller about the caller: nothing to leak,
    // and no card to ask. Already granted to authenticated and already used by the front door.
    supabase.rpc("my_shelters"),
    supabase.rpc("product_admin_storage"),
    supabase.rpc("product_admin_shelter_regions"),
    supabase.rpc("product_admin_countries"),
    // #pdunt: the paid-until date per shelter (0641). Empty for anyone but a product administrator; it decides nothing.
    supabase.rpc("product_admin_shelter_paid_until"),
    supabase.rpc("product_admin_shelter_languages"),
  ]);
  // A failed read must not draw an empty console (CR-30).
  for (const r of [enquiries, shelters, mine, storage, regions, countries, people, paid, languages]) if (r.error) throw new Error(r.error.message);

  const paidUntil = new Map(((paid.data ?? []) as { shelter_id: string; paid_until: string }[]).map((r) => [r.shelter_id, r.paid_until]));

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.admin.productAdmin.title}</h1>
        <p className="max-w-prose text-sm text-muted">{t.admin.productAdmin.subtitle}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href="/platform/content" className="inline-flex min-h-11 items-center gap-2 rounded border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-hover">
            <Pencil aria-hidden="true" className="h-4 w-4 shrink-0" />
            {t.admin.productAdmin.content.link}
          </a>
          <a href="/platform/uat-refresh" className="inline-flex min-h-11 items-center gap-2 rounded border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-hover">
            <RefreshCw aria-hidden="true" className="h-4 w-4 shrink-0" />
            {t.admin.productAdmin.uatRefresh.link}
          </a>
        </div>
      </div>
      <ProductAdminPanel
        enquiries={(enquiries.data ?? []) as EnquiryRow[]}
        shelters={((shelters.data ?? []) as ShelterRow[]).map((s) => ({ ...s, paid_until: paidUntil.get(s.id) ?? null }))}
        regions={(regions.data ?? []) as RegionRow[]}
        countries={(countries.data ?? []) as CountryRow[]}
        languages={(languages.data ?? []) as LanguagesRow[]}
        storage={(storage.data ?? []) as StorageRow[]}
        people={((people.data ?? []) as { kind: string; shelter_id: string | null; user_id: string; email: string | null }[]).map(
          (p): PersonRow => ({ kind: p.kind, shelterId: p.shelter_id, userId: p.user_id, email: p.email }),
        )}
        myShelters={((mine.data ?? []) as { shelter_id: string; host: string | null; archived: boolean }[]).map((r) => ({
          id: r.shelter_id,
          // Exactly handoff/route.ts's own preconditions: it answers no_address without a primary host and
          // closed when archived. Read here so the console never offers a way in that bounces straight back.
          canOpen: !!r.host && !r.archived,
        }))}
        selfId={user.id}
        // The writes need aal2 (0411's restrictive policies), so every control that acts is drawn only then.
        canWrite={twoStep}
        stepUpPath={stepUpHref("/platform")}
        systemDatabase={database.state}
        consoleHost={platformHost()}
        siteFloor={deploymentSiteState()}
      />
      <Suspense fallback={<p className="text-sm text-muted">{t.review.graph.loading}</p>}>
        <ShelterHealthCards t={t} locale={locale} shelters={(shelters.data ?? []) as { id: string; name: string; archived_at: string | null; is_trial?: boolean | null }[]} />
      </Suspense>
      {/* #stspl: the plumbing every shelter shares. A shelter's own System status shows only what it can act on; these
          tiles are here because only the people who run the platform can fix them. The page's gate above is unchanged. */}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">{t.admin.status.healthHeading}</h2>
        <Suspense fallback={<p className="text-sm text-muted">{t.admin.status.checking}</p>}>
          <Health t={t} locale={locale} audience="platform" />
        </Suspense>
      </section>
      {/* #sccs7: the one place every open alert belongs, from the system and from every shelter. A shelter's own System
          status names only its own; this page is behind the product-administrator gate above, unchanged. */}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">{t.admin.status.alerts.heading}</h2>
        <Suspense fallback={<p className="text-sm text-muted">{t.admin.status.checking}</p>}>
          <Alerts t={t} locale={locale} audience={{ kind: "platform" }} />
        </Suspense>
        <Suspense fallback={<p className="text-sm text-muted">{t.admin.status.checking}</p>}>
          <ProductRecipients canChange={twoStep} />
        </Suspense>
      </section>
    </main>
  );
}

/** #almut: which product administrators the system alerts are mailed to. The page's gate has already passed. */
async function ProductRecipients({ canChange }: { canChange: boolean }) {
  return <AlertRecipients people={await platformAlertPeople()} save={saveProductAlertMail} canChange={canChange} />;
}
