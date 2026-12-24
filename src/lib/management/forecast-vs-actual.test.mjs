import test from "node:test";
import assert from "node:assert/strict";
import { forecastVsActual, vsActualWindow } from "./forecast-vs-actual.ts";

const row = (category, month, amount) => ({ category, month, amount, basis: "priced", missing_prices: 0 });

test("the window is the six complete months before this one", () => {
  assert.deepEqual(vsActualWindow("2026-12-24"), { from: "2026-06-01", to: "2026-11-30" });
});

test("a month with a forecast and actuals shows the difference", () => {
  const r = forecastVsActual([row("food", "2026-10-01", "1000"), row("clinic", "2026-10-01", 500)], [{ bill_date: "2026-10-03", amount: "900" }, { bill_date: "2026-10-20", amount: 800 }], { from: "2026-10-01", to: "2026-10-31" });
  assert.deepEqual(r, [{ month: "2026-10-01", forecast: 1500, actual: 1700, difference: 200 }]);
});

test("a month with actuals and no forecast has no difference", () => {
  const r = forecastVsActual([], [{ bill_date: "2026-09-10", amount: 300 }], { from: "2026-09-01", to: "2026-09-30" });
  assert.deepEqual(r, [{ month: "2026-09-01", forecast: null, actual: 300, difference: null }]);
});

test("a month the forecast leaves out (all zero, e.g. only owner-supplied courses) is not a forecast of zero", () => {
  const r = forecastVsActual([row("medication", "2026-08-01", 0)], [{ bill_date: "2026-08-05", amount: 120 }], { from: "2026-08-01", to: "2026-08-31" });
  assert.deepEqual(r, [{ month: "2026-08-01", forecast: null, actual: 120, difference: null }]);
});
