"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { usePathname } from "next/navigation";
import { PressedMark } from "@/components/LinkPending";
import { usePressNav } from "@/components/usePressNav";
import { explorerQuery, type ChartType, type ExplorerState } from "@/lib/explorer/spec";

export type Bucket = { bucket: string; value: number; count: number };

const COLOURS = ["var(--primary)", "var(--success)", "var(--danger)", "var(--muted)", "var(--accent, #8884d8)"];

/**
 * One chart over the buckets explorer_totals() returned. `onSelect` is the seam for t3 (click a segment to cross-filter and open
 * the records); it is accepted and wired to the marks but nothing passes it yet.
 */
export function ExplorerChart({ chart, buckets, label, empty, valueHeading, state, selected }: {
  chart: ChartType; buckets: Bucket[]; label: string; empty: string; valueHeading: string; state?: ExplorerState; selected?: string;
}) {
  const { pressed, go } = usePressNav();
  const path = usePathname();
  const onSelect = state ? (bucket: string) => go(`${path}?${explorerQuery({ ...state, sel: bucket === state.sel ? "" : bucket, page: 1 })}`, bucket, { replace: true }) : undefined;
  const sel = onSelect ? { onClick: (d: { bucket?: string; payload?: { bucket?: string } }) => onSelect(String(d.payload?.bucket ?? d.bucket)) } : {};

  const lineSel = onSelect ? { style: { cursor: "pointer" }, onClick: (s: { activeLabel?: string | number }) => { if (s?.activeLabel != null) onSelect(String(s.activeLabel)); } } : {};
  if (buckets.length === 0) return <p className="text-sm text-muted">{empty}</p>;

  if (chart === "table") {
    return (
      <table className="w-full max-w-xl text-sm" aria-label={label}>
        <thead><tr className="border-b border-border text-left text-muted"><th className="py-1 pr-4">&nbsp;</th><th className="py-1 text-right">{valueHeading}</th></tr></thead>
        <tbody>
          {buckets.map((b) => (
            <tr key={b.bucket} data-pressed={pressed === b.bucket || undefined} className={"border-b border-border " + (selected === b.bucket ? "bg-surface font-medium" : "")}>
              <td className="py-1 pr-4">{onSelect ? <button type="button" className="relative min-h-11 pr-6 text-left text-primary underline" aria-pressed={selected === b.bucket} onClick={() => onSelect(b.bucket)}>{b.bucket}{pressed === b.bucket && <PressedMark />}</button> : b.bucket}</td>
              <td className="py-1 text-right tabular-nums">{b.value.toLocaleString("en-GB", { maximumFractionDigits: 2 })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  const axes = (<><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="bucket" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip /></>);
  return (
    <div role="img" aria-label={label} className="relative h-80 w-full">
      {pressed !== null && <PressedMark />}
      <ResponsiveContainer width="100%" height="100%">
        {chart === "donut" ? (
          <PieChart>
            <Tooltip />
            <Pie data={buckets} dataKey="value" nameKey="bucket" innerRadius="55%" outerRadius="85%" {...sel}>
              {buckets.map((b, i) => <Cell key={b.bucket} fill={COLOURS[i % COLOURS.length]} fillOpacity={!selected || selected === b.bucket ? 1 : 0.35} />)}
            </Pie>
          </PieChart>
        ) : chart === "line" ? (
          <LineChart data={buckets} {...lineSel}>{axes}<Line dataKey="value" name={valueHeading} stroke="var(--primary)" strokeWidth={2} dot /></LineChart>
        ) : chart === "area" ? (
          <AreaChart data={buckets} {...lineSel}>{axes}<Area dataKey="value" name={valueHeading} stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.25} /></AreaChart>
        ) : (
          <BarChart data={buckets}>{axes}<Bar dataKey="value" name={valueHeading} fill="var(--primary)" {...sel}>{buckets.map((b) => <Cell key={b.bucket} fillOpacity={!selected || selected === b.bucket ? 1 : 0.35} />)}</Bar></BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
