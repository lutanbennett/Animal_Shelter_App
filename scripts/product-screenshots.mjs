// Re-captures the three screenshots the product site shows on /platform/features/residents (#shwpr), into
// src/app/platform/features/[slug]/screens/. Run it whenever the residents list or a resident record changes, so the public page never shows a stale screen.
//
//   1. node scripts/product-screenshots.mjs --seed        make (or repair) the invented demo shelter in the DEV database
//   2. DEV_SHELTER_ID=<id --seed prints> npm run dev -- --port 3010     (next dev sends that shelter; it chooses the shelter, not the login)
//   3. node scripts/product-screenshots.mjs --port 3010   sign in as the demo shelter's own admin and capture
//   4. node scripts/product-screenshots.mjs --remove      delete the demo shelter's rows (optional)
//
// THE DATA RULE (the reason this is a script and not three hand-taken pictures): these images go on a PUBLIC page, so they must
// hold no real animal, person, donor or shelter. Everything shown comes from an invented shelter made here ("Sunrise Paws
// (demo)", residents named after kitchen things), the capture is cropped to the page body so no shelter name, account email or
// tab title is in frame, and the list is the demo shelter's own, so no other row can scroll into view. READ every image after a run.
// Dev only: it refuses any project but the dev ref, like scripts/dev-fixtures.mjs.
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { runMain } from "./lib/exit.mjs";

const root = process.cwd();
const { loadEnv, projectRef } = await import(pathToFileURL(join(root, "scripts/lib/env.mjs")).href);
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const val = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const KEY = "product-screens-demo";
const OUT = join(root, "src", "app", "platform", "features", "[slug]", "screens");
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };

const DEMO = [
  ["D-0001", "Biscuit", "Dog", "Soi dog", "Male", 3, "A gentle, food-loving boy who greets every visitor with a wagging tail.", "Waits at the gate for the morning walk", "Golden"],
  ["D-0002", "Mango", "Dog", "Mixed breed", "Female", 5, "Calm and affectionate. Sits beside the volunteers while they work.", "Happiest with a lap and a quiet corner", "Tan"],
  ["C-0001", "Pepper", "Cat", "Domestic shorthair", "Female", 2, "Curious, playful and always first to the food bowl.", "Chases anything that rolls", "Grey tabby"],
  ["D-0003", "Olive", "Dog", "Mixed breed", "Female", 1, "A young, bouncy girl still learning her manners.", "Needs a home with a garden", "Black"],
  ["C-0002", "Noodle", "Cat", "Domestic longhair", "Male", 7, "A relaxed senior who sleeps in the sunniest spot he can find.", "Purrs the moment you sit down", "Cream"],
  ["D-0004", "Ginger", "Dog", "Mixed breed", "Male", 4, "Strong, loyal and brilliant on a lead.", "Loves the river walk", "Ginger"],
];

async function main() {
  const env = loadEnv("test");
  const ref = projectRef(env);
  if (ref !== "qxkmhwybjggxvsfxsxbd") throw new Error(`refusing: ${ref} is not the dev project`);
  const sql = async (query) => {
    const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`SQL failed (${res.status}): ${text}`);
    return text ? JSON.parse(text) : [];
  };
  const lit = (s) => (s == null ? "null" : `'${String(s).replace(/'/g, "''")}'`);

  if (has("--remove")) {
    await sql(`delete from residents where shelter_id = (select id from shelters where key = ${lit(KEY)}); delete from shelters where key = ${lit(KEY)};`);
    console.log("removed the demo shelter and its residents");
    return;
  }

  if (has("--seed") || !(await sql(`select 1 from shelters where key = ${lit(KEY)}`)).length) {
    await sql(`insert into shelters (key, name, shelter_number) select ${lit(KEY)}, 'Sunrise Paws (demo)', (select max(shelter_number) + 1 from shelters)
               where not exists (select 1 from shelters where key = ${lit(KEY)})`);
    for (const [code, name, species, breed, sex, age, bio, hook, colour] of DEMO) {
      await sql(`insert into residents (shelter_id, resident_code, name, species, breed, sex, estimated_age_years, intake_date, bio, hook_line, colour, size)
                 select s.id, ${lit(code)}, ${lit(name)}, ${lit(species)}, ${lit(breed)}, ${lit(sex)}, ${age}, current_date - 120, ${lit(bio)}, ${lit(hook)}, ${lit(colour)}, 'Medium'
                 from shelters s where s.key = ${lit(KEY)}
                 and not exists (select 1 from residents r where r.shelter_id = s.id and r.resident_code = ${lit(code)})`);
    }
  }
  const [shelter] = await sql(`select id from shelters where key = ${lit(KEY)}`);
  console.log(`demo shelter ${KEY}: DEV_SHELTER_ID=${shelter.id}`);
  if (has("--seed")) return;

  const port = val("--port", "3010");
  const base = `http://localhost:${port}`;
  const { signedInPage } = await import(pathToFileURL(join(root, "scripts/lib/driven-session.mjs")).href);
  const { browser, context, page } = await signedInPage({ args: ["admin", "--shelter", KEY, "--port", port], base, viewport: DESKTOP });
  try {
    await mkdir(OUT, { recursive: true });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    // Only the page body is kept: the header carries the shelter's name and the signed-in email, and the browser tab its title.
    const shoot = async (file, locator, maxH = 5000) => {
      await page.waitForTimeout(1500);
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      const box = await locator.boundingBox();
      await page.screenshot({ path: join(OUT, file), fullPage: true, clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, maxH) } });
      console.log("wrote src/app/platform/features/[slug]/screens/" + file);
    };
    await page.goto(`${base}/residents`);
    await page.waitForSelector("main table, main ul, main li", { timeout: 30000 });
    await shoot("residents-list.png", page.locator("main").first());
    await page.getByText("Biscuit", { exact: true }).first().click();
    await page.waitForURL(/\/residents\/[0-9a-f-]{36}/, { timeout: 30000 });
    const recordUrl = page.url();
    await shoot("resident-record.png", page.locator("main").first(), 830);
    await page.setViewportSize(PHONE);
    await page.goto(recordUrl);
    await shoot("resident-record-phone.png", page.locator("main").first(), 1250);
  } finally {
    await browser.close();
  }
}

await runMain(main);
