#!/usr/bin/env node
// exit-ok: ends with exitWith
// Count how far the bills load has got on production, for the panel at the top of the backlog page.
//
//   node scripts/bills-tally.mjs          reads production (read only), writes .local/bills-tally.json, prints the counts
//   node scripts/gen-backlog.mjs . .local/backlog.html          then draws them
//
// Run both from the main checkout: it alone holds the production settings and the private lists. The list of what is still to load is
// .local/bills-tally-list-FINANCIAL-DATA.json: { photosCsv, stillToLoad: [{ bill, why, loaded }], extraReceipts: [], writtenOff: [] }.
// Set "loaded": true there when a held-back bill goes in with no photo of its own; one with a photo is seen by itself.
// When the loading is finished, delete .local/bills-tally.json and the panel goes.
import { readFileSync, writeFileSync } from "node:fs";
import { loadEnv, projectRef } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId, requireShelter } from "./lib/shelter-env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { parseCsv } from "./lib/bill-photo-match.mjs";
import { computeTally } from "./lib/bills-tally.mjs";

const at = (p) => new URL(`../.local/${p}`, import.meta.url);
try {
  const list = JSON.parse(readFileSync(at("bills-tally-list-FINANCIAL-DATA.json"), "utf8"));
  const [head, ...rows] = parseCsv(readFileSync(at(list.photosCsv), "utf8").replace(/^\uFEFF/, ""));
  const photoCol = head.indexOf("photo"), billCol = head.indexOf("bill no");
  if (photoCol < 0 || billCol < 0) throw new Error("The photo list has no photo or bill no column.");
  const photos = rows.filter((r) => r[photoCol]).map((r) => ({ photo: r[photoCol], billNo: r[billCol] }));

  const env = loadEnv("production");
  const wrong = wrongDatabase("production", env.NEXT_PUBLIC_SUPABASE_URL);
  if (wrong) throw new Error(wrong);
  await requireShelter(env, "production");
  const shelter = scriptShelterId(env, "production");
  if (!/^[0-9a-f-]{36}$/i.test(shelter)) throw new Error("The shelter id is not an id.");
  const read = async (sql) => {
    const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: `begin read only; ${sql}; rollback;` }),
    });
    const body = await res.json();
    if (!res.ok || !Array.isArray(body)) throw new Error(body?.message ?? `The database answered ${res.status}.`);
    return body;
  };
  const [bills, files] = await Promise.all([
    read(`select id from public.bills where shelter_id = '${shelter}' and voided_at is null`),
    read(`select owner_id, purpose::text as purpose, file_name from public.attachments where shelter_id = '${shelter}' and owner_type::text = 'bill'`),
  ]);
  if (!bills.length) throw new Error("Production answered with no bills at all, so nothing was written.");
  const asOf = new Date().toLocaleString("en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const tally = { asOf, ...computeTally({ bills, files, photos, stillToLoad: list.stillToLoad, extra: list.extraReceipts, writtenOff: list.writtenOff }) };
  writeFileSync(at("bills-tally.json"), JSON.stringify(tally, null, 1) + "\n");
  console.log(JSON.stringify(tally));
  await exitWith(0);
} catch (e) {
  console.error(`bills-tally: ${e.message}`);
  await exitWith(1);
}
