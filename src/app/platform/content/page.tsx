import { noteShownFiles } from "@/lib/photos/check-once";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { stepUpHref, hasTwoStep } from "@/lib/auth/two-step";
import { isProductAdmin } from "@/lib/auth/product-admin";
import { getT } from "@/lib/i18n/get-t";
import { isPlatformHostname, platformHost, requestHost } from "@/lib/site-hosts";
import { createClient } from "@/lib/supabase/server";
import { approvedAll, approvedThai, type ProductPageContent } from "@/lib/site/product-content";
import type { PublicTranslations } from "@/lib/translations/types";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { buildMirror } from "@/lib/site/product-mirror";
import { ProductContentEditor, type ContentRow } from "./ProductContentEditor";
import { ProductContentMirror } from "./ProductContentMirror";

/**
 * The product site's words and photos (#pcmsx): every line of every cooperjaidee.org page, English and Thai side by side.
 * Gated exactly as /platform is (the page's own comment there says why): a list of people, not a role and not a card
 * (is_product_admin(), Lutan 2026-11-18), and a login not on the list gets the same not-found as an address that does
 * not exist. The rows are read through the public view, which is what the public pages read, so what is shown here is
 * what a visitor sees. The writes need aal2 (0441), so every control that acts is drawn only then.
 */
export default async function ProductContentPage() {
  const h = await headers();
  if (platformHost() && !isPlatformHostname(requestHost((n) => h.get(n)) ?? "")) notFound();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await isProductAdmin())) notFound();
  const { t } = await getT();
  const c = t.admin.productAdmin.content;

  const [{ data: raw }, { data: statuses }, twoStep] = await Promise.all([
    supabase.from("public_platform_content").select("id, page, key, en, translations, drive_file_id").order("page").order("key").limit(5000).returns<
      { id: string; page: string; key: string; en: string; translations: PublicTranslations; drive_file_id: string | null }[]
    >(),
    // The queue state of each line's Thai (pending, draft, stale, approved): the console is outside the card system, so it reads it through a function.
    supabase.rpc("product_admin_platform_translation_status"),
    hasTwoStep(),
  ]);
  await noteShownFiles(supabase, (raw ?? []).map((r) => r.drive_file_id));
  const statusOf = new Map(((statuses ?? []) as { row_id: string; status: string }[]).map((s) => [s.row_id, s.status]));
  // th is the APPROVED Thai (the view carries approved rows only), not a column the console writes.
  const data = (raw ?? []).map((r) => ({ page: r.page, key: r.key, en: r.en, th: approvedThai(r.translations), tr: approvedAll(r.translations), thStatus: statusOf.get(r.id) ?? null, drive_file_id: r.drive_file_id }));
  // The mirror (#pcedt): every page the product draws, with the words a visitor would read. A stored line the mirror has no slot for
  // is NOT dropped: it goes to "Other lines" below, where it can still be read, edited or removed.
  const byPage = new Map<string, ProductPageContent>();
  for (const r of data) {
    const m = byPage.get(r.page) ?? new Map();
    m.set(r.key, { en: r.en, th: r.th, tr: r.tr, thStatus: r.thStatus, driveFileId: r.drive_file_id });
    byPage.set(r.page, m);
  }
  const en = (await getDictionary("en")).admin.productAdmin;
  const th = (await getDictionary("th")).admin.productAdmin;
  const mirror = buildMirror({ about: en.about as never, cooper: en.cooper as never, spending: en.spending as never }, { about: th.about as never, cooper: th.cooper as never, spending: th.spending as never }, byPage);
  const placed = new Set(mirror.flatMap((p) => p.slots.map((s) => p.id + "\u0000" + s.key)));
  const rows: ContentRow[] = data
    .filter((r) => r.page !== "faq" && !placed.has(r.page + "\u0000" + r.key))
    .map((r) => ({ page: r.page, key: r.key, en: r.en, th: r.th, tr: r.tr, thStatus: r.thStatus, driveFileId: r.drive_file_id, inert: true }));

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <a href="/platform" className="text-sm font-medium text-primary underline">
          ← {c.back}
        </a>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">{c.title}</h1>
      </div>
      <a href="/platform/content/faq" className="text-sm font-medium text-primary underline">
        {c.faqEditLink}
      </a>
      <a href="/platform/content/spending" className="text-sm font-medium text-primary underline">
        {c.spendingEditLink}
      </a>
      <ProductContentMirror pages={mirror} canWrite={twoStep} stepUpPath={stepUpHref("/platform/content")} />
      <details className="rounded-lg border border-border bg-surface" data-section="other-lines">
        <summary className="cursor-pointer px-4 py-3 text-base font-semibold text-foreground">
          {c.otherTitle} <span className="text-sm font-normal text-muted">({rows.length})</span>
        </summary>
        <div className="flex flex-col gap-3 border-t border-border p-4">
          <p className="max-w-prose text-sm text-muted">{c.otherHint}</p>
          {rows.length === 0 && <p className="text-sm text-muted">{c.otherNone}</p>}
          <ProductContentEditor rows={rows} canWrite={twoStep} stepUpPath={stepUpHref("/platform/content")} />
        </div>
      </details>
    </main>
  );
}
