import Link from "@/components/Link";
import { labelIn, type Labels } from "@/lib/i18n/labels";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { getT } from "@/lib/i18n/get-t";
import { localLabel } from "@/lib/translations/labels";
import { formatDate, todayIso } from "@/lib/format";
import { toCsv } from "@/lib/csv";
import { CsvDownloadButton } from "@/components/CsvDownloadButton";
import { PrintButton } from "@/components/PrintButton";
import {
  UPCOMING_WINDOWS,
  groupRows,
  parseWindow,
  type DueRow,
} from "@/lib/management/health-schedule";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/**
 * Management → Health schedule (#bvsch): blood tests and vaccinations that
 * are overdue or coming up. Reads only the two card-aware views
 * (blood_test_next_due, vaccination_due) plus residents.intake_date for the
 * 14-day arrival grace. Nothing on it writes, so every control asks the one
 * activity the page asks: reports.health_schedule at read.
 */

type BloodRow = {
  resident_id: string;
  resident_name: string;
  last_tested: string | null;
  next_due_date: string | null;
  is_overdue: boolean;
  never_tested: boolean;
};

type VaccineRow = {
  resident_id: string;
  resident_name: string;
  immunization_type_name: string;
  labels: Labels;
  last_administered: string | null;
  next_due_date: string | null;
  never_given: boolean;
  has_interval: boolean;
  is_overdue: boolean;
};

export default async function HealthSchedulePage(props: PageProps<"/management/health-schedule">) {
  const { supabase, perms } = await requirePermission("reports.health_schedule", "read");
  const { t, locale } = await getT();
  const p = t.management.healthSchedule;
  const windowDays = parseWindow((await props.searchParams).days);
  const today = todayIso();
  const canRead = can(perms, "reports.health_schedule", "read");

  const [bloodRes, vaccRes] = await Promise.all([
    supabase.from("blood_test_next_due").select("resident_id, resident_name, last_tested, next_due_date, is_overdue, never_tested").returns<BloodRow[]>(),
    supabase
      .from("vaccination_due")
      .select("resident_id, resident_name, immunization_type_name, labels, last_administered, next_due_date, never_given, has_interval, is_overdue")
      .returns<VaccineRow[]>(),
  ]);
  const blood = bloodRes.data ?? [];
  const vacc = vaccRes.data ?? [];

  const ids = [...new Set([...blood, ...vacc].map((r) => r.resident_id))];
  const intakeRes = ids.length
    ? await supabase.from("residents").select("id, intake_date").in("id", ids).returns<{ id: string; intake_date: string | null }[]>()
    : { data: [] as { id: string; intake_date: string | null }[], error: null };
  const intake = new Map((intakeRes.data ?? []).map((r) => [r.id, r.intake_date]));
  const loadError = await dbErrorTextOrNull("management.health-schedule", bloodRes.error ?? vaccRes.error ?? intakeRes.error);

  const rows: DueRow[] = [
    ...blood.map(
      (r): DueRow => ({
        residentId: r.resident_id,
        name: r.resident_name,
        what: p.blood,
        kind: "blood",
        last: r.last_tested,
        next: r.next_due_date,
        isOverdue: r.is_overdue,
        never: r.never_tested,
        hasInterval: true,
        intakeDate: intake.get(r.resident_id) ?? null,
      }),
    ),
    ...vacc.map(
      (r): DueRow => ({
        residentId: r.resident_id,
        name: r.resident_name,
        what: localLabel(locale, r.immunization_type_name, labelIn(r.labels, "immunization_type_name", "th")),
        kind: "vaccine",
        last: r.last_administered,
        next: r.next_due_date,
        isOverdue: r.is_overdue,
        never: r.never_given,
        hasInterval: r.has_interval,
        intakeDate: intake.get(r.resident_id) ?? null,
      }),
    ),
  ];
  const g = groupRows(rows, today, windowDays);

  const groups = [
    { key: "overdue", title: p.groups.overdue, rows: g.overdue, tone: "text-warning" },
    { key: "newArrivals", title: p.groups.newArrivals, rows: g.newArrivals, tone: "text-warning" },
    { key: "upcoming", title: p.groups.upcoming, rows: g.upcoming, tone: "text-foreground" },
    { key: "noInterval", title: p.groups.noInterval, rows: g.noInterval, tone: "text-muted" },
  ] as const;

  const date = (d: string | null) => (d ? formatDate(d, locale) : "");
  const dueText = (r: DueRow) =>
    r.never ? p.neverOverdue : r.next ? date(r.next) : p.noDate;
  const csv = toCsv([
    [p.csvHead.group, p.csvHead.animal, p.csvHead.what, p.csvHead.last, p.csvHead.due],
    ...groups.flatMap((gr) => gr.rows.map((r) => [gr.title, r.name, r.what, r.last ? r.last : "", r.never ? p.neverOverdue : (r.next ?? "")])),
  ]);
  const chip = (active: boolean) =>
    `rounded border px-3 py-1.5 text-sm font-medium ${
      active ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted hover:bg-surface-hover"
    }`;
  const daysOver = (r: DueRow) => {
    if (!r.next || r.never) return null;
    const ms = Date.parse(today) - Date.parse(r.next);
    return Math.max(0, Math.round(ms / 86_400_000));
  };

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-semibold text-foreground">{p.title}</h1>
        <p className="text-sm text-muted">{p.subtitle}</p>
      </div>
      <h1 className="hidden text-xl font-semibold print:block">{p.title} — {formatDate(today, locale)}</h1>

      {loadError && <p className="text-sm text-danger">{p.couldntLoad}: {loadError}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-muted">{p.window}</span>
          {UPCOMING_WINDOWS.map((n) => (
            <Link key={n} href={`/management/health-schedule?days=${n}`} className={chip(n === windowDays)} aria-current={n === windowDays}>
              {p.windows[String(n) as "7" | "14" | "30" | "60"]}
            </Link>
          ))}
        </div>
        {canRead && (
          <div className="flex gap-2">
            <CsvDownloadButton csv={csv} filename={`health-schedule-${today}.csv`} label={p.csv} />
            <PrintButton label={p.print} />
          </div>
        )}
      </div>
      <p className="text-xs text-muted print:hidden">{p.graceNote}</p>

      {groups
        .filter((gr) => gr.key !== "noInterval" || gr.rows.length > 0)
        .map((gr) => (
          <section key={gr.key} className="flex flex-col gap-2" aria-labelledby={`hs-${gr.key}`} data-group={gr.key}>
            <h2 id={`hs-${gr.key}`} className={`text-lg font-semibold ${gr.tone}`}>
              {gr.title} ({gr.rows.length})
            </h2>
            {gr.key === "noInterval" && <p className="text-sm text-muted">{p.noIntervalNote}</p>}
            {gr.rows.length === 0 ? (
              <p className="text-sm text-muted">{p.empty}</p>
            ) : (
              <div className="overflow-x-auto rounded border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface text-muted">
                    <tr>
                      <th className="px-4 py-2 font-medium">{p.table.animal}</th>
                      <th className="px-4 py-2 font-medium">{p.table.what}</th>
                      <th className="px-4 py-2 font-medium">{p.table.last}</th>
                      <th className="px-4 py-2 font-medium">{p.table.due}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {gr.rows.map((r) => {
                      const late = gr.key === "overdue" || gr.key === "newArrivals" ? daysOver(r) : null;
                      return (
                        <tr key={`${r.kind}-${r.residentId}-${r.what}`}>
                          <td className="px-4 py-2 font-medium text-foreground">{r.name}</td>
                          <td className="px-4 py-2">{r.what}</td>
                          <td className="px-4 py-2 text-muted">{r.last ? date(r.last) : p.never}</td>
                          <td className="px-4 py-2">
                            {dueText(r)}
                            {late != null && late > 0 && <span className="ml-2 text-xs text-muted">{p.daysOverdue(late)}</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
    </main>
  );
}
