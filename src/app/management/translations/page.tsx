import { getT } from "@/lib/i18n/get-t";
import { loadLoginNames, loadTranslationQueue } from "@/lib/translations/queries";
import { labelPath, loadLabelTranslations, proseGroup, SHOWS, type LabelItem, type LabelRow, type Show } from "@/lib/translations/labels";
import { placeName } from "@/lib/enclosures/names";
import { labelIn, labelOr, type Labels } from "@/lib/i18n/labels";
import { countByGroup, labelShown, proseShown } from "@/lib/translations/shown";
import { TranslationQueue } from "./TranslationQueue";
import { ProductSiteTranslations, type ProductSiteRow } from "./ProductSiteTranslations";
import { ROW_COLUMNS, type TranslationRow, type TranslationStatus } from "@/lib/translations/types";
import { can } from "@/lib/permissions/can";
import { recordLink } from "@/lib/translations/record-access";
import { requirePermission } from "@/lib/permissions/require";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/lib/i18n/locales";

/** Rows sent per section before "show all of this section"; the page was 2.5 MB with every missing row drawn. */
const PER_SECTION = 40;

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

  // Three independent reads, started together: one after another the page waited for the sum of them (#slwpg).
  const [queue, [labelResult, contexts], productRows] = await Promise.all([
    loadTranslationQueue(supabase, { includeApproved: true }),
    loadLabelTranslations(supabase).then(async (result) => [result, await labelContexts(supabase, result.rows, locale)] as const),
    loadProductSiteRows(supabase),
  ]);
  const labels: LabelItem[] = labelResult.rows.map((row) => ({
    ...row,
    path: labelPath(perms, row.table_name, row.row_id),
    context: contexts.get(`${row.table_name}:${row.row_id}`) ?? null,
  }));
  // The product site's words belong to no shelter and have their own section (their approve press is a different activity). translation_queue
  // is the shelters' record-by-record view; a platform row is read from `translations` and named from the public view.
  const allProse = queue.rows.filter((r) => r.table_name !== "platform_content");
  // Only the rows the filter shows are sent to the browser; the section counts are worked out here over every row.
  const counts = countByGroup(allProse, labels);
  // A section sends its first 40 rows; ?group=<section> opens that one whole. The rest are counted, not drawn.
  const openGroup = typeof searchParams.group === "string" ? searchParams.group : null;
  const taken = new Map<string, number>();
  const hidden: Record<string, number> = {};
  const within = (group: string) => {
    if (group === openGroup) return true;
    const n = (taken.get(group) ?? 0) + 1;
    taken.set(group, n);
    if (n <= PER_SECTION) return true;
    hidden[group] = (hidden[group] ?? 0) + 1;
    return false;
  };
  const shownLabels = labels.filter((l) => labelShown(l, show) && within(l.label_group));
  const prose = allProse
    .filter((r) => proseShown(r.status, show) && within(proseGroup(r.table_name)))
    .map((r) => ({ ...r, record_link: recordLink(perms, r.table_name, r.record_path) }));
  const reviewerNames = await loadLoginNames(supabase, [...prose.map((r) => r.reviewed_by), ...productRows.map((r) => r.reviewed_by)]);
  const error = queue.error ?? labelResult.error;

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
        key={show}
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

      <ProductSiteTranslations rows={productRows} canApprove={can(perms, "translations.product")} />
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

/** Every product-site line's queue row, with the page and key that name it. Stale first, then drafts, then pending, then approved. */
async function loadProductSiteRows(supabase: SupabaseClient): Promise<ProductSiteRow[]> {
  const { data: rows } = await supabase.from("translations").select(ROW_COLUMNS).eq("table_name", "platform_content").returns<TranslationRow[]>();
  if (!rows?.length) return [];
  const { data: names } = await supabase.from("public_platform_content").select("id, page, key").in("id", rows.map((r) => r.row_id)).returns<{ id: string; page: string; key: string }[]>();
  const nameOf = new Map((names ?? []).map((n) => [n.id, n]));
  const order: Record<TranslationStatus, number> = { stale: 0, draft: 1, pending: 2, approved: 3 };
  return rows
    .flatMap((r) => {
      const n = nameOf.get(r.row_id);
      return n ? [{ ...r, page: n.page, key: n.key }] : [];
    })
    .sort((a, b) => order[a.status] - order[b.status] || a.page.localeCompare(b.page) || a.key.localeCompare(b.key));
}
