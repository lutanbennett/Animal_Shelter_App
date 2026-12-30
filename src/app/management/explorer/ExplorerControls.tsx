"use client";

import { usePathname } from "next/navigation";
import { DateInput } from "@/components/DateInput";
import { PressedMark } from "@/components/LinkPending";
import { usePressNav } from "@/components/usePressNav";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { CHART_TYPES, GRAINS, SUBJECTS, dimensionKey, explorerQuery, type ExplorerState, type Subject } from "@/lib/explorer/spec";

/** Every control rewrites the address and nothing else: the page reads it back, so a reload shows the same chart. */
export function ExplorerControls({ state, subjects }: { state: ExplorerState; subjects: readonly Subject[] }) {
  const { t } = useI18n();
  const c = t.management.explorer;
  const { pressed, go: press } = usePressNav();
  const path = usePathname();

  const go = (field: string, patch: Partial<ExplorerState>) => {
    const next = { ...state, sel: "", page: 1, ...patch };
    const def = SUBJECTS[next.subject];
    // A subject change resets the choices that belong to the old subject.
    if (patch.subject && patch.subject !== state.subject) {
      next.metric = def.metrics[0];
      next.dimension = "time";
    }
    press(`${path}?${explorerQuery(next)}`, field, { replace: true });
  };
  const def = SUBJECTS[state.subject];
  const field = "relative flex flex-col gap-1 text-sm text-muted";
  const input = "min-h-11 rounded border border-border bg-surface px-2 text-foreground";

  return (
    <form className="flex flex-wrap gap-4" onSubmit={(e) => e.preventDefault()}>
      <label className={field}>
        {c.subject}
        {pressed === "subject" && <PressedMark />}
        <select className={input} value={state.subject} data-pressed={pressed === "subject" || undefined} onChange={(e) => go("subject", { subject: e.target.value as Subject })}>
          {subjects.map((s) => <option key={s} value={s}>{c.subjects[s]}</option>)}
        </select>
      </label>
      <label className={field}>
        {c.metric}
        {pressed === "metric" && <PressedMark />}
        <select className={input} value={state.metric} data-pressed={pressed === "metric" || undefined} onChange={(e) => go("metric", { metric: e.target.value })}>
          {def.metrics.map((m) => <option key={m} value={m}>{c.metrics[m]}</option>)}
        </select>
      </label>
      <label className={field}>
        {c.dimension}
        {pressed === "dimension" && <PressedMark />}
        <select className={input} value={state.dimension} data-pressed={pressed === "dimension" || undefined} onChange={(e) => go("dimension", { dimension: e.target.value })}>
          {["none", "time", ...def.dimensions].map((d) => <option key={d} value={d}>{c.dimensions[dimensionKey(state.subject, d)]}</option>)}
        </select>
      </label>
      <label className={field}>
        {c.grain}
        {pressed === "grain" && <PressedMark />}
        <select className={input} value={state.grain} data-pressed={pressed === "grain" || undefined} onChange={(e) => go("grain", { grain: e.target.value as ExplorerState["grain"] })} disabled={state.dimension !== "time"}>
          {GRAINS.map((g) => <option key={g} value={g}>{c.grains[g]}</option>)}
        </select>
      </label>
      <label className={field}>
        {c.chart}
        {pressed === "chart" && <PressedMark />}
        <select className={input} value={state.chart} data-pressed={pressed === "chart" || undefined} onChange={(e) => go("chart", { chart: e.target.value as ExplorerState["chart"] })}>
          {CHART_TYPES.map((k) => <option key={k} value={k}>{c.charts[k]}</option>)}
        </select>
      </label>
      <label className={field}>
        {c.from}
        {pressed === "from" && <PressedMark />}
        <DateInput className={input} value={state.from} data-pressed={pressed === "from" || undefined} onChange={(e) => e.target.value && go("from", { from: e.target.value })} />
      </label>
      <label className={field}>
        {c.to}
        {pressed === "to" && <PressedMark />}
        <DateInput className={input} value={state.to} data-pressed={pressed === "to" || undefined} onChange={(e) => e.target.value && go("to", { to: e.target.value })} />
      </label>
    </form>
  );
}
