import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { totalsByAnimal, vetRange } from "./vet-costs.ts";

const line = (id, r, amount) => ({ lineId: id, residentId: r, animal: r, date: "2026-01-01", clinic: "", visitDate: "", amount });

test("totals add per animal, count visits once, biggest first", () => {
  const visit = { a: "v1", b: "v1", c: "v2", d: "v3" };
  const out = totalsByAnimal([line("a", "Rex", 100.1), line("b", "Rex", 200.2), line("c", "Rex", 1), line("d", "Mia", 500)], (l) => visit[l.lineId]);
  assert.deepEqual(out.map((o) => [o.animal, o.visits, o.lines, o.total]), [["Mia", 1, 1, 500], ["Rex", 2, 3, 301.3]]);
});

test("range: bad or reversed input falls back safely", () => {
  assert.deepEqual(vetRange(undefined, undefined, "2026-12-18"), { from: "2026-01-01", to: "2026-12-18" });
  assert.deepEqual(vetRange("2026-05-01", "2026-02-01", "2026-12-18"), { from: "2026-02-01", to: "2026-05-01" });
  assert.deepEqual(vetRange("x", "y", "2026-12-18").to, "2026-12-18");
});

test("the loader reads only lines naming a visit, skips voided bills, and the page asks bills.all", () => {
  const lib = readFileSync(new URL("./vet-costs.ts", import.meta.url), "utf8");
  assert.match(lib, /\.not\("clinic_visit_id", "is", null\)/);
  assert.match(lib, /\.is\("bills\.voided_at", null\)/);
  const page = readFileSync(new URL("../../app/bills/vet-costs/page.tsx", import.meta.url), "utf8");
  const route = readFileSync(new URL("../../app/bills/vet-costs/export/route.ts", import.meta.url), "utf8");
  assert.match(page, /requirePermission\("bills\.all"\)/);
  assert.match(route, /"bills\.all"/);
});
