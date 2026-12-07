// DEVELOPER FALLBACK. A shelter gets its own tags from the app: Enclosures → Kennel tags (/enclosures/tags), with no developer.
// READ-ONLY (#qr3dp): the kennel QR tag artwork for ONE shelter, one SVG per enclosure plus one plate sheet, and a list.
//
//   node scripts/kennel-tags.mjs --shelter <key|number> --out <folder> [--env test|uat|production] [--width 65] [--origin https://host] [--columns 4]
//
// Reads enclosures through the Management API (a SELECT; it writes nothing back and uses no service-role key). The tag link is
// <origin>/e/<short code> (migration 0470), the shorter form, so its modules are coarser. Default origin: the environment's PUBLIC_HOST,
// because /e/ is served from the public website (src/lib/tags/origin.ts). Files hold only enclosure names and codes, no people.
import { mkdirSync, writeFileSync } from "node:fs";
import * as fontkit from "fontkit";
import { join, resolve } from "node:path";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { readWranglerConfig } from "./lib/wrangler.mjs";
import { settleShelterRef } from "./lib/shelter-ref.mjs";
import { loadNameFont } from "./lib/kennel-font.mjs";
import { DEFAULT_CODE_MM, moduleArithmetic, outlineName, sheetSvg, tagFileName, tagSvg, tagsCsv, tagsFor, typingList } from "../src/lib/tags/kennel-tag.ts";

async function main() {
  const { name: envName, rest: args } = parseEnvArg(process.argv.slice(2));
  const val = (f, d = null) => { const i = args.indexOf(f); return i < 0 ? d : args[i + 1]; };
  const shelterRef = val("--shelter");
  const outArg = val("--out");
  const codeMm = Number(val("--width", DEFAULT_CODE_MM));
  const columns = Number(val("--columns", 4));
  if (!shelterRef || !outArg) { console.error("Usage: node scripts/kennel-tags.mjs --shelter <key|number> --out <folder> [--env ...] [--width 65] [--origin https://host] [--font file.ttf]"); return 2; }
  if (!(codeMm > 0 && codeMm <= 90)) { console.error("--width must be between 1 and 90 (mm); the plate is 100."); return 2; }

  const fontArg = val("--font");
  const font = fontArg ? fontkit.openSync(fontArg) : loadNameFont();
  const fontFile = fontArg ?? "Noto Sans Thai Regular (the app's)";
  const env = loadEnv(envName);
  const ref = projectRef(env);
  const q = async (sql) => {
    const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: sql }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(`database ${res.status}: ${body.message ?? JSON.stringify(body)}`);
    return body;
  };

  console.log(`Database: ${envName} (project ${ref}).`);
  const settled = await settleShelterRef({ q, ref: shelterRef, apply: false });
  if (settled.error) { console.error(settled.error); return settled.code; }
  const { shelter } = settled;

  const host = readWranglerConfig().env?.[envName]?.vars?.PUBLIC_HOST;
  const origin = (val("--origin") ?? (host ? `https://${host}` : "")).replace(/\/+$/, "");
  if (!origin) { console.error("No PUBLIC_HOST for this environment: pass --origin https://host"); return 2; }

  const rows = await q(
    `select e.name, e.short_code from public.enclosures e join public.zones z on z.id = e.zone_id
     where e.shelter_id = '${shelter.id}'::uuid and z.name <> 'Lifecycle' order by e.short_code`,
  );
  const tags = tagsFor(rows, origin);

  const out = resolve(outArg);
  mkdirSync(out, { recursive: true });
  let worst = null;
  for (const t of tags) {
    writeFileSync(join(out, tagFileName(t)), tagSvg(t, codeMm, font));
    if (!worst || t.name.length > worst.name.length) worst = t;
  }
  writeFileSync(join(out, "sheet.svg"), sheetSvg(tags, { codeMm, columns, font }));
  writeFileSync(join(out, "tags.csv"), tagsCsv(tags));
  writeFileSync(join(out, "typing-list.txt"), typingList(tags, { origin, shelterName: shelter.name ?? "" }));

  console.log(`Wrote ${tags.length} tags, sheet.svg, tags.csv and typing-list.txt to ${out}. Name outlined from ${fontFile}.`);
  if (worst) {
    const a = moduleArithmetic(worst.link, codeMm);
    console.log(`Code for ${worst.link}: ${a.modules}x${a.modules} modules, ${a.mmPerModule.toFixed(2)} mm per module at ${codeMm} mm,`);
    console.log(`  read distance about ${(a.readDistanceMm / 1000).toFixed(2)} m at 10x the code width (rule of thumb, UNVERIFIED: check on a real phone).`);
    console.log(`Longest name: "${worst.name}" (${worst.name.length} characters).`);
  }
  const tooLong = tags.filter((t) => !outlineName(font, t.name, { cx: 50, y: 18 }).fits);
  console.log(tooLong.length ? `Names that do not fit above the rule at 6 mm: ${tooLong.map((t) => `${t.code} "${t.name}"`).join(", ")}` : "Every name fits above the rule.");
  return 0;
}

main().then(exitWith, async (e) => { console.error(e.message ?? e); await exitWith(1); });
