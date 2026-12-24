"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ChartType } from "@/lib/explorer/spec";

export type Bucket = { bucket: string; value: number; count: number };

const COLOURS = ["var(--primary)", "var(--success)", "var(--danger)", "var(--muted)", "var(--accent, #8884d8)"];

/**
 * One chart over the buckets explorer_totals() returned. `onSelect` is the seam for t3 (click a segment to cross-filter and open
 * the records); it is accepted and wired to the marks but nothing passes it yet.
 */
export function ExplorerChart({ chart, buckets, label, empty, valueHeading, onSelect }: {
  chart: ChartType; buckets: Bucket[]; label: string; empty: string; valueHeading: string; onSelect?: (bucket: string) => void;
}) {
  if (buckets.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  const sel = onSelect ? { onClick: (d: { bucket?: string; payload?: { bucket?: string } }) => onSelect(String(d.payload?.bucket ?? d.bucket)) } : {};

  if (chart === "table") {
    return (
      <table className="w-full max-w-xl text-sm" aria-label={label}>
        <thead><tr className="border-b border-border text-left text-muted"><th className="py-1 pr-4">&nbsp;</th><th className="py-1 text-right">{valueHeading}</th></tr></thead>
        <tbody>
          {buckets.map((b) => (
            <tr key={b.bucket} className="border-b border-border">
              <td className="py-1 pr-4">{b.bucket}</td>
              <td className="py-1 text-right tabular-nums">{b.value.toLocaleString("en-GB", { maximumFractionDigits: 2 })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  const axes = (<><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="bucket" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip /></>);
  return (
    <div role="img" aria-label={label} className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        {chart === "donut" ? (
          <PieChart>
            <Tooltip />
            <Pie data={buckets} dataKey="value" nameKey="bucket" innerRadius="55%" outerRadius="85%" {...sel}>
              {buckets.map((b, i) => <Cell key={b.bucket} fill={COLOURS[i % COLOURS.length]} />)}
            </Pie>
          </PieChart>
        ) : chart === "line" ? (
          <LineChart data={buckets}>{axes}<Line dataKey="value" name={valueHeading} stroke="var(--primary)" strokeWidth={2} dot /></LineChart>
        ) : chart === "area" ? (
          <AreaChart data={buckets}>{axes}<Area dataKey="value" name={valueHeading} stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.25} /></AreaChart>
        ) : (
          <BarChart data={buckets}>{axes}<Bar dataKey="value" name={valueHeading} fill="var(--primary)" {...sel} /></BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
