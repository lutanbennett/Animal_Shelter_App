"use client";

import { useState } from "react";
import Link from "@/components/Link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { newWriteRequestId } from "@/lib/write-requests";
import { type ExplorerState } from "@/lib/explorer/spec";
import { deleteView, renameView, saveView } from "./actions";

export type SavedView = { id: string; scope: "personal" | "shelter"; name: string; own: boolean };

/**
 * Saved views. Personal views belong to their owner; shelter views are written only by a login holding reports.explorer_share
 * (canShare, the activity the policies and actions ask). Hiding is the courtesy: the database refuses the rest.
 */
export function ExplorerViews({ views, state, canShare, path }: { views: SavedView[]; state: ExplorerState | null; canShare: boolean; path: string }) {
  const { t } = useI18n();
  const v = t.management.explorer.views;
  const router = useRouter();
  const [name, setName] = useState("");
  const [scope, setScope] = useState<"personal" | "shelter">("personal");
  const [editing, setEditing] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(f: () => Promise<{ ok: boolean; error?: unknown }>, after?: () => void) {
    setBusy(true);
    const r = await f();
    setBusy(false);
    if (!r.ok) { setMsg(typeof r.error === "string" ? r.error : v.invalid); return; }
    setMsg(null);
    after?.();
    router.refresh();
  }
  const input = "min-h-11 rounded border border-border bg-surface px-2 text-foreground";
  const btn = "inline-flex min-h-11 items-center rounded border border-border px-3 text-sm text-foreground disabled:opacity-50";
  const mayEdit = (x: SavedView) => (x.scope === "personal" ? x.own : canShare);

  return (
    <section aria-label={v.title} className="flex flex-col gap-3 rounded border border-border bg-surface px-4 py-3">
      <h2 className="text-base font-medium text-foreground">{v.title}</h2>
      {state && (
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => {
          e.preventDefault();
          void run(() => saveView(scope, name, { chartType: state.chart, subject: state.subject, dimension: state.dimension, metric: state.metric, time_grain: state.grain, filters: [], from: state.from, to: state.to }, newWriteRequestId()), () => setName(""));
        }}>
          <label className="flex flex-col gap-1 text-sm text-muted">
            {v.name}
            <input className={input} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
          </label>
          {canShare && (
            <label className="flex flex-col gap-1 text-sm text-muted">
              {v.visibleTo}
              <select className={input} value={scope} onChange={(e) => setScope(e.target.value as "personal" | "shelter")}>
                <option value="personal">{v.personal}</option>
                <option value="shelter">{v.shelter}</option>
              </select>
            </label>
          )}
          <button type="submit" className={btn} disabled={busy || !name.trim()}>{v.save}</button>
        </form>
      )}
      {msg && <p role="alert" className="text-sm text-danger">{msg}</p>}
      {views.length === 0 ? (
        <p className="text-sm text-muted">{v.none}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {views.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-3">
              {editing === x.id ? (
                <>
                  <input className={input} aria-label={v.name} value={newName} maxLength={120} onChange={(e) => setNewName(e.target.value)} />
                  <button type="button" className={btn} disabled={busy || !newName.trim()} onClick={() => void run(() => renameView(x.id, newName, newWriteRequestId()), () => setEditing(null))}>{v.rename}</button>
                  <button type="button" className={btn} onClick={() => setEditing(null)}>{v.cancel}</button>
                </>
              ) : (
                <>
                  <Link href={`${path}?view=${x.id}`} className="inline-flex min-h-11 items-center text-sm text-primary underline">{x.name}</Link>
                  <span className="text-xs text-muted">{x.scope === "shelter" ? v.shelter : v.personal}</span>
                  {mayEdit(x) && (
                    <>
                      <button type="button" className={btn} onClick={() => { setEditing(x.id); setNewName(x.name); }}>{v.rename}</button>
                      <button type="button" className={btn} disabled={busy} onClick={() => { if (window.confirm(v.deleteConfirm)) void run(() => deleteView(x.id, newWriteRequestId())); }}>{v.delete}</button>
                    </>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
