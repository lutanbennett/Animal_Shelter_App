// Records the welcome video (#wlcme t3) from the real app on DEV, against an invented shelter, following
// docs/onboarding/welcome-video-script.md. Run it again whenever a screen changes. docs/decisions/2026-12-28-welcome-video-recording.md
//
//   1. node scripts/welcome-video.mjs --seed            make the invented shelter in the DEV database and print its id
//   2. DEV_SHELTER_ID=<that id> npm run dev -- --port 3010
//   3. node scripts/welcome-video.mjs --port 3010       reset the shelter, sign in, record
//
// The invented shelter stays in the dev database for the next run; each run empties what the last one made.
//
// Options: --out <folder> (default: "CooperJaidee welcome video" on the Desktop), --stills <folder> (a picture at each caption).
//
// Output: welcome-video.mp4 and welcome-video.{en,th}.vtt. The video and the two caption
// files are also written to public/onboarding/, which the app plays: commit them (about 13 MB of history each time). The captions, the scene order and each scene's length are read from the
// script file, so the words are edited in one place.
//
// How it records, with no download and no new dependency: playwright-core's own recorder needs an ffmpeg fetched from
// Playwright's servers. Instead the app page's frames come over Chrome's screencast (playwright-core's CDP session) and a
// second page draws them on a canvas that Chrome's built-in MediaRecorder encodes. Needs installed Google Chrome or Edge.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { runMain } from "./lib/exit.mjs";

const root = process.cwd();
const { loadEnv, projectRef } = await import(pathToFileURL(join(root, "scripts/lib/env.mjs")).href);
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const val = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const KEY = "green-field-demo";
const SHELTER = "Green Field Animal Home";
const SAMPLE = "sample.person@example.com";
const ROLE = "Helpers";
const SIZE = { width: 1280, height: 720 };
// The screens take their own time to load and be pressed, so captions are held for a little less than the script's scene lengths.
const PACE = 0.8;
const SCRIPT = join(root, "docs", "onboarding", "welcome-video-script.md");

/** Scenes as [{seconds, rows: [{en, th}]}], from the script's "## Scene n: … (about N seconds)" tables. */
function readScript(md) {
  return md.split(/^## Scene /m).slice(1).map((block) => {
    const seconds = Number(block.match(/\(about (\d+) seconds\)/)?.[1]);
    const rows = block.split(/^## /m)[0].split(/\r?\n/).filter((l) => l.startsWith("|") && !/^\|\s*(English|-)/.test(l)).map((l) => {
      const [en, th] = l.split("|").slice(1, 3).map((s) => s.replaceAll("**", "").trim());
      return { en, th };
    });
    if (!seconds || !rows.length) throw new Error("a scene in the script has no length or no caption table");
    return { seconds, rows };
  });
}

const stamp = (ms) => new Date(Math.max(0, Math.round(ms))).toISOString().slice(11, 23);
const vtt = (cues, lang) => "WEBVTT\n\n" + cues.map((c, i) => `${i + 1}\n${stamp(c.from)} --> ${stamp(c.to)}\n${c[lang]}\n`).join("\n");

/** Chrome's screencast of `page`, drawn onto a canvas in `recorder` and encoded by its MediaRecorder. */
async function startRecording(page, recorder) {
  await recorder.setContent(`<canvas width="${SIZE.width}" height="${SIZE.height}"></canvas>`);
  const type = await recorder.evaluate(() => {
    const canvas = document.querySelector("canvas");
    const g = canvas.getContext("2d");
    let last = null;
    window.frame = async (data) => {
      const img = new Image();
      img.src = "data:image/jpeg;base64," + data;
      await img.decode();
      last = img;
    };
    // Redrawn on a timer so a still screen keeps producing video frames.
    setInterval(() => last && g.drawImage(last, 0, 0, canvas.width, canvas.height), 40);
    const mimeType = ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    const chunks = [];
    const rec = new MediaRecorder(canvas.captureStream(25), { mimeType, videoBitsPerSecond: 4_000_000 });
    rec.ondataavailable = (e) => chunks.push(e.data);
    window.begin = () => rec.start(1000);
    window.hold = () => rec.pause();
    window.carryOn = () => rec.resume();
    window.finish = () =>
      new Promise((done) => {
        rec.onstop = () => {
          const reader = new FileReader();
          reader.onload = () => done(String(reader.result).split(",").pop());
          reader.readAsDataURL(new Blob(chunks, { type: mimeType }));
        };
        rec.stop();
      });
    return mimeType;
  });
  const cdp = await page.context().newCDPSession(page);
  let first;
  const ready = new Promise((r) => (first = r));
  cdp.on("Page.screencastFrame", async ({ data, sessionId }) => {
    await recorder.evaluate((d) => window.frame(d), data).catch(() => {});
    await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    first();
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: SIZE.width, maxHeight: SIZE.height });
  await ready;
  await recorder.evaluate(() => window.begin());
  return {
    pause: () => recorder.evaluate(() => window.hold()),
    resume: () => recorder.evaluate(() => window.carryOn()),
    ext: type.startsWith("video/mp4") ? "mp4" : "webm",
    async stop() {
      await cdp.send("Page.stopScreencast");
      return Buffer.from(await recorder.evaluate(() => window.finish()), "base64");
    },
  };
}

// Drawn into every page: a dot where the pointer is (headless Chrome has none), and the dev-only furniture hidden.
function decorate() {
  const add = () => {
    if (document.getElementById("video-cursor") || !document.body) return;
    const style = document.createElement("style");
    style.textContent = "nextjs-portal,[data-env-strip],header span[title]{display:none!important}";
    const dot = document.createElement("div");
    dot.id = "video-cursor";
    dot.style.cssText = "position:fixed;z-index:2147483647;pointer-events:none;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(220,38,38,.35);border:2px solid rgb(220,38,38);left:-50px;top:-50px";
    const [x, y] = (sessionStorage.getItem("video-cursor") || "-50,-50").split(",");
    dot.style.left = x + "px";
    dot.style.top = y + "px";
    document.head.append(style);
    document.body.append(dot);
  };
  document.addEventListener("mousemove", (e) => {
    add();
    const dot = document.getElementById("video-cursor");
    if (!dot) return;
    dot.style.left = e.clientX + "px";
    dot.style.top = e.clientY + "px";
    sessionStorage.setItem("video-cursor", `${e.clientX},${e.clientY}`);
  });
  setInterval(() => {
    add();
    if (!document.body) return;
    // A fault in the app, not something a new Admin should be told: with no holding-area row yet, the Drive warning says it is full.
    for (const p of document.querySelectorAll("p")) if (p.textContent.startsWith("The holding area is full")) p.style.display = "none";
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode()); ) {
      // The manual's introduction names the first shelter that used the app; this video is for a different, invented one.
      if (n.nodeValue.includes("the Lanna Care for Animals app")) n.nodeValue = n.nodeValue.replace("the Lanna Care for Animals app", "the app");
      if (n.nodeValue.includes("@example.invalid")) n.nodeValue = n.nodeValue.replace(/dev-signin-[^\s@]+@example\.invalid/g, "admin@example.com");
    }
  }, 100);
}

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

  await sql(`insert into shelters (key, name, shelter_number) select '${KEY}', '${SHELTER}', (select max(shelter_number) + 1 from shelters)
             where not exists (select 1 from shelters where key = '${KEY}')`);
  const [shelter] = await sql(`select id from shelters where key = '${KEY}'`);
  const id = shelter.id;
  console.log(`invented shelter ${KEY}: DEV_SHELTER_ID=${id}`);
  // The shelter's own Admin role, so the sign-in helper uses it instead of making one called "Dev sign-in" that would show on screen.
  await sql(`insert into roles (shelter_id, key, name, kind, home_path, is_admin) select '${id}', 'admin', 'Admin', 'fixed', '/home', true
             where not exists (select 1 from roles where shelter_id = '${id}' and is_admin)`);
  if (has("--seed")) return;

  // What a run makes, taken away again so the next one starts from an empty shelter (and Getting started shows).
  const reset = () =>
    sql(`delete from enclosures where shelter_id = '${id}';
         delete from zones where shelter_id = '${id}';
         delete from user_roles where shelter_id = '${id}' and user_id in (select id from auth.users where email = '${SAMPLE}');
         delete from auth.users where email = '${SAMPLE}';
         delete from roles where shelter_id = '${id}' and not is_admin;`);
  await reset();

  const port = val("--port", "3010");
  const base = `http://localhost:${port}`;
  const out = val("--out", join(homedir(), "OneDrive", "Desktop", "CooperJaidee welcome video"));
  const stills = val("--stills", null);
  const scenes = readScript(await readFile(SCRIPT, "utf8"));
  const { signedInPage, launchBrowser } = await import(pathToFileURL(join(root, "scripts/lib/driven-session.mjs")).href);
  const { browser, context, page } = await signedInPage({ args: ["admin", "--shelter", KEY, "--aal2", "--port", port], base, viewport: SIZE });
  const second = await launchBrowser();
  try {
    // The login's display name (so the header shows a name, not the throwaway address) and the light theme.
    await sql(`update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, '{}') || '{"full_name":"Sample Admin","name":"Sample Admin","theme":"light"}'
               where email like 'dev-signin-admin-s${id.slice(0, 6)}%@example.invalid'`);
    await context.addInitScript(decorate);
    page.setDefaultTimeout(120_000);
    // Not "networkidle": the app keeps polling, so it never comes.
    const settle = async () => {
      await page.waitForLoadState("load");
      await page.locator("main").first().waitFor();
      await page.waitForTimeout(1500);
    };
    const go = async (path) => {
      await page.goto(base + path);
      await settle();
    };
    // Compile every page first, so the recording is not spent watching next dev build.
    for (const p of ["/home", "/admin/setup", "/admin/who-does-what", "/admin/security", "/admin/google-connection", "/admin/zones", "/admin/enclosures", "/manual", "/home"]) await go(p);
    await page.getByTestId("getting-started").waitFor();

    const pause = (ms) => page.waitForTimeout(ms);
    const point = async (locator) => {
      await locator.scrollIntoViewIfNeeded();
      const box = await locator.boundingBox();
      await page.mouse.move(box.x + Math.min(box.width / 2, 120), box.y + box.height / 2, { steps: 25 });
      await pause(300);
    };
    const press = async (locator) => {
      await point(locator);
      await locator.click();
      await pause(400);
    };
    const type = async (locator, text) => {
      await press(locator);
      await locator.pressSequentially(text, { delay: 70 });
    };
    // In-app links are followed by pressing them, so the viewer sees the way there.
    const follow = async (locator, path) => {
      await press(locator);
      await page.waitForURL((u) => u.pathname === path);
      await settle();
    };

    const recorder = await (await second.newContext()).newPage();
    const video = await startRecording(page, recorder);
    let began = Date.now();
    // Moving between pages is left out of the video: the recorder stops while the next one loads, and the captions' clock with it.
    const jump = async (path) => {
      await video.pause();
      const at = Date.now();
      await go(path);
      await video.resume();
      began += Date.now() - at;
    };
    const cues = [];
    if (stills) await mkdir(stills, { recursive: true });
    // One caption: shown from now, the actions run under it, and it stays for its share of the scene's length.
    const say = async (scene, row, action) => {
      const { seconds, rows } = scenes[scene - 1];
      const length = (seconds * 1000 * PACE * rows[row].en.length) / rows.reduce((n, r) => n + r.en.length, 0);
      const from = Date.now();
      if (action) await action();
      await pause(Math.max(1500, length - (Date.now() - from)));
      cues.push({ ...rows[row], from: from - began, to: Date.now() - began });
      if (stills) await page.screenshot({ path: join(stills, `${scene}-${row}.png`) });
      console.log(`scene ${scene} caption ${row + 1} done`);
    };

    const panel = page.getByTestId("getting-started");
    await say(1, 0);
    await say(1, 1, () => point(panel));

    await say(2, 0, () => follow(panel.getByRole("link", { name: "See all set-up steps" }), "/admin/setup"));
    await say(2, 1, () => point(page.locator('main a[href="/admin/who-does-what"]').first()));
    await say(2, 2);

    await say(3, 0, () => follow(page.locator('main a[href="/admin/who-does-what"]').first(), "/admin/who-does-what"));
    const add = page.getByRole("button", { name: /^Add View residents/i }).first();
    await say(3, 1, () => point(page.locator("main h1 + p")));
    await say(3, 2, async () => {
      const open = page.getByRole("button", { name: "Create a role" }).first();
      await press(open);
      await type(page.locator("form").filter({ has: page.getByRole("button", { name: "Create the role" }) }).locator("input").first(), ROLE);
      await press(page.getByRole("button", { name: "Create the role" }));
      await page.waitForURL(/role=helpers/);
      await settle();
    });
    await say(3, 3, async () => {
      await press(page.locator('#add-h ~ div a[href*="card=view_residents"]').first());
      await page.waitForURL(/card=view_residents/);
      await settle();
      await pause(1500);
      await press(page.locator("button").filter({ hasText: "Add this card" }));
      await settle();
    });
    await say(3, 4, () => point(page.getByText("Everything, always").first()));
    await say(3, 5);

    await jump("/admin/security");
    await say(4, 0);
    await say(4, 1, async () => {
      await press(page.getByRole("button", { name: "Add person" }));
      await type(page.locator("#email"), SAMPLE);
      await point(page.locator("#role"));
      await page.locator("#role").selectOption({ label: ROLE });
      await press(page.getByRole("button", { name: "Create user" }));
      await page.getByText(/temporary password/i).last().waitFor();
    });
    await say(4, 2, () => point(page.getByText(/temporary password/i).last()));
    await say(4, 3, async () => {
      await page.keyboard.press("Escape");
      await point(page.getByRole("heading", { name: "Access requests" }));
    });

    await jump("/admin/google-connection");
    await say(5, 0);
    await say(5, 1, () => point(page.locator("main").getByText("Connect", { exact: true }).first()));
    await say(5, 2);

    await jump("/admin/zones");
    await say(6, 0);
    await say(6, 1, async () => {
      await type(page.locator("main form #name").first(), "North Yard");
      await press(page.getByRole("button", { name: "Add zone" }));
    });

    await jump("/admin/enclosures");
    await say(7, 0);
    await say(7, 1, async () => {
      await type(page.locator("main form #name").first(), "N1");
      await point(page.locator("#zoneId"));
      await page.locator("#zoneId").selectOption({ label: "North Yard" });
      await press(page.getByRole("button", { name: "Add enclosure" }));
    });
    await say(7, 2);

    await jump("/admin/setup");
    await say(8, 0);
    await say(8, 1, async () => {
      await press(page.locator("header").getByRole("button", { name: /Sample Admin/ }));
      // The account menu's own link, not the one in the side menu.
      await follow(page.locator("header").getByRole("link", { name: "User manual" }).or(page.getByRole("menuitem", { name: "User manual" })).first(), "/manual");
      await page.locator("main h1").first().waitFor();
    });
    await jump("/home");
    await say(8, 2);
    await say(8, 3);

    const bytes = await video.stop();
    await reset(); // the sample login does not outlive the recording
    await mkdir(out, { recursive: true });
    await writeFile(join(out, `welcome-video.${video.ext}`), bytes);
    // The app plays the MP4 (src/components/WelcomeVideo.tsx); a browser that could only record WebM leaves the old one.
    if (video.ext === "mp4") await writeFile(join(root, "public", "onboarding", "welcome-video.mp4"), bytes);
    for (const lang of ["en", "th"]) {
      await writeFile(join(out, `welcome-video.${lang}.vtt`), vtt(cues, lang));
      await writeFile(join(root, "public", "onboarding", `welcome-video.${lang}.vtt`), vtt(cues, lang));
    }
    console.log(`wrote ${join(out, `welcome-video.${video.ext}`)} (${(bytes.length / 1e6).toFixed(1)} MB, ${Math.round((Date.now() - began) / 1000)} s)`);
  } catch (e) {
    if (stills) await page.screenshot({ path: join(stills, "failed.png") }).catch(() => {});
    throw e;
  } finally {
    await browser.close();
    await second.close();
  }
}

await runMain(main);
