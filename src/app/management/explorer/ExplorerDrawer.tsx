import Link from "@/components/Link";
import { getT } from "@/lib/i18n/get-t";
import { DRAWER_PAGE, explorerQuery, type ExplorerRows, type ExplorerState } from "@/lib/explorer/spec";

/** The records behind the clicked bucket, one database page at a time (explorer_rows' own limit/offset). A record links out only where the login can open that page. */
export async function ExplorerDrawer({ state, drawer, links }: { state: ExplorerState; drawer: ExplorerRows; links: { bills: boolean; residents: boolean; visits: boolean; reimburse: boolean; maintenance: boolean; shop: boolean; animalReports: boolean } }) {
  const { t } = await getT();
  const c = t.management.explorer;
  const pages = Math.max(1, Math.ceil(drawer.total_count / DRAWER_PAGE));
  const href = (page: number) => `/management/explorer?${explorerQuery({ ...state, page })}`;
  const target = (r: ExplorerRows["rows"][number]) => {
    if (state.subject === "maintenance_jobs") return links.maintenance ? `/maintenance/${r.link_id}` : null;
    if (state.subject === "shop_orders") return links.shop ? `/management/merch-shop/order/${r.link_id}` : null;
    if (state.subject === "animal_reports") return links.animalReports ? "/management/animal-reports" : null;
    if (state.subject === "expenses") return links.bills ? `/bills/${r.link_id}` : null;
    if (state.subject === "clinic_visits") return links.visits ? `/clinic-visits/${r.row_id}` : null;
    if (state.subject === "deliveries") return "/deliveries";
    if (state.subject === "donations") return `/management/donations/${r.link_id}`;
    if (state.subject === "suppliers") return links.bills ? `/bills/${r.link_id}` : null;
    if (state.subject === "placements") return links.residents ? `/residents/${r.link_id}` : null;
    if (state.subject === "repayments") return links.reimburse ? `/bills/owed#repayment-${r.link_id}` : null;
    if (state.subject === "utilities") return links.bills ? "/bills/utilities" : null;
    if (state.subject === "hospital_stays") return links.residents ? `/residents/${r.link_id}` : null;
    if (state.subject === "weighings") return links.residents ? `/residents/${r.link_id}/weight` : null;
    if (state.subject === "procedures") return links.residents ? `/residents/${r.link_id}/procedures` : null;
    if (state.subject === "vaccinations") return links.residents ? `/residents/${r.link_id}/immunizations` : null;
    if (state.subject === "prescriptions") return links.residents ? `/residents/${r.link_id}/prescriptions` : null;
    if (state.subject === "blood_tests") return links.residents ? `/residents/${r.link_id}/blood-tests` : null;
    return links.residents ? `/residents/${r.link_id}` : null;
  };
  const link = "text-primary underline";
  return (
    <section aria-label={c.drawerTitle} className="rounded border border-border bg-surface p-3">
      <h2 className="text-base font-medium text-foreground">{c.drawerTitle}</h2>
      <p className="text-sm text-muted" data-testid="drawer-count">{c.drawerCount(drawer.total_count)}</p>
      {drawer.rows.length === 0 ? <p className="text-sm text-muted">{c.empty}</p> : (
        <ul className="mt-2 divide-y divide-border">
          {drawer.rows.map((r) => {
            const to = target(r);
            return (
              <li key={r.row_id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2 text-sm">
                <span className="min-w-0 break-words">{to ? <Link href={to} className={link}>{r.label}</Link> : r.label}</span>
                <span className="text-muted tabular-nums">{r.date}{state.subject === "expenses" || (state.subject === "donations" && state.metric === "amount") || (state.subject === "shop_orders" && state.metric === "value") ? ` · ${Number(r.value).toLocaleString("en-GB", { maximumFractionDigits: 2 })}` : ""}</span>
              </li>
            );
          })}
        </ul>
      )}
      <nav className="mt-2 flex items-center gap-4 text-sm" aria-label={c.drawerPaging}>
        {state.page > 1 ? <Link href={href(state.page - 1)} className={`${link} inline-flex min-h-11 items-center`}>{c.prev}</Link> : <span />}
        <span className="text-muted">{c.pageOf(state.page, pages)}</span>
        {state.page < pages ? <Link href={href(state.page + 1)} className={`${link} inline-flex min-h-11 items-center`}>{c.next}</Link> : null}
      </nav>
    </section>
  );
}
