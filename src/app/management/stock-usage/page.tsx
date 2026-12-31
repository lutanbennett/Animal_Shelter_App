import { StockBuyingLink } from "@/app/stock-buying/HubLink";
import Link from "@/components/Link";
import { allRowsResult } from "@/lib/bills/export";
import { Truck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { localLabel } from "@/lib/translations/labels";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { dietUnitLabel, doseUnitLabel } from "@/lib/i18n/enum-labels";
import { formatDate, formatDateTime, todayIso } from "@/lib/format";
import { toCsv } from "@/lib/csv";
import { formatQuantity } from "@/lib/diets/options";
import { CsvDownloadButton } from "@/components/CsvDownloadButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import {
  correctionsBetween,
  departedDuring,
  difference,
  editedSince,
  latestPairs,
  planWindow,
  receivedBetween,
  shelterDate,
  readUsage,
  standsOut,
  stocktakePairs,
  stocktakeSessions,
  type Assignment,
  type CountPair,
  type Between,
  type CorrectionRow,
  type CountRow,
  type IntervalRow,
  type UsageReading,
} from "@/lib/management/stock-usage";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * Management → Stock between counts. Each item's count history (0093) and
 * the deliveries between (stock_count_intervals, 0096) against the plan
 * (medication_forecast 0044, diet_forecast 0051) for the same dates. What
 * "used" assumes — every delivery recorded — is in
 * src/lib/management/stock-usage.ts.
 *
 * Default: each item's latest count against its last count on an earlier
 * day. `?from=<stocktake>&to=<stocktake>` compares two saved sheets
 * instead; a plain GET form, so the choice survives a reload and can be
 * sent as a link.
 */

type Kind = "medication" | "diet";

type HistoryRow = {
  id: string;
  stocktake_id: string;
  item_kind: "medication" | "diet_type";
  medication_id: string | null;
  diet_type_id: string | null;
  counted_quantity: number | string;
  unit: string;
  counted_at: string;
};

/**
 * A correction row (0112). Narrower than HistoryRow on purpose: a
 * correction belongs to no stocktake, so it has no stocktake_id to read,
 * and nothing here needs its id because it is never paired.
 */
type CorrectionQueryRow = {
  item_kind: "medication" | "diet_type";
  medication_id: string | null;
  diet_type_id: string | null;
  counted_quantity: number | string;
  unit: string;
  counted_at: string;
};

type ItemRow = { id: string; name: string; labels?: Labels; unit: string; stock_counted_at: string | null };

/** Forecast statuses each RPC leaves out (0044 / 0051). */
const EXCLUDED: Record<Kind, string[]> = {
  medication: ["Deceased", "Adopted"],
  diet: ["Deceased", "Adopted", "Fostered"],
};

type Line = {
  item: ItemRow;
  pair: CountPair;
  between: Between | null;
  days: number | null;
  planned: number | null;
  reading: UsageReading;
  departed: number;
  edited: boolean;
  /** Corrections inside this pair (0112). Explains, never changes, a figure. */
  corrected: CorrectionRow[];
};

export default async function StockUsagePage(props: PageProps<"/management/stock-usage">) {
  const { perms } = await requirePermission("stock.usage");
  const { t, locale } = await getT();
  const u = t.management.stockUsage;
  const searchParams = await props.searchParams;
  const param = (name: string) => {
    const v = searchParams[name];
    return typeof v === "string" ? v : "";
  };

  const supabase = await createClient();
  const [
    historyResult,
    medicationResult,
    dietResult,
    stateResult,
    intervalsResult,
    firstReceiptResult,
    correctionsResult,
  ] = await Promise.all([
    // Paged: past 1,000 rows an unpaged read cuts the NEWEST counts (oldest-first), and the usage goes stale (CR-28).
    allRowsResult<HistoryRow>((from, to) =>
      supabase
        .from("stock_counts")
        .select("id, stocktake_id, item_kind, medication_id, diet_type_id, counted_quantity, unit, counted_at")
        // Typed corrections (0112) are history, not counts: they are not paired.
        .neq("source", "correction")
        .order("counted_at")
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("medication")
      .select("id, name, labels, unit:dose_unit, stock_counted_at")
      .order("name")
      .returns<ItemRow[]>(),
    supabase
      .from("diet_types")
      .select("id, name, labels, unit, stock_counted_at")
      .order("name")
      .returns<ItemRow[]>(),
    // Residents whose status today keeps them out of a forecast, for the
    // "plan reads low" caveat. Few rows: only those who have left.
    supabase
      .from("resident_current_state")
      .select("resident_id, current_status, current_placement_id")
      .in("current_status", EXCLUDED.diet)
      .returns<{ resident_id: string; current_status: string; current_placement_id: string | null }[]>(),
    // The sum itself, done once in the database (0096). One row per count
    // after an item's first, so shelter-sized.
    supabase
      .from("stock_count_intervals")
      .select("from_count_id, to_count_id, received, receipts, used")
      .returns<IntervalRow[]>(),
    // When deliveries started being recorded: before it, "used" assumes
    // nothing arrived, and the page says so.
    supabase
      .from("stock_receipts")
      .select("received_at")
      // A described line (0308) is not stock, so it does not say when stock deliveries began.
      .neq("item_kind", "described")
      .order("received_at")
      .limit(1)
      .returns<{ received_at: string }[]>(),
    // The corrections the history query above deliberately excludes (0112).
    // They are not paired into intervals and change no figure here — they
    // are read only so a row can explain a gap they would otherwise leave
    // unexplained (correctionsBetween in src/lib/management/stock-usage.ts).
    supabase
      .from("stock_counts")
      .select("item_kind, medication_id, diet_type_id, counted_quantity, unit, counted_at")
      .eq("source", "correction")
      .order("counted_at")
      .returns<CorrectionQueryRow[]>(),
  ]);
  const intervals = intervalsResult.error ? null : (intervalsResult.data ?? []);
  const firstReceipt = firstReceiptResult.data?.[0]?.received_at ?? null;

  const history = historyResult.data ?? [];
  const rowsOf = (kind: Kind): CountRow[] =>
    history
      .filter((r) => r.item_kind === (kind === "medication" ? "medication" : "diet_type"))
      .map((r) => ({
        id: r.id,
        stocktake_id: r.stocktake_id,
        item_id: (kind === "medication" ? r.medication_id : r.diet_type_id) ?? "",
        counted_quantity: Number(r.counted_quantity),
        unit: r.unit,
        counted_at: r.counted_at,
      }));
  const rows: Record<Kind, CountRow[]> = { medication: rowsOf("medication"), diet: rowsOf("diet") };
  // A failed corrections query costs the note, not the page: every figure is
  // computed without it, so an empty list is a safe answer rather than an
  // error state of its own.
  const correctionRows = correctionsResult.data ?? [];
  const correctionsOf = (kind: Kind): CorrectionRow[] =>
    correctionRows
      .filter((r) => r.item_kind === (kind === "medication" ? "medication" : "diet_type"))
      .map((r) => ({
        item_id: (kind === "medication" ? r.medication_id : r.diet_type_id) ?? "",
        counted_quantity: Number(r.counted_quantity),
        unit: r.unit,
        counted_at: r.counted_at,
      }));
  const corrections: Record<Kind, CorrectionRow[]> = {
    medication: correctionsOf("medication"),
    diet: correctionsOf("diet"),
  };
  // Names in the reader's language from here on (0166).
  const local = (rows: ItemRow[] | null) => (rows ?? []).map((r) => ({ ...r, name: labelOr(r.labels, "name", locale, r.name) }));
  const items: Record<Kind, ItemRow[]> = {
    medication: local(medicationResult.data),
    diet: local(dietResult.data),
  };

  // Every saved sheet, whichever kinds it counted.
  const sessions = stocktakeSessions([...rows.medication, ...rows.diet]);
  const fromId = param("from");
  const toId = param("to");
  const fromSession = sessions.find((s) => s.id === fromId);
  const toSession = sessions.find((s) => s.id === toId);
  const picked = fromSession && toSession && fromId !== toId;
  const pickedSame = fromId !== "" && fromId === toId;

  const pairs: Record<Kind, Map<string, CountPair>> = {
    medication: picked ? stocktakePairs(rows.medication, fromId, toId) : latestPairs(rows.medication),
    diet: picked ? stocktakePairs(rows.diet, fromId, toId) : latestPairs(rows.diet),
  };

  // One forecast call per distinct date window, and only for the kind whose rows
  // use that window: a window that came from food counts alone needs no medicine
  // plan, and the other way round (#pgown t2). Latest-pairs mode has one window
  // per pair of sheets, so this stays a handful.
  const windowKey = (w: { from: string; to: string }) => `${w.from}|${w.to}`;
  const windowsOf = (kind: Kind) => {
    const windows = new Map<string, { from: string; to: string }>();
    for (const pair of pairs[kind].values()) {
      const w = planWindow(pair);
      if (w) windows.set(windowKey(w), w);
    }
    return [...windows.values()];
  };
  const windowLists = { medication: windowsOf("medication"), diet: windowsOf("diet") };

  const [medPlans, dietPlans, prescriptionsResult, dietsResult, recipeLinesResult, placementsResult] = await Promise.all([
    Promise.all(
      windowLists.medication.map((w) =>
        supabase.rpc("medication_forecast", { p_from: w.from, p_to: w.to }),
      ),
    ),
    Promise.all(
      windowLists.diet.map((w) => supabase.rpc("diet_forecast", { p_from: w.from, p_to: w.to })),
    ),
    allRowsResult<Assignment>((from, to) =>
      supabase
        .from("prescriptions")
        .select("item_id:medication_id, resident_id, start_date, end_date")
        .is("archived_at", null)
        .order("id")
        .range(from, to),
    ),
    allRowsResult<{ diet_id: string; resident_id: string; start_date: string; end_date: string | null }>((from, to) =>
      supabase
        .from("resident_diets")
        .select("diet_id, resident_id, start_date, end_date")
        .order("id")
        .range(from, to),
    ),
    // A diet is a recipe (0239): a resident on it is "on" every ingredient in it.
    supabase.from("diet_ingredients").select("diet_id, diet_type_id").returns<{ diet_id: string; diet_type_id: string }[]>(),
    // When each departed resident's current placement began — the day they
    // were adopted, fostered or died. current_placement is the open row.
    supabase
      .from("placement_history")
      .select("id, start_date")
      .in(
        "id",
        (stateResult.data ?? []).flatMap((s) => (s.current_placement_id ? [s.current_placement_id] : [])),
      )
      .returns<{ id: string; start_date: string }[]>(),
  ]);

  const planned = (kind: Kind) => {
    const results = kind === "medication" ? medPlans : dietPlans;
    const byWindow = new Map<string, Map<string, number>>();
    windowLists[kind].forEach((w, i) => {
      const data = (results[i]?.data ?? []) as {
        medication_id?: string;
        diet_type_id?: string;
        quantity: number | string | null;
      }[];
      byWindow.set(
        windowKey(w),
        new Map(data.map((r) => [(r.medication_id ?? r.diet_type_id) as string, Number(r.quantity ?? 0)])),
      );
    });
    return byWindow;
  };
  const plans: Record<Kind, Map<string, Map<string, number>>> = {
    medication: planned("medication"),
    diet: planned("diet"),
  };
  const planError = [...medPlans, ...dietPlans].find((r) => r.error)?.error;

  // placement_history.start_date is a timestamptz; departedDuring compares shelter days.
  const leftOn = new Map((placementsResult.data ?? []).map((p) => [p.id, shelterDate(p.start_date)]));
  const excludedFor = (kind: Kind) =>
    new Map(
      (stateResult.data ?? []).flatMap((s) => {
        const date = s.current_placement_id ? leftOn.get(s.current_placement_id) : undefined;
        return EXCLUDED[kind].includes(s.current_status) && date ? [[s.resident_id, date] as const] : [];
      }),
    );
  const ingredientsOf = new Map<string, string[]>();
  for (const line of recipeLinesResult.data ?? []) {
    ingredientsOf.set(line.diet_id, [...(ingredientsOf.get(line.diet_id) ?? []), line.diet_type_id]);
  }
  const assignments: Record<Kind, Assignment[]> = {
    medication: prescriptionsResult.data ?? [],
    diet: (dietsResult.data ?? []).flatMap((row) =>
      (ingredientsOf.get(row.diet_id) ?? []).map((item_id) => ({
        item_id,
        resident_id: row.resident_id,
        start_date: row.start_date,
        end_date: row.end_date,
      })),
    ),
  };

  // The newest history row per item, to know when `to` is the latest count.
  const newest = (kind: Kind) => {
    const m = new Map<string, string>();
    for (const r of rows[kind]) m.set(r.item_id, r.counted_at); // rows are in time order
    return m;
  };

  const linesOf = (kind: Kind): { lines: Line[]; skipped: string[] } => {
    const excluded = excludedFor(kind);
    const latestAt = newest(kind);
    // Items worth naming when they have no pair: counted in one of the two
    // picked sheets, or (latest mode) counted at all. Never-counted items
    // would only bury the list.
    const inPicked = new Set(
      rows[kind].filter((r) => r.stocktake_id === fromId || r.stocktake_id === toId).map((r) => r.item_id),
    );
    const lines: Line[] = [];
    const skipped: string[] = [];
    for (const item of items[kind]) {
      const pair = pairs[kind].get(item.id);
      if (!pair) {
        if (picked ? inPicked.has(item.id) : latestAt.has(item.id)) skipped.push(item.name);
        continue;
      }
      const w = planWindow(pair);
      const plan = w ? (plans[kind].get(windowKey(w))?.get(item.id) ?? 0) : null;
      const between = intervals ? receivedBetween(intervals, pair) : null;
      lines.push({
        item,
        pair,
        between,
        days: w?.days ?? null,
        planned: plan,
        reading: readUsage(pair, between, plan ?? 0, item.unit),
        departed: w ? departedDuring(assignments[kind], excluded, item.id, w) : 0,
        edited:
          latestAt.get(item.id) === pair.to.counted_at && editedSince(pair, item.stock_counted_at),
        corrected: correctionsBetween(corrections[kind], pair),
      });
    }
    // The gaps first, then by name (items are already in name order).
    lines.sort((a, b) => Number(standsOut(b.reading)) - Number(standsOut(a.reading)));
    return { lines, skipped };
  };

  const unitLabel = (kind: Kind, unit: string) =>
    kind === "medication" ? doseUnitLabel(t, unit) : dietUnitLabel(t, unit);
  const qty = (kind: Kind, n: number, unit: string) => `${formatQuantity(n)} ${unitLabel(kind, unit)}`;

  const readingText = (kind: Kind, line: Line): { text: string; why?: string } => {
    const r = line.reading;
    const q = (n: number) => qty(kind, n, line.item.unit);
    switch (r.state) {
      case "asPlanned":
        return { text: u.readings.asPlanned };
      case "withinCount":
        return {
          text: line.planned ? u.readings.asPlanned : u.readings.withinCountUnplanned,
          why: u.readings.withinCountWhy(q(Math.abs(r.gap)), q(r.margin)),
        };
      case "moreThanPlanned":
        return { text: u.readings.moreThanPlanned(q(r.gap)), why: u.readings.moreThanPlannedWhy };
      case "lessThanPlanned":
        return { text: u.readings.lessThanPlanned(q(r.gap)), why: u.readings.lessThanPlannedWhy };
      case "usedUnplanned":
        return { text: u.readings.usedUnplanned(q(r.used)), why: u.readings.usedUnplannedWhy };
      case "unlogged":
        return { text: u.readings.unlogged(q(r.missing)), why: u.readings.unloggedWhy };
      case "unchangedUnplanned":
        return { text: u.readings.unchangedUnplanned };
      case "unitChanged":
        return { text: u.readings.unitChanged };
      case "sameDay":
        return { text: u.readings.sameDay };
      case "unknown":
        return { text: u.readings.unknown };
    }
  };

  /** Used, from the view; "—" where the reading says nothing can be said. */
  const usedText = (kind: Kind, line: Line) => {
    const used = line.between?.used;
    if (used == null || line.reading.state === "unitChanged" || line.reading.state === "sameDay") return "—";
    return qty(kind, used, line.pair.to.unit);
  };

  /** Used − planned, signed, and as a share of the plan; "—" where there is none. */
  const differenceText = (kind: Kind, line: Line) => {
    const diff = difference(line.reading, line.planned);
    if (!diff) return null;
    const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "");
    return {
      quantity: `${sign(diff.quantity)}${qty(kind, Math.abs(diff.quantity), line.item.unit)}`,
      percent: diff.percent == null ? "—" : `${sign(diff.percent)}${Math.abs(diff.percent)}%`,
    };
  };

  const sections = (["medication", "diet"] as const).map((kind) => ({ kind, ...linesOf(kind) }));
  const nothing = sections.every((s) => s.lines.length === 0);

  // The table as CSV, both sections, same rows and order as the page.
  // Plain numbers in the item's unit (the unit is its own column) so a
  // spreadsheet can add them up; a blank cell is a figure the page shows
  // as "—", and the reading column says why.
  const num = (n: number | null | undefined) => (n == null ? "" : String(Math.round(n * 100) / 100));
  const csvColumns = u.csv.columns;
  const csv = toCsv([
    [
      csvColumns.section,
      csvColumns.item,
      csvColumns.unit,
      csvColumns.fromDate,
      csvColumns.from,
      csvColumns.received,
      csvColumns.deliveries,
      csvColumns.toDate,
      csvColumns.to,
      csvColumns.used,
      csvColumns.planned,
      csvColumns.days,
      csvColumns.difference,
      csvColumns.differencePercent,
      csvColumns.reading,
      csvColumns.marked,
      csvColumns.notes,
    ],
    ...sections.flatMap(({ kind, lines }) =>
      lines.map((line) => {
        const { text, why } = readingText(kind, line);
        const diff = difference(line.reading, line.planned);
        const noUsed = line.reading.state === "unitChanged" || line.reading.state === "sameDay";
        return [
          u.sections[kind],
          line.item.name,
          unitLabel(kind, line.pair.to.unit),
          shelterDate(line.pair.from.counted_at),
          num(line.pair.from.counted_quantity),
          line.between ? num(line.between.received) : "",
          line.between ? String(line.between.receipts) : "",
          shelterDate(line.pair.to.counted_at),
          num(line.pair.to.counted_quantity),
          noUsed ? "" : num(line.between?.used),
          num(line.planned),
          line.days == null ? "" : String(line.days),
          num(diff?.quantity),
          diff?.percent == null ? "" : String(diff.percent),
          why ? `${text}. ${why}` : text,
          standsOut(line.reading) ? u.csv.yes : "",
          [
            line.departed > 0 ? u.departed(line.departed) : null,
            line.edited && line.item.stock_counted_at
              ? u.editedSince(formatDate(line.item.stock_counted_at, locale))
              : null,
            line.corrected.length > 0
              ? u.correctedBetween(
                  line.corrected.length,
                  line.corrected.map((c) => formatDate(c.counted_at, locale)).join(", "),
                )
              : null,
          ]
            .filter(Boolean)
            .join(" "),
        ];
      }),
    ),
  ]);

  const selectClass =
    "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";
  const sessionLabel = (s: { counted_at: string; items: number }) =>
    u.picker.session(formatDateTime(s.counted_at, locale), s.items);

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{u.title}</h1>
        <p className="text-sm text-muted">{u.subtitle}</p>
        <StockBuyingLink perms={perms} t={t} />
      </div>

      <div role="note" className="rounded border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-foreground">
        <span className="font-semibold">{u.assumesLead}</span> {u.assumes}{" "}
        {firstReceipt ? u.recordedSince(formatDate(firstReceipt, locale)) : u.noneRecorded}{" "}
        {can(perms, "stock.delivery") && (
          <Link href="/deliveries" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
            <Truck aria-hidden="true" className="h-4 w-4" />
            {u.deliveriesLink}
          </Link>
        )}
      </div>

      {/* No larger-screen notice: opened by Management or the 2IC on a phone (decision 2026-10-07). */}


      <>
        {historyResult.error && (
          <p className="text-sm text-danger">
            {u.couldntLoad}: {await dbErrorText("management.stock-usage", historyResult.error)}
          </p>
        )}
        {intervalsResult.error && (
          <p className="text-sm text-danger">
            {u.couldntLoadDeliveries}: {await dbErrorText("management.stock-usage", intervalsResult.error)}
          </p>
        )}
        {planError && (
          <p className="text-sm text-danger">
            {u.couldntLoadPlan}: {await dbErrorText("management.stock-usage", planError)}
          </p>
        )}

        <section className="flex flex-col gap-6">
          {sessions.length >= 2 && (
            <form method="get" action="/management/stock-usage" className="flex flex-wrap items-end gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="usage-from" className="text-sm font-medium text-muted">
                  {u.picker.from}
                </label>
                <select id="usage-from" name="from" defaultValue={picked ? fromId : ""} className={selectClass}>
                  <option value="">{u.picker.latest}</option>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {sessionLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="usage-to" className="text-sm font-medium text-muted">
                  {u.picker.to}
                </label>
                <select id="usage-to" name="to" defaultValue={picked ? toId : ""} className={selectClass}>
                  <option value="">{u.picker.latest}</option>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {sessionLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
              <ActionButton type="submit" icon={ACTION_ICONS.filter}>
                {u.picker.show}
              </ActionButton>
              {(fromId || toId) && (
                <Link
                  href="/management/stock-usage"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded border border-border px-3 text-sm font-medium text-foreground hover:bg-surface-hover md:min-h-0 md:py-2"
                >
                  <ACTION_ICONS.clear aria-hidden="true" className="h-4 w-4" />
                  {u.picker.clear}
                </Link>
              )}
              {picked && (
                <p className="w-full text-sm text-muted">
                  {u.picker.showing(
                    formatDateTime(
                      Date.parse(fromSession.counted_at) <= Date.parse(toSession.counted_at)
                        ? fromSession.counted_at
                        : toSession.counted_at,
                      locale,
                    ),
                    formatDateTime(
                      Date.parse(fromSession.counted_at) <= Date.parse(toSession.counted_at)
                        ? toSession.counted_at
                        : fromSession.counted_at,
                      locale,
                    ),
                  )}
                </p>
              )}
              {pickedSame && <p className="w-full text-sm text-danger">{u.picker.sameSession}</p>}
            </form>
          )}

          {nothing && !historyResult.error && <p className="text-sm text-muted">{u.empty}</p>}

          {!nothing && (
            <div className="flex justify-end">
              <CsvDownloadButton csv={csv} filename={`stock-between-counts-${todayIso()}.csv`} label={u.csv.download} />
            </div>
          )}

          {sections.map(({ kind, lines, skipped }) =>
            lines.length === 0 && skipped.length === 0 ? null : (
              <div key={kind} className="flex flex-col gap-2">
                <h2 className="text-lg font-semibold text-foreground">{u.sections[kind]}</h2>
                {lines.length > 0 && (
                  <div className="overflow-x-auto rounded border border-border">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-surface text-muted">
                        <tr>
                          <th className="px-4 py-2 font-medium">{u.table.item}</th>
                          <th className="px-4 py-2 font-medium">{u.table.from}</th>
                          <th className="px-4 py-2 font-medium">{u.table.received}</th>
                          <th className="px-4 py-2 font-medium">{u.table.to}</th>
                          <th className="px-4 py-2 font-medium">{u.table.used}</th>
                          <th className="px-4 py-2 font-medium">{u.table.planned}</th>
                          <th className="px-4 py-2 font-medium">{u.table.difference}</th>
                          <th className="px-4 py-2 font-medium">{u.table.reading}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {lines.map((line) => {
                          const { text, why } = readingText(kind, line);
                          const marked = standsOut(line.reading);
                          const diff = differenceText(kind, line);
                          return (
                            <tr
                              key={line.item.id}
                              className={`align-top ${marked ? "bg-warning/10" : ""}`}
                              data-reading={line.reading.state}
                            >
                              <td className="px-4 py-2 font-medium text-foreground">{line.item.name}</td>
                              <td className="whitespace-nowrap px-4 py-2">
                                {qty(kind, line.pair.from.counted_quantity, line.pair.from.unit)}
                                <br />
                                <span className="text-xs text-muted">
                                  {formatDate(line.pair.from.counted_at, locale)}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-2">
                                {line.between == null ? (
                                  "—"
                                ) : (
                                  <>
                                    {line.between.receipts === 0
                                      ? u.noneReceived
                                      : qty(kind, line.between.received, line.pair.to.unit)}
                                    {line.between.receipts > 0 && (
                                      <>
                                        <br />
                                        <span className="text-xs text-muted">
                                          {u.deliveries(line.between.receipts)}
                                        </span>
                                      </>
                                    )}
                                  </>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2">
                                {qty(kind, line.pair.to.counted_quantity, line.pair.to.unit)}
                                <br />
                                <span className="text-xs text-muted">
                                  {formatDate(line.pair.to.counted_at, locale)}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-2 font-medium text-foreground">{usedText(kind, line)}</td>
                              <td className="whitespace-nowrap px-4 py-2">
                                {line.planned == null ? (
                                  "—"
                                ) : (
                                  <>
                                    {qty(kind, line.planned, line.item.unit)}
                                    <br />
                                    <span className="text-xs text-muted">{u.days(line.days ?? 0)}</span>
                                  </>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2">
                                {diff == null ? (
                                  "—"
                                ) : (
                                  <>
                                    <span className={marked ? "font-medium text-foreground" : ""}>{diff.quantity}</span>
                                    <br />
                                    <span className="text-xs text-muted">{diff.percent}</span>
                                  </>
                                )}
                              </td>
                              <td className="min-w-64 px-4 py-2">
                                <span className={marked ? "font-medium text-foreground" : "text-muted"}>
                                  {text}
                                </span>
                                {why && <p className="text-xs text-muted">{why}</p>}
                                {line.departed > 0 && (
                                  <p className="text-xs text-foreground">{u.departed(line.departed)}</p>
                                )}
                                {line.edited && line.item.stock_counted_at && (
                                  <p className="text-xs text-muted">
                                    {u.editedSince(formatDate(line.item.stock_counted_at, locale))}
                                  </p>
                                )}
                                {line.corrected.length > 0 && (
                                  <p className="text-xs text-muted">
                                    {u.correctedBetween(
                                      line.corrected.length,
                                      line.corrected
                                        .map((c) => formatDate(c.counted_at, locale))
                                        .join(", "),
                                    )}
                                  </p>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {skipped.length > 0 && (
                  <p className="text-xs text-muted">
                    {(picked ? u.notInBoth : u.notCompared)(skipped.join(", "))}
                  </p>
                )}
              </div>
            ),
          )}

          <p className="text-xs text-muted">{u.note}</p>
        </section>
      </>
    </main>
  );
}
