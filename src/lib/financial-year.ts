/**
 * A financial year (#ainav t6). `fy=<year>` is the year the financial year STARTS in: start month 1 gives 1 Jan to 31 Dec of that year;
 * start month 7 (Australia) gives 1 Jul <year> to 30 Jun <year+1>. The start month is the shelter's country's (`shelter_fy_start_month()`, 0629).
 */
export function financialYearRange(year: number, startMonth: number): { from: string; to: string } {
  const m = Number.isInteger(startMonth) && startMonth >= 1 && startMonth <= 12 ? startMonth : 1;
  const p = (n: number) => String(n).padStart(2, "0");
  const from = `${year}-${p(m)}-01`;
  if (m === 1) return { from, to: `${year}-12-31` };
  const endYear = year + 1;
  const endMonth = m - 1;
  const last = new Date(Date.UTC(endYear, endMonth, 0)).getUTCDate();
  return { from, to: `${endYear}-${p(endMonth)}-${p(last)}` };
}

/** The range a not-on-Drive queue is asked for: explicit from/to win, then fy, else none (today's behaviour: every date). */
export function queueRange(sp: { from?: unknown; to?: unknown; fy?: unknown }, startMonth: number): { from: string | null; to: string | null } {
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const fy = typeof sp.fy === "string" && /^\d{4}$/.test(sp.fy) ? financialYearRange(Number(sp.fy), startMonth) : null;
  return {
    from: typeof sp.from === "string" && ISO.test(sp.from) ? sp.from : fy?.from ?? null,
    to: typeof sp.to === "string" && ISO.test(sp.to) ? sp.to : fy?.to ?? null,
  };
}
