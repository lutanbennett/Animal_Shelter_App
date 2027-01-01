import { getT } from "@/lib/i18n/get-t";
import { chunked, loadLoginNames, loadTranslationQueueKeys, loadTranslationQueueRows } from "@/lib/translations/queries";
import { labelPath, loadLabelKeys, loadLabelRows, proseGroup, SHOWS, type LabelItem, type LabelRow, type Show } from "@/lib/translations/labels";
import { placeName } from "@/lib/enclosures/names";
import { labelIn, labelOr, type Labels } from "@/lib/i18n/labels";
import { countByGroup, labelShown, PER_SECTION, pickPerGroup, PRODUCT_GROUP, proseShown } from "@/lib/translations/shown";
import { TranslationQueue } from "./TranslationQueue";
import { ProductSiteTranslations, type ProductSiteRow } from "./ProductSiteTranslations";
import { ROW_COLUMNS, type TranslationRow, type TranslationStatus } from "@/lib/translations/types";
import { can } from "@/lib/permissions/can";
import { recordLink } from "@/lib/translations/record-access";
import { requirePermission } from "@/lib/permissions/require";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/lib/i18n/locales";

/**
 * Management → Translations: one place for everything a reader of the
 * other language would otherwise see as typed. Two kinds, side by side:
 *  - prose (bios, stories, job descriptions): the `translations` queue the
 *    0056 triggers fill, approved in place with TranslationPanel;
 *  - labels (diet names, setup lists, places, website captions): every row
 *    of `label_translations()` (0166), written with set_label_th(), or
 *    proposed with propose_label_th() and left waiting until somebody
 *    approves it (0293/0294).
 * `?show=` is missing (default), proposed, stale or all. `?all=1`, the old
 * link for "show approved too", still opens All.
 */
export default async function TranslationsPage(props: PageProps<"/management/translations">) {
  const { supabase, user, perms } = await requirePermission("translations.view");
  const { t, locale } = await getT();
  const searchParams = await props.searchParams;
  const asked = typeof searchParams.show === "string" ? searchParams.show : null;
  const show: Show = SHOWS.includes(asked as Show) ? (asked as Show) : searchParams.all === "1" ? "all" : "missing";

  // Read in two passes (#pgown t9): every row's state, slim, for the counts and the filter; then in full only the rows each section shows.
  // The first pass's three reads start together, so the page does not wait for the sum of them (#slwpg).
  const [queueKeys, labelKeys, productKeys] = await Promise.all([
    loadTranslationQueueKeys(supabase),
    loadLabelKeys(supabase),
    loadProductSiteKeys(supabase),
  ]);
  // The product site's words belong to no shelter and have their own section (their approve press is a different activity). translation_queue
  // is the shelters' record-by-record view; a platform row is read from `translations` and named from the public view.
  const allProse = queueKeys.rows.filter((r) => r.table_name !== "platform_content");
  const counts = countByGroup(allProse, labelKeys.rows);
  // A section sends its first 40 rows; ?group=<section> opens that one whole. The rest are counted, not read.
  const openGroup = typeof searchParams.group === "string" ? searchParams.group : null;
  // Labels come before prose within a section, and share its 40.
  const shown = [
    ...labelKeys.rows.filter((l) => labelShown(l, show)).map((label) => ({ group: label.label_group, label, prose: null })),
    ...allProse.filter((r) => proseShown(r.status, show)).map((prose) => ({ group: proseGroup(prose.table_name), label: null, prose })),
  ];
  const { picked, hidden } = pickPerGroup(shown, (r) => r.group, openGroup);
  const showApprovedProduct = searchParams.product === "all";
  const productWaiting = productKeys.filter((r) => r.status !== "approved");
  const productListed = showApprovedProduct ? productKeys : productWaiting;
  const productPicked = openGroup === PRODUCT_GROUP ? productListed : productListed.slice(0, PER_SECTION);

  const [queue, [labelResult, contexts], productRows] = await Promise.all([
    loadTranslationQueueRows(supabase, picked.flatMap((r) => (r.prose ? [r.prose.id] : []))),
    loadLabelRows(supabase, picked.flatMap((r) => (r.label ? [r.label] : []))).then(
      async (result) => [result, await labelContexts(supabase, result.rows, locale)] as const,
    ),
    loadProductSiteRows(supabase, productPicked),
  ]);
  const shownLabels: LabelItem[] = labelResult.rows.map((row) => ({
    ...row,
    path: labelPath(perms, row.table_name, row.row_id),
    context: contexts.get(`${row.table_name}:${row.row_id}`) ?? null,
  }));
  const prose = queue.rows.map((r) => ({ ...r, record_link: recordLink(perms, r.table_name, r.record_path) }));
  const reviewerNames = await loadLoginNames(supabase, [...prose.map((r) => r.reviewed_by), ...productRows.map((r) => r.reviewed_by)]);
  const error = queueKeys.error ?? labelKeys.error ?? queue.error ?? labelResult.error;

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.translations.title}</h1>
        <p className="max-w-3xl text-sm text-muted">{t.translations.subtitle}</p>
      </div>

      {error && (
        <p className="text-sm text-danger">
          {t.translations.couldntLoad}: {error}
        </p>
      )}

      <TranslationQueue
        // A different view is a different list: the component holds its rows in state.
        key={`${show}:${openGroup ?? ""}`}
        prose={prose}
        labels={shownLabels}
        show={show}
        counts={counts}
        hidden={hidden}
        canManage={can(perms, "translations.manage")}
        canPropose={can(perms, "translations.propose")}
        viewerId={user.id}
        reviewerNames={reviewerNames}
      />

      <ProductSiteTranslations
        key={`${showApprovedProduct}:${openGroup === PRODUCT_GROUP}`}
        rows={productRows}
        waiting={productWaiting.length}
        total={productKeys.length}
        showApproved={showApprovedProduct}
        hidden={productListed.length - productPicked.length}
        show={show}
        canApprove={can(perms, "translations.product")}
      />
    </main>
  );
}

/**
 * What tells two same-looking labels apart: which food or medicine a stock
 * unit ("bag (20 kg)") belongs to, which zone an enclosure is in. Best
 * effort — read as the translator, so a list they cannot read simply
 * leaves the label without one.
 */
async function labelContexts(supabase: SupabaseClient, rows: LabelRow[], locale: Locale) {
  const out = new Map<string, string>();
  const ids = (table: string) => rows.filter((r) => r.table_name === table).map((r) => r.row_id);

  const unitIds = ids("item_unit_conversions");
  const readUnits = async () => {
    if (unitIds.length === 0) return;
    const { data } = await supabase
      .from("item_unit_conversions")
      .select("id, medication(name, labels), diet_types(name, labels)")
      .in("id", unitIds)
      .returns<
        {
          id: string;
          medication: { name: string; labels: Labels } | null;
          diet_types: { name: string; labels: Labels } | null;
        }[]
      >();
    for (const u of data ?? []) {
      const item = u.medication ?? u.diet_types;
      if (item) out.set(`item_unit_conversions:${u.id}`, labelOr(item.labels, "name", locale, item.name));
    }
  };

  const enclosureIds = ids("enclosures");
  const readEnclosures = async () => {
    if (enclosureIds.length === 0) return;
    const { data } = await supabase
      .from("enclosures")
      .select("id, zones(name, labels)")
      .in("id", enclosureIds)
      .returns<{ id: string; zones: { name: string; labels: Labels } | null }[]>();
    for (const e of data ?? []) {
      if (e.zones) out.set(`enclosures:${e.id}`, placeName(locale, e.zones.name, labelIn(e.zones.labels, "name", locale)));
    }
  };
  await Promise.all([readUnits(), readEnclosures()]);
  return out;
}

type ProductSiteKey = { id: string; status: TranslationStatus; page: string; key: string };

/** Every product-site line's id, state, page and key. Stale first, then drafts, then pending, then approved. */
async function loadProductSiteKeys(supabase: SupabaseClient): Promise<ProductSiteKey[]> {
  const { data: rows } = await supabase
    .from("translations")
    .select("id, row_id, status")
    .eq("table_name", "platform_content")
    .returns<{ id: string; row_id: string; status: TranslationStatus }[]>();
  if (!rows?.length) return [];
  const { data: names } = await supabase.from("public_platform_content").select("id, page, key").returns<{ id: string; page: string; key: string }[]>();
  const nameOf = new Map((names ?? []).map((n) => [n.id, n]));
  const order: Record<TranslationStatus, number> = { stale: 0, draft: 1, pending: 2, approved: 3 };
  return rows
    .flatMap((r) => {
      const n = nameOf.get(r.row_id);
      return n ? [{ id: r.id, status: r.status, page: n.page, key: n.key }] : [];
    })
    .sort((a, b) => order[a.status] - order[b.status] || a.page.localeCompare(b.page) || a.key.localeCompare(b.key));
}

/** The full rows for the lines being shown, in the same order. */
async function loadProductSiteRows(supabase: SupabaseClient, keys: ProductSiteKey[]): Promise<ProductSiteRow[]> {
  const results = await Promise.all(
    chunked(keys.map((k) => k.id)).map((ids) => supabase.from("translations").select(ROW_COLUMNS).in("id", ids).returns<TranslationRow[]>()),
  );
  const byId = new Map(results.flatMap((r) => r.data ?? []).map((r) => [r.id, r]));
  return keys.flatMap((k) => {
    const row = byId.get(k.id);
    return row ? [{ ...row, page: k.page, key: k.key }] : [];
  });
}
