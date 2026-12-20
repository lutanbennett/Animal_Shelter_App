import type { Locale } from "@/lib/i18n/locales";
import { formatDate } from "@/lib/format";
import { ARROWS, graphModel, pctText } from "@/lib/health/graph";
import type { DailyTotal } from "@/lib/health/counts";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

/**
 * #dhlth t3/t4: ONE graph of how much is waiting, used by the platform console (a card per shelter) and by the shelter's own System status.
 * Plain SVG, no dependency. Same numbers in, same picture out. A missing day breaks the line; it is never a zero. The direction is said in
 * words and a glyph, never by colour alone, and a rise is not painted as a fault. A screen reader gets one sentence (role="img" + aria-label).
 */
export function WaitingGraph({ points, g, locale }: { points: DailyTotal[]; g: Dictionary["review"]["graph"]; locale: Locale }) {
  const m = graphModel(points);
  if (!m.last || !m.first) return <p className="text-sm text-muted">{g.noData}</p>;
  const dirWord = m.direction === "up" ? g.more : m.direction === "down" ? g.less : g.same;
  const pct = m.pct === null ? "" : pctText(m.pct);
  const sentence = m.enough
    ? g.summary(m.last.total, dirWord, pct, m.span, formatDate(m.first.day, locale), formatDate(m.last.day, locale))
    : g.summaryFew(m.last.total);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-3">
        <svg role="img" aria-label={sentence} viewBox="0 0 120 36" className="h-9 w-32 shrink-0 text-foreground">
          <line x1="0" x2="120" y1="35" y2="35" stroke="currentColor" strokeOpacity="0.2" />
          {m.runs.map((run, i) =>
            run.length > 1 ? (
              <polyline key={i} points={run.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            ) : null,
          )}
          {m.dots.map((d) => (
            <circle key={d.day} cx={d.x} cy={d.y} r={d.day === m.last!.day ? 2.5 : run1(m, d.x) ? 1.8 : 0.01} fill="currentColor" />
          ))}
        </svg>
        <div className="flex flex-col text-sm text-foreground" aria-hidden>
          <span className="font-semibold">{g.waitingNow(m.last.total)}</span>
          {m.enough ? (
            <span>
              {m.direction ? <span className="mr-1">{ARROWS[m.direction]}</span> : null}
              {dirWord}
              {pct ? ` ${pct}` : ""}
            </span>
          ) : (
            <span className="text-muted">{g.notEnough}</span>
          )}
        </div>
      </div>
      <p className="text-xs text-muted" aria-hidden>
        {m.enough ? `${g.overDays(m.span)}${m.pct === null ? `, ${g.noPct}` : ""}` : g.fillsIn}
      </p>
      <span className="sr-only">{sentence}</span>
    </div>
  );
}

/** A point that is a run of one (no line touches it) gets a visible dot. */
function run1(m: ReturnType<typeof graphModel>, x: number): boolean {
  return m.runs.some((r) => r.length === 1 && r[0].x === x);
}
