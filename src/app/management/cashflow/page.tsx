import { withVisitCosts } from "@/lib/clinics/visit-cost";
import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { addDaysIso, formatDate, todayIso } from "@/lib/format";
import { loadClinicVisitEstimate } from "@/lib/site/content";
import { ForecastWindowPicker } from "@/components/ForecastWindowPicker";
import {
  CASHFLOW_FIXED_DAYS,
  resolveCashflowWindow,
  type CashflowRow,
} from "@/lib/management/cashflow";
import { fixedOutgoingRows, type FixedOutgoing } from "@/lib/management/fixed-outgoings";
import { CLINIC_HISTORY_DAYS, clinicForecast, type ClinicVisit } from "@/lib/management/clinic-forecast";
import { incomeHistory, incomeWindow, type GiftRow } from "@/lib/management/cashflow-income";
import { CashflowView } from "./CashflowView";
import { ForecastVsActual } from "./ForecastVsActual";
import { allRowsResult } from "@/lib/bills/export";
import { utilityForecast, type UtilityKind } from "@/lib/management/utility-forecast";
import { labelOr } from "@/lib/i18n/labels";
import { forecastVsActual, vsActualWindow, type ActualLine } from "@/lib/management/forecast-vs-actual";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";

type VisitRow = { id: string; appointment_date: string };
type CostedVisit = VisitRow & { cost: number | null };

/**
 * Management → Cashflow: every outgoing the database can see, in baht,
 * for one window — the page the `cashflow_forecast` function (0072) exists
 * for. Food, medication, immunizations, clinic visits and maintenance each
 * forecast in their own unit elsewhere in the app; this is the only place
 * they add up.
 *
 * Management and admin only, like the rest of the section. The guard here
 * is the server-side one — RLS on the underlying tables is what actually
 * protects the figures, and this redirect is what stops a signed-in
 * volunteer seeing the page frame at all.
 */
export default async function CashflowPage(props: PageProps<"/management/cashflow">) {
  const { perms } = await requirePermission("reports.cashflow", "read");
  const { t, locale } = await getT();
  const searchParams = await props.searchParams;
  const c = t.management.cashflow;

  // One window at a time: the 30 or 90-day button, or a custom From/To
  // from the same picker the Diets and Medications tables use.
  const { window, invalid } = resolveCashflowWindow(searchParams);
  const customFrom = window.days == null ? window.from : "";
  const customTo = window.days == null ? window.to : "";

  const supabase = await createClient();
  const today = todayIso();
  const [forecast, clinicEstimate, clinicBooked, clinicHistory, fixed, utilities] = await Promise.all([
    supabase.rpc("cashflow_forecast", { p_from: window.from, p_to: window.to }),
    // Shown under the table so it is obvious which figure the clinic row used
    // and where to change it.
    loadClinicVisitEstimate(supabase),
    // The clinic line is computed here, not by the RPC (clinic-forecast.ts): the
    // visits still booked inside the window, and the completed ones of the
    // last quarter that give the typical rate and cost. A day either side
    // of each range is fetched loosely and trimmed on shelter dates below.
    supabase
      .from("clinic_visits")
      .select("id, appointment_date")
      .is("archived_at", null)
      .eq("status", "scheduled")
      .gte("appointment_date", `${addDaysIso(window.from, -1)}T00:00:00Z`)
      .lte("appointment_date", `${addDaysIso(window.to, 2)}T00:00:00Z`)
      .returns<VisitRow[]>(),
    supabase
      .from("clinic_visits")
      .select("id, appointment_date")
      .is("archived_at", null)
      .eq("status", "completed")
      .gte("appointment_date", `${addDaysIso(today, -CLINIC_HISTORY_DAYS - 1)}T00:00:00Z`)
      .lte("appointment_date", `${addDaysIso(today, 2)}T00:00:00Z`)
      .returns<VisitRow[]>(),
    // The named monthly costs (0114), folded in below as one more category.
    supabase
      .from("fixed_outgoings")
      .select("id, label, labels, monthly_amount, note, active, starts_on, ends_on, bill_kind_id")
      .returns<FixedOutgoing[]>(),
    // Each utility's recent average from its own bills (0654).
    supabase.rpc("utility_forecast_kinds"),
  ]);
  const utilityKinds = (utilities.data ?? []) as UtilityKind[];

  // Counted by the day, like every other category (fixedOutgoingRows).
  const fixedLines = fixed.data ?? [];
  const toVisits = (data: CostedVisit[]): ClinicVisit[] =>
    data.map((r) => ({
      date: todayIso(new Date(r.appointment_date)),
      cost: r.cost == null ? null : Number(r.cost),
    }));
  const clinic = clinicForecast({
    from: window.from,
    to: window.to,
    today,
    booked: toVisits(await withVisitCosts(supabase, clinicBooked.data ?? [])),
    history: toVisits(await withVisitCosts(supabase, clinicHistory.data ?? [])).filter(
      (v) => v.date > addDaysIso(today, -CLINIC_HISTORY_DAYS) && v.date <= today,
    ),
    estimate: clinicEstimate,
  });
  // The income side. Reading gifts is the donation register's own activity (donation.receipt, what its
  // RLS policies and /management/donations ask), NOT this page's, so it is read only when that is held and
  // the view is handed nothing otherwise. Recorded history, never a forecast (cashflow-income.ts).
  const canSeeIncome = can(perms, "donation.receipt");
  let income = null;
  let incomeError = false;
  if (canSeeIncome) {
    const win = incomeWindow(today);
    const gifts = await supabase
      .from("donations")
      .select("received_on, donation_lines(amount)")
      .gte("received_on", win.from)
      .lt("received_on", win.to)
      .returns<GiftRow[]>();
    if (gifts.error) incomeError = true;
    else income = incomeHistory(gifts.data ?? [], today);
  }
  // Forecast against billed (#9b0vq a). Billed comes from expense_report(), which asks reports.expenses itself, so it is read
  // only for a login holding that; the comparison is drawn only then. Forecast = today's rules asked of the past months.
  const canSeeActuals = can(perms, "reports.expenses", "read");
  let vsActual = null;
  let vsActualError: "forecast" | "bills" | undefined;
  if (canSeeActuals) {
    const win = vsActualWindow(today);
    const [pastForecast, billed] = await Promise.all([
      supabase.rpc("cashflow_forecast", { p_from: win.from, p_to: win.to }),
      allRowsResult<ActualLine>((from, to) => supabase.rpc("expense_report", { p_from: win.from, p_to: win.to }).range(from, to)),
    ]);
    // Named, so the message says which of the two did not load. The database's own English goes to the log, not the page.
    const failed = pastForecast.error ?? billed.error;
    if (failed) {
      console.error("cashflow forecast against billed:", failed.message);
      vsActualError = pastForecast.error ? "forecast" : "bills";
    } else
      vsActual = forecastVsActual(
        [
          ...((pastForecast.data ?? []) as CashflowRow[]),
          ...utilityForecast(utilityKinds, fixedLines, win.from, win.to).rows,
          ...fixedOutgoingRows(fixedLines, win.from, win.to),
        ],
        billed.data ?? [],
        win,
      );
  }
  const utility = utilityForecast(utilityKinds, fixedLines, window.from, window.to);
  const kindNames = (kinds: UtilityKind[]) => kinds.map((k) => labelOr(k.labels, "label", locale, k.label)).join(", ");
  const rows = [
    // The RPC's own clinic rows (booked visits at the flat figure) are
    // superseded by clinic.rows.
    ...((forecast.data ?? []) as CashflowRow[]).filter((r) => r.category !== "clinic"),
    ...clinic.rows,
    ...utility.rows,
    ...fixedOutgoingRows(fixedLines, window.from, window.to),
  ];
  const fixedMonthly = fixedLines
    .filter((l) => l.active)
    .reduce((sum, l) => sum + Number(l.monthly_amount), 0);

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-foreground">{c.title}</h1>
        <p className="text-sm text-muted">{c.subtitle}</p>
      </div>

      {/* On the page, not only in the manual: this figure is not a budget
          and someone will eventually take a screenshot of it to a meeting. */}
      <p className="rounded border border-border bg-surface px-4 py-3 text-sm text-muted">
        <span className="font-medium text-foreground">{c.notABudgetLead}</span>{" "}
        {c.notABudget}
      </p>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {CASHFLOW_FIXED_DAYS.map((days) => {
            const current = window.days === days;
            return (
              <Link
                key={days}
                href={`/management/cashflow?days=${days}`}
                aria-current={current ? "page" : undefined}
                className={`rounded border px-4 py-2 text-sm font-medium transition ${
                  current
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-foreground hover:bg-surface-hover"
                }`}
              >
                {c.window.fixed(days)}
              </Link>
            );
          })}
          <span className="text-sm text-muted">
            {t.management.forecastWindow.heading(
              formatDate(window.from, locale),
              formatDate(window.to, locale),
            )}
          </span>
        </div>
        <ForecastWindowPicker from={customFrom} to={customTo} invalid={invalid} />
      </section>

      {forecast.error || fixed.error || utilities.error || clinicBooked.error || clinicHistory.error ? (
        <p className="text-sm text-danger">
          {c.couldntLoad}: {(forecast.error ?? fixed.error ?? utilities.error ?? clinicBooked.error ?? clinicHistory.error)?.message}
        </p>
      ) : (
        <CashflowView
          rows={rows}
          clinicBasis={clinic.basis}
          utilityEstimated={kindNames(utility.estimated)}
          utilityTyped={kindNames(utility.typed)}
          income={income}
          incomeError={incomeError}
          fixedMonthly={fixedLines.some((l) => l.active) ? fixedMonthly : null}
          from={window.from}
          to={window.to}
          // Each link is drawn only for the activity its own page or action asks (fixed-outgoings/actions.ts, admin/website).
          canEditFixedOutgoings={can(perms, "reports.cashflow", "edit")}
          canEditClinicEstimate={can(perms, "website.content", "edit")}
          // Each "fix N" link goes to a page that asks its own activity; draw it only when that is held.
          canFix={{
            food: can(perms, "stock.diets", "edit"),
            medication: can(perms, "stock.medications", "edit"),
            immunization: can(perms, "reference.types"),
            clinic: can(perms, "website.content", "edit"),
            maintenance: can(perms, "maintenance.jobs", "edit"),
            utilities: can(perms, "bills.all"),
            fixed: can(perms, "reports.cashflow", "edit"),
          }}
        />
      )}

      {canSeeActuals && (vsActual || vsActualError) && <ForecastVsActual months={vsActual ?? []} error={vsActualError} />}
    </main>
  );
}
