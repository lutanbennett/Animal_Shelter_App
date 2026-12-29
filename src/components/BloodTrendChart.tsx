"use client";

import { Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatDate } from "@/lib/format";
import { rangeText, type TrendLine, type TrendPoint } from "@/lib/medical/blood-trends";

const time = (date: string) => Date.parse(`${date}T00:00:00Z`);

type Datum = { at: number; value: number; band: [number, number] | null; point: TrendPoint };

/** Round numbers on the side axis, with room around the results and the range. */
function yScale(min: number, max: number): { domain: [number, number]; ticks: number[] } {
  const span = max - min || Math.abs(max) || 1;
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((n) => n >= raw)!;
  const round = (n: number) => Number(n.toPrecision(12));
  let low = Math.floor((min - span * 0.05) / step) * step;
  if (min >= 0 && low < 0) low = 0;
  const high = Math.ceil((max + span * 0.05) / step) * step;
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => round(low + i * step));
  return { domain: [round(low), round(high)], ticks };
}

/** An out-of-range result is a triangle, not only red. */
function Dot({ cx, cy, payload, index }: { cx?: number; cy?: number; payload?: Datum; index?: number }) {
  if (cx === undefined || cy === undefined || !payload) return <g key={index} />;
  const flag = payload.point.flag;
  if (!flag) return <circle key={index} cx={cx} cy={cy} r={5} fill="var(--primary)" />;
  const up = flag === "high" ? -1 : 1;
  return <path key={index} d={`M${cx - 7},${cy - 5 * up}H${cx + 7}L${cx},${cy + 8 * up}Z`} fill="var(--danger)" />;
}

/** One value over time with its normal range shaded. Each range is the one printed on that report. */
export function BloodTrendChart({ line, label }: { line: TrendLine; label: string }) {
  const { t, locale } = useI18n();
  const s = t.bloodTests.trend;
  const data: Datum[] = line.points.map((p) => ({
    at: time(p.date),
    value: p.value!,
    band: p.range_low !== null && p.range_high !== null ? [p.range_low, p.range_high] : null,
    point: p,
  }));
  const latest = [...line.points].reverse().find((p) => rangeText(p));
  // One range for every result (or one result): a full-width band. Otherwise the band follows each report's own.
  const same = new Set(line.points.map((p) => `${p.range_low}|${p.range_high}`)).size === 1;
  const first = line.points[0];
  const flat = same && (first.range_low !== null || first.range_high !== null);
  const numbers = line.points.flatMap((p) => [p.value!, p.range_low, p.range_high]).filter((n): n is number => n !== null);
  const { domain, ticks } = yScale(Math.min(...numbers), Math.max(...numbers));
  const day = (at: number) => formatDate(new Date(at).toISOString().slice(0, 10), locale);
  const shown = (p: TrendPoint) => `${p.qualifier ?? ""}${p.value} ${p.unit ?? ""}`.trim();

  return (
    <figure className="flex flex-col gap-1">
      <div role="img" aria-label={label} className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis
              dataKey="at"
              type="number"
              domain={["dataMin", "dataMax"]}
              padding={{ left: 24, right: 24 }}
              ticks={[...new Set(data.map((d) => d.at))]}
              interval="preserveStartEnd"
              minTickGap={8}
              tickFormatter={day}
              tick={{ fontSize: 12 }}
            />
            <YAxis domain={domain} ticks={ticks} allowDataOverflow tick={{ fontSize: 12 }} width={48} />
            {flat ? (
              <ReferenceArea
                y1={first.range_low ?? domain[0]}
                y2={first.range_high ?? domain[1]}
                fill="var(--success)"
                fillOpacity={0.18}
              />
            ) : (
              <Area dataKey="band" stroke="none" fill="var(--success)" fillOpacity={0.18} connectNulls={false} isAnimationActive={false} activeDot={false} />
            )}
            <Tooltip
              content={({ active, payload }) => {
                const d = payload?.[0]?.payload as Datum | undefined;
                if (!active || !d) return null;
                const range = rangeText(d.point);
                return (
                  <div className="rounded border border-border bg-surface p-2 text-xs text-foreground">
                    <p className="text-muted">{day(d.at)}</p>
                    <p className="font-semibold">{shown(d.point)}</p>
                    {range && <p>{s.normalRange(range)}</p>}
                    {d.point.flag && <p className="text-danger">{d.point.flag === "low" ? t.bloodTests.cbc.belowRange : t.bloodTests.cbc.aboveRange}</p>}
                  </div>
                );
              }}
            />
            <Line dataKey="value" stroke="var(--primary)" strokeWidth={2} dot={<Dot />} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="text-xs text-muted">
        {latest ? s.latestRange(formatDate(latest.date, locale), rangeText(latest)!) : s.noRange}
        {latest && !same ? ` ${s.rangeVaries}` : ""}
      </figcaption>
    </figure>
  );
}
