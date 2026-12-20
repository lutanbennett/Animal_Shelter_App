/**
 * The assistant's own daily limit, so a hosted model can never cost money
 * (docs/decisions/2026-12-20-assistant-on-cloudflare.md).
 *
 * Cloudflare's free plan refuses a call past 10,000 neurons a day and does not charge for it; the paid plan
 * does charge. This is the belt to that braces: the assistant stops asking at ASSISTANT_LLM_DAILY_NEURONS,
 * which is set below the allowance so the translations (same account) keep theirs.
 *
 * Unset = no limit, exactly as before (a model on the shelter's own machine costs nothing per call).
 * Neurons are worked out from tokens at the published per-million rates, which are settings too, so a
 * different model or price is a settings change.
 */
/** The process environment, or any object with these keys (ASSISTANT_LLM_DAILY_NEURONS, ..._NEURONS_IN_PER_M, ..._NEURONS_OUT_PER_M). */
export type SpendEnv = Record<string, string | undefined>;

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return v !== undefined && v.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : fallback;
};

/** The day's budget in neurons, or null when no limit is configured. */
export function dailyBudget(env: SpendEnv): number | null {
  const raw = env.ASSISTANT_LLM_DAILY_NEURONS;
  if (raw === undefined || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** The service's own reported neurons when there are some, else the worked-out figure from tokens. */
export function spendOf(u: { inputTokens?: number; outputTokens?: number; neurons?: number }, env: SpendEnv = process.env): number {
  if (typeof u.neurons === "number" && Number.isFinite(u.neurons) && u.neurons > 0) return u.neurons;
  return neuronsOf({ inputTokens: u.inputTokens ?? 0, outputTokens: u.outputTokens ?? 0 }, env);
}

export function neuronsOf(usage: { inputTokens: number; outputTokens: number }, env: SpendEnv): number {
  const inRate = num(env.ASSISTANT_LLM_NEURONS_IN_PER_M, 5500);
  const outRate = num(env.ASSISTANT_LLM_NEURONS_OUT_PER_M, 36400);
  return (usage.inputTokens * inRate + usage.outputTokens * outRate) / 1_000_000;
}

/** Cloudflare's day turns over at 00:00 UTC, so does ours. */
export function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}
export function startOfUtcDay(now: number): number {
  return Date.parse(`${utcDay(now)}T00:00:00Z`);
}
export function nextUtcMidnight(now: number): number {
  return startOfUtcDay(now) + 86_400_000;
}

// What this server instance has spent today. One instance does not see another's, so the caller also
// reads the day's audit rows and takes the larger of the two.
let tally = { day: "", neurons: 0 };
export function spentHere(now: number): number {
  return tally.day === utcDay(now) ? tally.neurons : 0;
}
export function recordSpend(neurons: number, now: number): void {
  const day = utcDay(now);
  tally = tally.day === day ? { day, neurons: tally.neurons + neurons } : { day, neurons };
}

/** True when asking again would cross the budget. Always false with no budget set. */
export function overBudget(env: SpendEnv, spentNeurons: number): boolean {
  const budget = dailyBudget(env);
  return budget !== null && spentNeurons >= budget;
}
