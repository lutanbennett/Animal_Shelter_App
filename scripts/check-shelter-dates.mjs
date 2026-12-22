#!/usr/bin/env node
// exit-ok: the one network read (the shelter's zone, below) finishes before the end; the end sets process.exitCode instead of calling process.exit
/**
 * Pins the three things the 2026-10-03 staff dry run (F-02, F-03, F-04) found
 * wrong, at the hour they went wrong rather than at noon:
 *
 *   F-02  a chip typed into "Scan a chip" is recognised (chipFromSearch)
 *   F-03  "in the future" is judged on the shelter's calendar day, Asia/Bangkok,
 *         not on UTC — so 01:00 on 3 Oct accepts 3 Oct (isFutureDate)
 *   F-04  a placement can follow another on the same shelter day, including
 *         the intake's own 00:00 UTC stamp, which is 07:00 in Bangkok
 *         (placementStartAfter)
 *
 * It also fails if a server action goes back to comparing a date-only value,
 * parsed as UTC midnight, against Date.now() — the exact shape of F-03.
 *
 * Runs under several process time zones: the answer must not depend on the
 * server's clock zone, only on the instant and the shelter's zone.
 *
 *   node scripts/check-shelter-dates.mjs
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { register } from "node:module";
import { join } from "node:path";

// The sources import "@/lib/…" and leave off the extension, as Next resolves
// them; Node needs both spelled out, so teach it just enough to load them.
const srcUrl = new URL("../src/", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`
      const src = ${JSON.stringify(srcUrl)};
      export async function resolve(specifier, context, next) {
        if (specifier.startsWith("@/")) specifier = src + specifier.slice(2);
        const local = specifier.startsWith("file:") || specifier.startsWith(".");
        if (local && !/[.][cm]?[jt]s$/.test(specifier)) specifier += ".ts";
        return next(specifier, context);
      }`),
  import.meta.url,
);

const { chipFromSearch } = await import("../src/lib/residents/microchip.ts");
const { isFutureDate, placementStartAfter, placementStartDate } = await import(
  "../src/lib/placements/dates.ts"
);

const { suggestRound, shelterHour } = await import("../src/lib/rounds/suggest.ts");

let failed = 0;
function check(label, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
}

// F-02 — the chip the dry run recorded, in the shapes a reader or a person types.
const CHIP = "900263000394001";
check("chip: bare digits", chipFromSearch(CHIP), CHIP);
check("chip: grouped with spaces", chipFromSearch("900 263 000 394 001"), CHIP);
check("chip: grouped with dashes", chipFromSearch("900-263-000-394-001"), CHIP);
check("chip: padded", chipFromSearch(` ${CHIP} `), CHIP);
check("chip: 14 digits is not a chip", chipFromSearch("90026300039400"), null);
check("chip: 16 digits is not a chip", chipFromSearch(`${CHIP}1`), null);
check("chip: a resident ID is not a chip", chipFromSearch("R-0394"), null);
check("chip: a name is not a chip", chipFromSearch("Mae Wang"), null);
check("chip: letters among digits are not a chip", chipFromSearch("9002630003940d1"), null);
check("chip: empty", chipFromSearch(""), null);

for (const tz of ["UTC", "Asia/Bangkok", "America/Los_Angeles", "Pacific/Kiritimati"]) {
  process.env.TZ = tz;
  const at = (iso) => new Date(iso);
  const t = (label) => `[${tz}] ${label}`;

  // F-03 — 01:00 on 3 Oct in Bangkok is 18:00 on 2 Oct in UTC.
  const early = at("2026-10-02T18:00:00Z");
  check(t("01:00 ICT 3 Oct accepts 3 Oct"), isFutureDate("2026-10-03", early), false);
  check(t("01:00 ICT 3 Oct accepts 2 Oct"), isFutureDate("2026-10-02", early), false);
  check(t("01:00 ICT 3 Oct refuses 4 Oct"), isFutureDate("2026-10-04", early), true);
  // The last second before Bangkok midnight, and the first after it.
  check(t("23:59:59 ICT 2 Oct refuses 3 Oct"), isFutureDate("2026-10-03", at("2026-10-02T16:59:59Z")), true);
  check(t("00:00:00 ICT 3 Oct accepts 3 Oct"), isFutureDate("2026-10-03", at("2026-10-02T17:00:00Z")), false);
  check(t("noon ICT 3 Oct accepts 3 Oct"), isFutureDate("2026-10-03", at("2026-10-03T05:00:00Z")), false);

  // F-04 — the intake stamps its placement `p_intake_date::timestamptz`: 00:00 UTC.
  const intake = "2026-10-03T00:00:00+00:00";
  check(
    t("move on the intake day at 01:00 ICT follows the intake"),
    placementStartAfter("2026-10-03", early, intake),
    "2026-10-03T00:00:01.000Z",
  );
  check(
    t("move on the intake day at 10:00 ICT is stamped now"),
    placementStartAfter("2026-10-03", at("2026-10-03T03:00:00Z"), intake),
    "2026-10-03T03:00:00.000Z",
  );
  check(
    t("move dated the day before the intake is refused"),
    placementStartAfter("2026-10-02", at("2026-10-03T03:00:00Z"), intake),
    null,
  );
  // Two back-dated changes on one day both land on T12:00Z; end_date > start_date forbids a tie.
  const backdated = "2026-10-01T12:00:00+00:00";
  check(
    t("second back-dated change on one day does not tie"),
    placementStartAfter("2026-10-01", at("2026-10-03T03:00:00Z"), backdated),
    "2026-10-01T12:00:01.000Z",
  );
  check(
    t("a later day is untouched"),
    placementStartAfter("2026-10-02", at("2026-10-03T03:00:00Z"), backdated),
    placementStartDate("2026-10-02", at("2026-10-03T03:00:00Z")),
  );
  // The previous placement began at 01:30 ICT on 3 Oct: 2 Oct is the day before it.
  check(
    t("previous start's day is read in Bangkok, not UTC"),
    placementStartAfter("2026-10-02", at("2026-10-03T03:00:00Z"), "2026-10-02T18:30:00+00:00"),
    null,
  );
}

// Rounds (0137): the clock only suggests, on the shelter's clock. Both sides of each edge
// (Bangkok is UTC+7: 10:59 ICT = 03:59Z, 11:00 = 04:00Z, 15:59 = 08:59Z, 16:00 = 09:00Z), the 00:00
// and 06:59 ICT ends where UTC is still yesterday, and 23:59, under every process zone.
for (const tz of ["UTC", "Asia/Bangkok", "America/Los_Angeles", "Pacific/Kiritimati"]) {
  process.env.TZ = tz;
  const edges = [
    ["2026-10-02T17:00:00Z", 0, "morning", "morning"], // 00:00 ICT 3 Oct, UTC still 2 Oct
    ["2026-10-02T23:59:59Z", 6, "morning", "morning"], // 06:59:59 ICT
    ["2026-10-03T03:59:59Z", 10, "morning", "morning"], // 10:59:59 ICT
    ["2026-10-03T04:00:00Z", 11, "lunch", "evening"], // 11:00:00 ICT
    ["2026-10-03T08:59:59Z", 15, "lunch", "evening"], // 15:59:59 ICT
    ["2026-10-03T09:00:00Z", 16, "evening", "evening"], // 16:00:00 ICT
    ["2026-10-03T14:59:59Z", 21, "evening", "evening"], // 21:59:59 ICT, last second before medication night
    ["2026-10-03T15:00:00Z", 22, "night", "evening"], // 22:00:00 ICT, medication night begins
    ["2026-10-03T16:59:59Z", 23, "night", "evening"], // 23:59:59 ICT
  ];
  for (const [iso, hour, med, food] of edges) {
    const at = new Date(iso);
    check(`[${tz}] ${iso} is ${hour}h at the shelter`, shelterHour(at), hour);
    check(`[${tz}] ${iso} suggests ${med} for medication`, suggestRound("medication", at), med);
    check(`[${tz}] ${iso} suggests ${food} for food`, suggestRound("food", at), food);
  }
}

// F-03's shape: a "YYYY-MM-DD" string is UTC midnight when parsed by Date, so
// comparing it with Date.now() is wrong for seven hours of every Bangkok day.
const root = new URL("../src", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const offenders = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(ts|tsx)$/.test(name)) {
      readFileSync(path, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/\.getTime\(\)\s*>\s*Date\.now\(\)/.test(line)) offenders.push(`${path}:${i + 1}`);
        });
    }
  }
})(decodeURIComponent(root));
check("no date-only value is compared with Date.now()", offenders, []);

// #regst t5: the shelter's zone is said in ONE place. A new "+07:00", "Asia/Bangkok" or seven-hour sum
// in src fails the build. Allowed: format.ts (the one fallback-zone constant), tests, and comments. region.ts no
// longer names a zone: its fallback IS format.ts's constant (#regst t8). Everything else asks a format.ts helper.
const zoneOffenders = [];
const ZONE_ALLOWED = new Set(["lib/format.ts"]);
const ZONE_PATTERN = /\+07:00|Asia\/Bangkok|\b7\s*\*\s*(60\s*\*\s*60|3600|3_600|3600_000)\b|\b25_?200_?000\b/;
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) {
      const rel = path.replace(/\\/g, "/").split("/src/")[1];
      if (ZONE_ALLOWED.has(rel)) continue;
      readFileSync(path, "utf8")
        .split("\n")
        .forEach((line, i) => {
          const code = line.trim();
          if (code.startsWith("//") || code.startsWith("*") || code.startsWith("/*")) return;
          if (ZONE_PATTERN.test(line)) zoneOffenders.push(`${rel}:${i + 1}`);
        });
    }
  }
})(decodeURIComponent(root));
check("no fixed Thai offset, Asia/Bangkok or seven-hour sum outside format.ts", zoneOffenders, []);

// process.exit is safe here: this script makes no network call, so the libuv crash in scripts/lib/exit.mjs cannot happen.
// #regst t8: the setting is READ, not assumed. A shelter on another zone gets its own calendar day from every helper the
// app now hands the zone to, and the fallback is the one constant.
{
  const { FALLBACK_REGION } = await import("../src/lib/region.ts");
  const { SHELTER_TIME_ZONE, todayIso: today2 } = await import("../src/lib/format.ts");
  const { parseDate, isoLocal } = await import("../src/lib/assistant/text.ts");
  const { isMorningIn } = await import("../worker/morning.mjs");
  check("region fallback zone is the format.ts constant", FALLBACK_REGION.timeZone, SHELTER_TIME_ZONE);
  // 2026-12-20 18:30 UTC: already the 21st in Bangkok and Sydney, still the 20th in London and New York.
  const at = new Date("2026-12-20T18:30:00Z");
  check("todayIso reads the zone it is given (Sydney)", today2(at, "Australia/Sydney"), "2026-12-21");
  check("todayIso reads the zone it is given (New York)", today2(at, "America/New_York"), "2026-12-20");
  check("the assistant's 'tomorrow' follows the shelter's zone", parseDate("see you tomorrow", at, "America/New_York"), "2026-12-21");
  check("the assistant's 'tomorrow' in Bangkok", parseDate("see you tomorrow", at, "Asia/Bangkok"), "2026-12-22");
  check("isoLocal takes the zone", isoLocal(at, "Europe/London"), "2026-12-20");
  check("the worker's morning: 02:07 UTC is nine in Bangkok", isMorningIn("Asia/Bangkok", Date.UTC(2026, 11, 22, 2, 7)), true);
  check("the worker's morning: 02:07 UTC is not nine in London", isMorningIn("Europe/London", Date.UTC(2026, 11, 22, 2, 7)), false);
  check("the worker's morning: 09:00 UTC is nine in London (winter)", isMorningIn("Europe/London", Date.UTC(2026, 11, 22, 9, 0)), true);
  check("the worker's morning: 09:15 is past the tick", isMorningIn("Europe/London", Date.UTC(2026, 11, 22, 9, 15)), false);
  check("the worker's morning: an unknown zone is never due", isMorningIn("Not/AZone", Date.UTC(2026, 11, 22, 9, 0)), false);
}
// #regst t9: the guard learns the SETTING. When the dev database is reachable, read the zone THE SHELTER is set to and assert the
// helpers give that shelter its own calendar day, instead of only the fixed zones above. Skipped, loudly, when there is no access
// (a CI run without the token), never silently passed.
{
  const { loadEnv, projectRef } = await import("./lib/env.mjs");
  const { scriptShelterId } = await import("./lib/shelter-env.mjs");
  const { SHELTER_TIME_ZONE, todayIso: today3, shelterDayOf } = await import("../src/lib/format.ts");
  let zone = null;
  try {
    const env = loadEnv("test");
    const id = scriptShelterId(env, "test");
    if (id && env.SUPABASE_ACCESS_TOKEN) {
      const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ query: `select time_zone from public.shelters where id = '${id}'` }),
      });
      if (res.ok) zone = (await res.json())[0]?.time_zone ?? null;
    }
  } catch { /* no access: reported below */ }
  if (!zone) {
    console.log("note: the shelter's configured zone was not read (no dev access here); the fixed-zone checks above still ran.");
  } else {
    const instants = ["2026-12-20T18:30:00Z", "2026-06-30T23:59:59Z", "2026-10-02T17:00:00Z"];
    for (const iso of instants) {
      const want = new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date(iso));
      check(`the shelter's own zone (${zone}): todayIso at ${iso}`, today3(new Date(iso), zone), want);
      check(`the shelter's own zone (${zone}): shelterDayOf at ${iso}`, shelterDayOf(iso, zone), want);
    }
    console.log(`the shelter is set to ${zone}${zone === SHELTER_TIME_ZONE ? " (the same as the fallback)" : ""}`);
  }
}
if (failed) {
  console.error(`\n${failed} check(s) failed.`);
  process.exitCode = 1;
} else {
  console.log("\nAll checks passed.");
}
