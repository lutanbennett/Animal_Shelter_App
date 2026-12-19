import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { refuseFor } from "@/lib/auth/require-role";
import { loadPermissions } from "@/lib/permissions/load";
import { getT } from "@/lib/i18n/get-t";
import { formatBahtExact, formatDate } from "@/lib/format";
import { AwaitingFilters } from "@/components/AwaitingFilters";
import { AWAITING_TYPES, PAGE_SIZE, addLinkFor, canOpenAwaiting, likeTerm, readFilter, type AwaitingRow } from "@/lib/awaiting/access";

export const dynamic = "force-dynamic";

/**
 * /awaiting-documents: every record saved without its document, all six types in one list, oldest first (#nodoc t45).
 * Reads the view with the SIGNED-IN client, never the service role: the view is security_invoker, so each row is decided by
 * its own table's card, and a file held while Drive is disconnected is seen only for a login that may read that record.
 * A row the login can read but not act on is drawn with no button.
 */
export default async function AwaitingDocumentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const perms = await loadPermissions();
  if (!perms || !canOpenAwaiting(perms)) refuseFor(perms);

  const { t, locale } = await getT();
  const a = t.awaitingDocs;
  const f = readFilter(await searchParams);

  let query = supabase
    .from("records_awaiting_document")
    .select("record_type, record_id, record_date, amount, resident_id, subject", { count: "exact" })
    .order("record_date", { ascending: true, nullsFirst: true })
    .order("record_id", { ascending: true })
    .range((f.page - 1) * PAGE_SIZE, f.page * PAGE_SIZE - 1);
  if (f.type === "bills") query = query.like("record_type", "bill%");
  else if (f.type) query = query.eq("record_type", f.type);
  if (f.from) query = query.gte("record_date", f.from);
  if (f.to) query = query.lte("record_date", f.to);
  if (f.q) query = query.ilike("search_text", `%${likeTerm(f.q)}%`);
  const { data, error, count } = await query.returns<AwaitingRow[]>();
  const rows = data ?? [];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const typeLabels: Record<string, string> = { bills: a.types.bills, ...Object.fromEntries(AWAITING_TYPES.map((k) => [k, a.types[k]])) };
  const href = (page: number) => {
    const p = new URLSearchParams();
    for (const k of ["type", "from", "to", "q"] as const) if (f[k]) p.set(k, f[k]);
    if (page > 1) p.set("page", String(page));
    const s = p.toString();
    return `/awaiting-documents${s ? `?${s}` : ""}`;
  };

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{a.title}</h1>
        <p className="text-sm text-muted">{a.intro}</p>
      </div>
      <AwaitingFilters
        action="/awaiting-documents"
        values={f}
        labels={{ type: a.filterType, allTypes: a.allTypes, types: typeLabels, from: a.from, to: a.to, search: a.search, searchHint: a.searchHint, apply: a.apply, clear: a.clear }}
      />
      {error && <p className="text-sm text-danger">{error.message}</p>}
      <p className="text-sm text-muted">{a.showing(total)}</p>
      {rows.length === 0 && !error && <p className="text-sm text-muted">{a.none}</p>}
      <ul className="flex flex-col gap-2">
        {rows.map((r) => {
          const link = addLinkFor(perms, r);
          return (
            <li key={`${r.record_type}-${r.record_id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-foreground">{a.types[r.record_type]}{r.subject ? ` · ${r.subject}` : ""}</p>
                <p className="text-muted">
                  {r.record_date ? formatDate(r.record_date, locale) : "—"}
                  {r.amount != null && r.amount !== "" ? ` · ${formatBahtExact(Number(r.amount), locale)}` : ""}
                </p>
              </div>
              {link && (
                <Link href={link} className="inline-flex min-h-11 items-center rounded border border-border px-3 text-foreground hover:bg-surface-hover md:min-h-9">
                  {a.addFile}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm">
          {f.page > 1 ? <Link href={href(f.page - 1)} className="underline">{a.previous}</Link> : <span />}
          <span className="text-muted">{a.pageOf(f.page, pages)}</span>
          {f.page < pages ? <Link href={href(f.page + 1)} className="underline">{a.next}</Link> : <span />}
        </nav>
      )}
    </main>
  );
}
