"use client";

import Link from "@/components/Link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/ConfirmProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { cancelUatRefresh, clearUatRefreshHistory, continueUatRefresh, startUatRefresh } from "./actions";

export type RefreshRun = {
  id: string;
  source: "console" | "script";
  created_at: string;
  state: "queued" | "running" | "done" | "failed" | "cancelled";
  started_at: string | null;
  finished_at: string | null;
  error: string | null;
  tables_total: number;
  tables_done: number;
  rows_copied: number;
  rows_scrubbed: number;
};
export type RefreshTable = {
  table_name: string;
  position: number;
  state: "pending" | "running" | "done" | "failed";
  scrub_expected: boolean;
  rows_copied: number;
  rows_scrubbed: number;
  error: string | null;
};

const btn = "min-h-11 rounded border border-border bg-surface px-3 py-1 text-sm font-medium text-foreground hover:text-primary disabled:opacity-50 md:min-h-9";
const primary = "min-h-11 rounded bg-primary px-4 py-1 text-sm font-medium !text-white hover:opacity-90 disabled:opacity-50 md:min-h-9";
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "");
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/** Start and Stop are drawn only with the second sign-in step: both functions (0538) refuse without it. The progress is shown regardless. */
export function UatRefreshPanel({ runs, tables, totalTables, canWrite, isProduction, stepUpPath }: {
  runs: RefreshRun[];
  tables: RefreshTable[];
  totalTables: number;
  canWrite: boolean;
  isProduction: boolean;
  stepUpPath: string;
}) {
  const { t } = useI18n();
  const u = t.admin.productAdmin.uatRefresh;
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();
  const startCall = useWriteCall();
  const cancelCall = useWriteCall();
  const continueCall = useWriteCall();
  const clearCall = useWriteCall();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [latest, ...earlier] = runs;
  const live = latest && (latest.state === "queued" || latest.state === "running") ? latest : null;

  async function start() {
    if (!(await confirm({ destructive: false, body: u.startConfirm }))) return;
    startTransition(async () => {
      const result = await startCall((id) => startUatRefresh(id));
      setMsg(result.ok ? { ok: true, text: u.started } : { ok: false, text: result.error ?? t.common.somethingWentWrong });
      router.refresh();
    });
  }
  async function resume() {
    if (!(await confirm({ destructive: false, body: u.continueConfirm }))) return;
    startTransition(async () => {
      const result = await continueCall((id) => continueUatRefresh(id));
      setMsg(result.ok ? { ok: true, text: u.started } : { ok: false, text: result.error ?? t.common.somethingWentWrong });
      router.refresh();
    });
  }
  // Same rule as the function: every finished run except the latest goes; queued and running ones stay. Nothing of that kind, no button.
  const clearable = earlier.some((r) => r.state !== "queued" && r.state !== "running");
  async function clear() {
    if (!(await confirm({ body: u.clearConfirm }))) return;
    startTransition(async () => {
      const result = await clearCall((id) => clearUatRefreshHistory(id));
      setMsg(result.ok ? { ok: true, text: fill(u.cleared, { n: result.removed }) } : { ok: false, text: result.error ?? t.common.somethingWentWrong });
      router.refresh();
    });
  }
  async function cancel(runId: string) {
    if (!(await confirm({ body: u.cancelConfirm }))) return;
    startTransition(async () => {
      const result = await cancelCall((id) => cancelUatRefresh(runId, id));
      setMsg(result.ok ? { ok: true, text: u.stopped } : { ok: false, text: result.error ?? t.common.somethingWentWrong });
      router.refresh();
    });
  }

  return (
    <div className="flex max-w-3xl flex-col gap-4" data-section="uat-refresh">
      {!isProduction && <p className="rounded-lg border border-border bg-surface p-3 text-sm text-foreground">{u.notProduction}</p>}
      {!canWrite && (
        <p className="rounded-lg border border-border bg-surface p-3 text-sm text-foreground">
          {t.admin.productAdmin.content.needsTwoStep}{" "}
          <Link href={stepUpPath} className="font-medium underline">
            {t.admin.productAdmin.content.verify}
          </Link>
        </p>
      )}
      {canWrite && (
        <div className="flex flex-wrap gap-2">
          {!live && (
            <button type="button" className={primary} disabled={pending} onClick={start}>
              {u.start}
            </button>
          )}
          {!live && latest?.state === "failed" && (
            <button type="button" className={primary} disabled={pending} onClick={resume} data-action="continue-refresh">
              {u.continue}
            </button>
          )}
          {live && (
            <button type="button" className={btn} disabled={pending} onClick={() => cancel(live.id)}>
              {u.cancel}
            </button>
          )}
        </div>
      )}
      {msg && (
        <p role="status" className={`text-sm ${msg.ok ? "text-foreground" : "text-danger"}`}>
          {msg.text}
        </p>
      )}

      {!latest ? (
        <p className="text-sm text-muted" data-section="no-runs">{u.none}</p>
      ) : (
        <section className="rounded-lg border border-border bg-surface p-4" data-section="latest-run">
          <h2 className="text-lg font-semibold text-foreground">{u.latest}</h2>
          <p className="mt-1 text-sm text-foreground">
            <strong>{u.states[latest.state]}</strong> · {when(latest.created_at)}
            {latest.source === "script" ? ` · ${u.fromScript}` : ""}
          </p>
          <p className="mt-1 text-sm text-foreground">
            {fill(u.progress, { done: latest.tables_done, total: totalTables })} · {fill(u.rows, { copied: latest.rows_copied, scrubbed: latest.rows_scrubbed })}
          </p>
          {latest.error && <p className="mt-2 whitespace-pre-wrap text-sm text-danger">{latest.error}</p>}
          {latest.state === "queued" && <p className="mt-2 text-sm text-muted">{u.waitingNote}</p>}
          {tables.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm text-foreground" data-section="run-tables">
                <thead>
                  <tr className="border-b border-border text-muted">
                    <th scope="col" className="py-1 pr-3 font-medium">{u.colTable}</th>
                    <th scope="col" className="py-1 pr-3 font-medium">{u.colState}</th>
                    <th scope="col" className="py-1 pr-3 text-right font-medium">{u.colRows}</th>
                    <th scope="col" className="py-1 text-right font-medium">{u.colScrubbed}</th>
                  </tr>
                </thead>
                <tbody>
                  {tables.map((r) => (
                    <tr key={r.table_name} className="border-b border-border align-top">
                      <td className="py-1 pr-3 font-mono">{r.table_name.replace(/^public\./, "")}</td>
                      <td className="py-1 pr-3">
                        {u.states[r.state]}
                        {r.error && <span className="block text-danger">{r.error}</span>}
                      </td>
                      <td className="py-1 pr-3 text-right">{r.rows_copied}</td>
                      <td className="py-1 text-right">{r.scrub_expected ? r.rows_scrubbed : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {earlier.length > 0 && (
        <section data-section="earlier-runs">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold text-foreground">{u.earlier}</h2>
            {canWrite && clearable && (
              <button type="button" className={btn} disabled={pending} onClick={clear} data-action="clear-history">
                {u.clear}
              </button>
            )}
          </div>
          <ul className="mt-2 flex flex-col gap-1 text-sm text-foreground">
            {earlier.map((r) => (
              <li key={r.id}>
                <strong>{u.states[r.state]}</strong> · {when(r.created_at)} · {fill(u.progress, { done: r.tables_done, total: totalTables })}
                {r.error && <span className="block text-danger">{r.error}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
