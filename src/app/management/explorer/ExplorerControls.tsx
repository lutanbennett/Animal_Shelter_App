"use client";

import { usePathname, useRouter } from "next/navigation";
import { DateInput } from "@/components/DateInput";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { CHART_TYPES, GRAINS, SUBJECTS, dimensionKey, explorerQuery, type ExplorerState, type Subject } from "@/lib/explorer/spec";

/** Every control rewrites the address and nothing else: the page reads it back, so a reload shows the same chart. */
export function ExplorerControls({ state, subjects }: { state: ExplorerState; subjects: readonly Subject[] }) {
  const { t } = useI18n();
  const c = t.management.explorer;
  const router = useRouter();
  const path = usePathname();

  const go = (patch: Partial<ExplorerState>) => {
    const next = { ...state, sel: "", page: 1, ...patch };
    const def = SUBJECTS[next.subject];
    // A subject change resets the choices that belong to the old subject.
    if (patch.subject && patch.subject !== state.subject) {
      next.metric = def.metrics[0];
      next.dimension = "time";
    }
    router.replace(`${path}?${explorerQuery(next)}`);
  };
  const def = SUBJECTS[state.subject];
  const field = "flex flex-col gap-1 text-sm text-muted";
  const input = "min-h-11 rounded border border-border bg-surface px-2 text-foreground";

  return (
    <form className="flex flex-wrap gap-4" onSubmit={(e) => e.preventDefault()}>
      <label className={field}>
        {c.subject}
        <select className={input} value={state.subject} onChange={(e) => go({ subject: e.target.value as Subject })}>
          {subjects.map((s) => <option key={s} value={s}>{c.subjects[s]}</option>)}
        </select>
      </label>
      <label className={field}>
        {c.metric}
        <select className={input} value={state.metric} onChange={(e) => go({ metric: e.target.value })}>
          {def.metrics.map((m) => <option key={m} value={m}>{c.metrics[m]}</option>)}
        </select>
      </label>
      <label className={field}>
        {c.dimension}
        <select className={input} value={state.dimension} onChange={(e) => go({ dimension: e.target.value })}>
          {["none", "time", ...def.dimensions].map((d) => <option key={d} value={d}>{c.dimensions[dimensionKey(state.subject, d)]}</option>)}
        </select>
      </label>
      <label className={field}>
        {c.grain}
        <select className={input} value={state.grain} onChange={(e) => go({ grain: e.target.value as ExplorerState["grain"] })} disabled={state.dimension !== "time"}>
          {GRAINS.map((g) => <option key={g} value={g}>{c.grains[g]}</option>)}
        </select>
      </label>
      <label className={field}>
        {c.chart}
        <select className={input} value={state.chart} onChange={(e) => go({ chart: e.target.value as ExplorerState["chart"] })}>
          {CHART_TYPES.map((k) => <option key={k} value={k}>{c.charts[k]}</option>)}
        </select>
      </label>
      <label className={field}>
        {c.from}
        <DateInput className={input} value={state.from} onChange={(e) => e.target.value && go({ from: e.target.value })} />
      </label>
      <label className={field}>
        {c.to}
        <DateInput className={input} value={state.to} onChange={(e) => e.target.value && go({ to: e.target.value })} />
      </label>
    </form>
  );
}
