"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePressNav } from "@/components/usePressNav";
import Link from "@/components/Link";
import { RangeMark } from "@/components/RangeMark";
import { chartAnalyte } from "@/lib/blood-values/analytes";
import type { BloodAnalyte } from "@/lib/medical/cbc";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { Locale } from "@/lib/i18n/locales";
import type { TimelineItem } from "@/lib/timeline/types";

export type Zoom = "years" | "months" | "weeks";


type Props<K extends string> = {
  items: TimelineItem<K>[];
  kindLabels: Record<K, string>;
  /** The one kind drawn in red (hospital stays, an agreed exception to #redus); it always carries its word and dates. */
  redKind?: K;
  /** The zoom the address asked for (?zoom=), read by the page, so coming back lands on the same view. */
  initialZoom?: Zoom;
  /** Today as yyyy-mm-dd, from the server, so the render stays pure. */
  today: string;
};

const DAY = 86_400_000;
const toMs = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const monday = (iso: string) => {
  const ms = toMs(iso);
  return toIso(ms - ((new Date(ms).getUTCDay() + 6) % 7) * DAY);
};

/** The bucket a date falls in: a year, a month or a week (named by its Monday). */
function bucketOf(iso: string, unit: "year" | "month" | "week" | "day"): string {
  if (unit === "year") return iso.slice(0, 4);
  if (unit === "month") return iso.slice(0, 7);
  if (unit === "week") return monday(iso);
  return iso;
}

function nextBucket(key: string, unit: "year" | "month" | "week"): string {
  if (unit === "year") return String(+key + 1);
  if (unit === "month") {
    const [y, m] = key.split("-").map(Number);
    return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  }
  return toIso(toMs(key) + 7 * DAY);
}

function bucketEnd(key: string, unit: "year" | "month" | "week"): string {
  const next = nextBucket(key, unit);
  const startOfNext = unit === "year" ? `${next}-01-01` : unit === "month" ? `${next}-01` : next;
  return toIso(toMs(startOfNext) - DAY);
}

function bucketLabel(key: string, unit: "year" | "month" | "week" | "day", locale: Locale): string {
  if (unit === "year") return key;
  if (unit === "month")
    return new Date(toMs(`${key}-01`)).toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" });
  return formatDate(key, locale);
}

/**
 * A timeline (#rtmln t3; the Placement timeline, t4, reuses it with kinds of its own). On a phone, a list down the
 * screen, newest first; on a computer, a line left to right. Three zoom buttons. A tap on a day opens a card of that
 * day's things, each with Open; closing the card leaves the page where it was. Every point and bar carries its words
 * and dates, so nothing depends on colour.
 */
export function Timeline<K extends string>({ items, kindLabels, redKind, initialZoom = "months", today }: Props<K>) {
  // Words come from the reader's dictionary here, not as props: a server page cannot hand a client component functions.
  const { t, locale } = useI18n();
  const words = t.residents.timeline;
  const [zoom, setZoom] = useState<Zoom>(initialZoom);
  const [card, setCard] = useState<{ title: string; items: TimelineItem<K>[] } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { pressed, go } = usePressNav();
  // The summary shown while the pointer rests on a day, or the day has keyboard focus, on a computer (#rtmln t5).
  // Placed with fixed coordinates so the scrolling line does not clip it.
  const [peek, setPeek] = useState<{ date: string; list: TimelineItem<K>[]; x: number; y: number } | null>(null);
  const showPeek = (date: string, list: TimelineItem<K>[], el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setPeek({ date, list, x: Math.min(r.left, window.innerWidth - 304), y: r.bottom + 4 });
  };
  const analyteNames = t.bloodTests.cbc.analytes as Record<string, string>;
  const trim = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

  /** One thing's line, and for a blood test its saved summary and anything high or low (the ▲▼ marks, #redus). */
  const summaryOf = (it: TimelineItem<K>) => (
    <span className="flex flex-col gap-0.5">
      <span>
        <span className={`font-medium ${it.kind === redKind ? "text-danger" : ""}`}>{kindLabels[it.kind]}</span>
        {it.bar ? ` · ${words.from(formatDate(it.date, locale), it.end ? formatDate(it.end, locale) : words.stillOpen)}` : ""}
        {it.label ? ` · ${it.label}` : ""}
      </span>
      {it.flags !== undefined && (
        <>
          {it.summary && <span className="text-xs text-muted">{trim(it.summary, 160)}</span>}
          {it.flags.length > 0 ? (
            <span className="flex flex-col text-xs">
              {it.flags.map((fl, i) => (
                <span key={i} className="flex items-center gap-2">
                  <span className="font-semibold text-danger">{analyteNames[chartAnalyte(fl.analyte) as BloodAnalyte] ?? fl.printed ?? fl.analyte}</span>
                  <RangeMark flag={fl.flag} />
                </span>
              ))}
            </span>
          ) : it.hasValues ? (
            <span className="text-xs text-muted">{words.allInRange}</span>
          ) : (
            !it.summary && <span className="text-xs text-muted">{words.noSummary}</span>
          )}
        </>
      )}
    </span>
  );
  const opener = useRef<HTMLElement | null>(null);

  // The zoom lives in the address (replaceState), so coming back from an opened record lands on the same view.
  const choose = (z: Zoom) => {
    setZoom(z);
    const url = new URL(window.location.href);
    url.searchParams.set("zoom", z);
    window.history.replaceState(window.history.state, "", url);
  };

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (card && !d.open) d.showModal();
    if (!card && d.open) d.close();
  }, [card]);
  const openCard = (title: string, list: TimelineItem<K>[], el: HTMLElement) => {
    opener.current = el;
    setCard({ title, items: list });
  };
  const closeCard = () => {
    setCard(null);
    opener.current?.focus({ preventScroll: true });
  };

  const points = useMemo(() => items.filter((i) => !i.bar), [items]);
  const bars = useMemo(() => items.filter((i) => i.bar), [items]);

  const barText = (b: TimelineItem<K>) =>
    `${kindLabels[b.kind]}${b.label ? ` · ${b.label}` : ""} · ${words.from(formatDate(b.date, locale), b.end ? formatDate(b.end, locale) : words.stillOpen)}`;
  const barClass = (b: TimelineItem<K>) =>
    b.kind === redKind
      ? "border-danger bg-danger/10 text-danger"
      : "border-border bg-surface-hover text-foreground";

  /** Points grouped by day, newest day first. */
  const byDay = (list: TimelineItem<K>[]) => {
    const m = new Map<string, TimelineItem<K>[]>();
    for (const p of list) m.set(p.date, [...(m.get(p.date) ?? []), p]);
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  };

  /**
   * A day on the line. On a computer (desk) the pointer resting on it, or keyboard focus, shows its summary, and a click
   * (or Enter) opens the record when the day holds one thing; a day of several opens the card. On a phone there is no
   * hover, so a tap always opens the day's card (settled 2027-01-01). Escape hides the summary.
   */
  const dayButton = (date: string, list: TimelineItem<K>[], desk = false) => {
    const kinds = [...new Set(list.map((p) => kindLabels[p.kind]))];
    const peekId = `peek-${date}`;
    const openOne = () => {
      const it = list[0];
      if (it.external) window.open(it.href, "_blank", "noopener,noreferrer");
      else go(it.href, date);
    };
    return (
      <button
        key={date}
        type="button"
        data-day={date}
        data-pressed={pressed === date ? "" : undefined}
        aria-describedby={desk && peek?.date === date ? peekId : undefined}
        onMouseEnter={desk ? (e) => showPeek(date, list, e.currentTarget) : undefined}
        onMouseLeave={desk ? () => setPeek(null) : undefined}
        onFocus={desk ? (e) => showPeek(date, list, e.currentTarget) : undefined}
        onBlur={desk ? () => setPeek(null) : undefined}
        onKeyDown={desk ? (e) => { if (e.key === "Escape" && peek) { e.preventDefault(); setPeek(null); } } : undefined}
        onClick={(e) => {
          setPeek(null);
          if (desk && list.length === 1) openOne();
          else openCard(formatDate(date, locale), list, e.currentTarget);
        }}
        className="flex w-full flex-col items-start rounded-md border border-border bg-surface px-2 py-1 text-left text-xs hover:bg-surface-hover"
      >
        <span className="font-medium text-foreground">{formatDate(date, locale)}</span>
        <span className="text-muted">
          {list.length === 1 ? `${kindLabels[list[0].kind]}${list[0].label ? ` · ${list[0].label}` : ""}` : `${words.things(list.length)}: ${kinds.join(", ")}`}
        </span>
      </button>
    );
  };

  const barButton = (b: TimelineItem<K>, extra = "") => (
    <button
      key={b.id}
      type="button"
      onClick={(e) => openCard(kindLabels[b.kind], [b], e.currentTarget)}
      className={`rounded-md border px-2 py-1 text-left text-xs font-medium ${barClass(b)} ${extra}`}
    >
      {barText(b)}
    </button>
  );

  // Phone: rows down the screen, newest first. Years is a row per month (decision 2027-01-01); Months a row per week;
  // Weeks a row per day. A bar is listed in the row its stay began.
  const phoneUnit = zoom === "years" ? "month" : zoom === "months" ? "week" : "day";
  const phoneRows = useMemo(() => {
    const m = new Map<string, { points: TimelineItem<K>[]; bars: TimelineItem<K>[] }>();
    const row = (k: string) => m.get(k) ?? (m.set(k, { points: [], bars: [] }), m.get(k)!);
    for (const p of points) row(bucketOf(p.date, phoneUnit)).points.push(p);
    for (const b of bars) row(bucketOf(b.date, phoneUnit)).bars.push(b);
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [points, bars, phoneUnit]);

  // Computer: one column per year, month or week, oldest on the left, from the first thing to today (or the last thing).
  const deskUnit = zoom === "years" ? "year" : zoom === "months" ? "month" : "week";
  const columns = useMemo(() => {
    if (items.length === 0) return [];
    const dates = items.flatMap((i) => [i.date, ...(i.end ? [i.end] : [])]);
    const first = dates.reduce((a, b) => (a < b ? a : b));
    const last = [...dates, today].reduce((a, b) => (a > b ? a : b));
    const cols: string[] = [];
    for (let k = bucketOf(first, deskUnit), end = bucketOf(last, deskUnit); k <= end && cols.length < 600; k = nextBucket(k, deskUnit)) cols.push(k);
    return cols;
  }, [items, deskUnit, today]);
  const colIndex = (iso: string) => columns.indexOf(bucketOf(iso, deskUnit));

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={words.zoom} className="flex gap-2">
        {(["years", "months", "weeks"] as const).map((z) => (
          <button
            key={z}
            type="button"
            aria-pressed={zoom === z}
            onClick={() => choose(z)}
            className={`rounded-md border px-3 py-1 text-sm ${zoom === z ? "border-foreground bg-foreground text-background" : "border-border bg-surface text-foreground"}`}
          >
            {words[z]}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted">{words.empty}</p>
      ) : (
        <>
          {/* Phone */}
          <ol className="flex flex-col gap-3 md:hidden" data-layout="phone">
            {phoneRows.map(([key, row]) => (
              <li key={key} className="flex flex-col gap-1">
                <h2 className="text-sm font-semibold text-foreground">{bucketLabel(key, phoneUnit, locale)}</h2>
                {row.bars.map((b) => barButton(b, "w-full"))}
                {byDay(row.points).map(([date, list]) => dayButton(date, list))}
              </li>
            ))}
          </ol>

          {/* Computer */}
          <div className="hidden overflow-x-auto pb-2 md:block" data-layout="computer">
            <div
              className="grid gap-x-1 gap-y-2"
              style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(${deskUnit === "year" ? 12 : 9}rem, 1fr))` }}
            >
              {columns.map((key, i) => (
                <div key={key} style={{ gridColumn: i + 1, gridRow: 1 }} className="border-b-2 border-foreground/40 pb-1 text-xs font-semibold text-foreground">
                  {bucketLabel(key, deskUnit, locale)}
                </div>
              ))}
              {bars.map((b, r) => {
                const start = Math.max(0, colIndex(b.date));
                const endIso = b.end ?? today;
                const endCol = colIndex(endIso) < 0 ? columns.length - 1 : colIndex(endIso);
                return (
                  <div key={b.id} style={{ gridColumn: `${start + 1} / ${endCol + 2}`, gridRow: r + 2 }} className="flex">
                    {barButton(b, "w-full truncate")}
                  </div>
                );
              })}
              {columns.map((key, i) => {
                const inCol = points.filter((p) => bucketOf(p.date, deskUnit) === key && p.date <= bucketEnd(key, deskUnit));
                return (
                  <div key={`p-${key}`} style={{ gridColumn: i + 1, gridRow: bars.length + 2 }} className="flex flex-col gap-1">
                    {byDay(inCol).map(([date, list]) => dayButton(date, list, true))}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {peek && (
        <div
          id={`peek-${peek.date}`}
          role="tooltip"
          data-peek={peek.date}
          style={{ left: peek.x, top: peek.y }}
          className="pointer-events-none fixed z-20 flex w-72 flex-col gap-2 rounded-md border border-border bg-surface p-2 text-sm text-foreground shadow-lg"
        >
          <span className="text-xs font-semibold">{formatDate(peek.date, locale)}</span>
          {peek.list.map((it) => (
            <div key={it.id}>{summaryOf(it)}</div>
          ))}
        </div>
      )}

      <dialog
        ref={dialogRef}
        onClose={() => card && closeCard()}
        // A tap outside the card lands on the dialog itself (its backdrop), and closes it.
        onClick={(e) => { if (e.target === e.currentTarget) closeCard(); }}
        aria-label={card?.title}
        className="m-auto w-[min(28rem,92vw)] rounded-lg border border-border bg-surface p-4 text-foreground backdrop:bg-black/40"
      >
        {card && (
          <div className="flex flex-col gap-3">
            <h2 className="text-base font-semibold">{card.title}</h2>
            <ul className="flex flex-col gap-2">
              {card.items.map((it) => (
                <li key={it.id} className="flex items-center justify-between gap-3 border-b border-border pb-2 text-sm">
                  {summaryOf(it)}
                  {it.external ? (
                    <a href={it.href} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-md border border-border px-2 py-1 text-xs">
                      {words.open}
                    </a>
                  ) : (
                    <Link href={it.href} className="shrink-0 rounded-md border border-border px-2 py-1 text-xs">
                      {words.open}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <button type="button" onClick={closeCard} className="self-end rounded-md border border-border px-3 py-1 text-sm">
              {words.close}
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}
