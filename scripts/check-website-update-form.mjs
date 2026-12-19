// exit-ok: every await is a fetch or a browser call that is finished before process.exit
/**
 * DRIVEN proof of the anonymous update form on the public adoption pages (#adupd), against a DEV server you are
 * already running. It presses things in a real headless Chrome rather than reading pages, because the in-app browser
 * pane lies about pages loaded by their address (CLAUDE.md, docs/decisions/2026-11-21-driving-a-browser-proof.md).
 *
 *   node scripts/worktree.mjs dev                      # or preview_start "dev"
 *   node scripts/check-website-update-form.mjs --port 3006
 *
 * What it proves, in order:
 *   1. a visitor holding NO session cookie can send news with a photo from /adopt;
 *   2. an email matching no live contact QUARANTINES the submission, and no contact is matched;
 *   3. the submission is in no public view and on no public page while it is unapproved;
 *   4. an email matching a live contact is matched as the row is written and is NOT quarantined, and the visitor is
 *      told exactly the same thing either way, so the form cannot be used to ask whether an address is known;
 *   5. a login holding exactly `adoption_news`, `approve_text` and `approve_photos` sees it, is told why it is
 *      quarantined -- and is REFUSED the attach, because filing a photo onto an animal publishes it and the database
 *      asks photos.resident_publish for that (0152/0278). The button is disabled and says so;
 *   6. the same login plus `publish_resident_photos` attaches it in ONE press, which is also the approval step:
 *      the words go public, the photo becomes an approved resident photo, and the channel says `website`, not `app`;
 *   7. it is NOW on the animal's public page, to a signed-out visitor, and the staff note is not;
 *   8. a settled submission leaves the inbox.
 *
 * It writes to the DEV database and to the shelter's dev Drive, and leaves its rows there: dev test data is
 * disposable. It needs a resident that is both adopted and publicly visible, so it makes one (`R-ADUPD`) if there is
 * none, with a carer contact whose email it knows.
 *
 * HOW IT STAYS RE-RUNNABLE, and what that models. The form's throttle is keyed on `cf-connecting-ip`, which
 * Cloudflare sets and a visitor cannot forge in front of it. Under `next dev` there is no Cloudflare, so nothing sets
 * the header and every caller would share one key -- which would make a second run inside
 * WEBSITE_UPDATE_SEND_WINDOW_MS look like a broken form. So each simulated visitor here sends its own address, which
 * is what the throttle is for, and step 9 then sends one visitor over the limit on purpose and checks it is refused.
 * If the header is ever missing, the script still stops with a sentence saying the throttle is full, not a mystery.
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { WEBSITE_UPDATE_SENDS_PER_WINDOW } from "../src/lib/website-updates/limits.ts";

const root = process.cwd();
const { loadEnv, projectRef } = await import(pathToFileURL(join(root, "scripts/lib/env.mjs")).href);
const { signedInPage } = await import(pathToFileURL(join(root, "scripts/lib/driven-session.mjs")).href);

const args = process.argv.slice(2);
const pi = args.indexOf("--port");
const PORT = pi >= 0 ? args[pi + 1] : process.env.PORT || "3000";
const base = `http://localhost:${PORT}`;

const env = loadEnv("test");
const ref = projectRef(env);
if (ref !== "qxkmhwybjggxvsfxsxbd") throw new Error(`refusing: ${ref} is not the dev project`);
const SHELTER = env.DEV_SHELTER_ID;
if (!SHELTER) throw new Error("DEV_SHELTER_ID is not set, so next dev sends no shelter and every list reads empty");

async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`SQL ${res.status}: ${text}`);
  return JSON.parse(text);
}
const q = (v) => `'${String(v).replace(/'/g, "''")}'`;

/** A real 1x1 PNG: checkFileSignature reads the file's own bytes, not its name or its posted type. */
const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d" +
    "4944415478da63fcffff3f0300050001a5f645bb0000000049454e44ae426082",
  "hex",
);

const stamp = Date.now();
const WORDS_MISMATCH = `Driven proof ${stamp}: sent from an address nobody here knows.`;
const WORDS_MATCH = `Driven proof ${stamp}: sent from the address the shelter already has.`;
const STORY = `Published by the driven proof ${stamp}.`;
const CARER_EMAIL = "adupd-carer@example.invalid";

const fail = [];
const ok = (label, cond, detail = "") => {
  console.log(`${cond ? "ok  " : "FAIL"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!cond) fail.push(label);
};

// ---------------------------------------------------------------- the fixture
await sql(`
do $$
declare r uuid; c uuid; s uuid := ${q(SHELTER)};
begin
  select id into c from contacts where shelter_id = s and lower(email) = ${q(CARER_EMAIL)} and archived_at is null limit 1;
  if c is null then
    insert into contacts (shelter_id, name, type, email) values (s, 'Fixture Carer adupd', 'Carer', ${q(CARER_EMAIL)}) returning id into c;
  end if;
  select id into r from residents where shelter_id = s and resident_code = 'R-ADUPD' limit 1;
  if r is null then
    insert into residents (shelter_id, name, species, is_public_visible, resident_code, text_approval)
      values (s, 'Fixture adupd', 'Dog', true, 'R-ADUPD', 'public_ok') returning id into r;
  else
    update residents set is_public_visible = true, text_approval = 'public_ok' where id = r;
  end if;
  if not exists (select 1 from placement_history p where p.resident_id = r and p.placement_type = 'Adopt') then
    insert into placement_history (shelter_id, resident_id, placement_type, carer_id, start_date)
      values (s, r, 'Adopt', c, now() - interval '30 days');
  end if;
end $$;
`);
// Set aside what EARLIER runs of this script left waiting, so the inbox a person reads is not twenty fixtures deep
// and a locator here cannot drift onto one of them. Only rows this script wrote, and only ones still waiting.
await sql(
  `update adoption_update_submissions set state = 'declined'
      where shelter_id = ${q(SHELTER)} and state in ('new', 'quarantined') and note like 'Driven proof %'`,
);
const [{ rid }] = await sql(`select id as rid from residents where shelter_id = ${q(SHELTER)} and resident_code = 'R-ADUPD'`);
console.log(`fixture: resident R-ADUPD ${rid} at shelter ${SHELTER}\n`);

let browser;
for (const channel of ["chrome", "msedge"]) {
  try {
    browser = await chromium.launch({ channel, headless: true });
    break;
  } catch {}
}
if (!browser) throw new Error("neither Chrome nor Edge could be started by playwright-core");

/** Fill the form as a visitor with no account and press Send. Returns what the page then says. */
let visitorNo = 0;
/** A fresh address per simulated visitor, so the per-caller throttle sees them as the different people they are. */
const nextVisitorIp = () => `203.0.113.${(visitorNo += 1)}`;

async function sendAsVisitor({ about, note, email, withPhoto, ip = nextVisitorIp(), tolerateThrottle = false }) {
  const context = await browser.newContext({
    viewport: { width: 1024, height: 900 },
    extraHTTPHeaders: { "cf-connecting-ip": ip },
  });
  await context.addCookies([{ name: "locale", value: "en", url: base }]);
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("   [pageerror]", String(e).slice(0, 200)));
  await page.goto(`${base}/adopt`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(2000);
  const form = page.locator("#send-news");
  await form.locator("input[name=about]").fill(about);
  await form.locator("textarea[name=note]").fill(note);
  if (email) await form.locator("input[name=senderEmail]").fill(email);
  if (withPhoto) {
    await form.locator("input[type=file]").setInputFiles({ name: `driven-${stamp}.png`, mimeType: "image/png", buffer: PNG });
  }
  // A form the browser refuses to submit shows nothing at all, which looks exactly like a dead app.
  // The id the browser carries BECOMES the row’s own id (0297’s shape), so a replayed send is a key conflict rather
  // than a second message. Read it before pressing, and assert it below against what was stored.
  const carriedId = await form.locator("input[name=__writeRequest]").inputValue();
  const invalid = await page.locator("#send-news :invalid").count();
  if (invalid) throw new Error(`the browser would refuse to submit: ${invalid} invalid field(s)`);
  await form.getByRole("button", { name: /Send news/i }).click();
  await page.waitForTimeout(12000);
  const alerts = await page.locator("#send-news [role=alert]").allInnerTexts();
  if (!tolerateThrottle && alerts.some((x) => /several messages just now/i.test(x))) {
    throw new Error(
      `the per-caller throttle refused ${ip}, which this run had not used before. Either cf-connecting-ip is not ` +
        "reaching the action, or the dev server has been running long enough for the addresses to repeat. Restart it.",
    );
  }
  if (alerts.length) console.log("   the page says:", alerts.join(" | "));
  const said = (await page.locator('#send-news [role=status]').innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  const cookieNames = (await context.cookies()).map((c) => c.name);
  const refused = alerts.some((x) => /several messages just now/i.test(x));
  void carriedId;
  await context.close();
  return { said, cookieNames, refused, carriedId };
}

// ------------------------- 0. the same form on one animal’s own public page
console.log("0. the form on one animal’s own public page (an adopted animal lives at /adopt/journey, not /adopt/<id>)");
{
  const context = await browser.newContext({ viewport: { width: 1024, height: 900 } });
  await context.addCookies([{ name: "locale", value: "en", url: base }]);
  const page = await context.newPage();
  await page.goto(`${base}/adopt/journey/${rid}`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(2500);
  const form = page.locator("#send-news");
  ok("it is on the animal’s page too, not only the list", (await form.count()) > 0);
  ok(
    "and arrives with that animal already in the box, for the visitor to change",
    (await form.locator("input[name=about]").inputValue()) === "Fixture adupd",
  );
  ok(
    "the page it was pressed from travels with it as a hint",
    (await form.locator("input[name=fromResidentId]").inputValue()) === rid,
  );
  await context.close();
}

// --------------------------------------- 1-3. an anonymous send that quarantines
console.log("1. a visitor with no account sends news and a photo, from an address nobody here knows");
const a = await sendAsVisitor({ about: "Fixture adupd", note: WORDS_MISMATCH, email: `nobody-${stamp}@example.invalid`, withPhoto: true });
ok("the visitor held no session cookie", !a.cookieNames.some((n) => n.startsWith("sb-")), `cookies: ${a.cookieNames.join(",") || "none"}`);
ok("they are thanked and told a person reads it first", /with the shelter/i.test(a.said) && /Nothing appears until/i.test(a.said), a.said.slice(0, 120));

const [subA] = await sql(
  `select s.id, s.state, s.about, s.sender_name, s.matched_contact_id, s.adoption_update_id,
          (select count(*) from adoption_update_submission_files f where f.submission_id = s.id) as files
     from adoption_update_submissions s
    where s.shelter_id = ${q(SHELTER)} and s.note = ${q(WORDS_MISMATCH)}`,
);
ok("the submission reached the inbox", !!subA, subA ? `id ${subA.id}` : "no row");
if (!subA) {
  await browser.close();
  console.log("\nstopping: nothing was stored, so there is nothing further to prove");
  process.exit(1);
}
ok("an email matching nobody QUARANTINES it", subA.state === "quarantined", `state=${subA.state}`);
ok("no contact was matched", subA.matched_contact_id === null);
ok("the photo was recorded against it", Number(subA.files) === 1, `files=${subA.files}`);
ok(
  "the row’s id IS the id the browser carried, so a replayed send conflicts instead of queueing twice",
  subA.id === a.carriedId,
  `row ${subA.id} vs carried ${a.carriedId}`,
);
ok("it belongs to no animal yet", subA.adoption_update_id === null);
ok("no name was given, and none was invented", subA.sender_name === null);

const [pubBefore] = await sql(
  `select count(*) as n from public_adoption_updates u
     join adoption_updates au on au.id = u.id where au.note = ${q(WORDS_MISMATCH)}`,
);
ok("while unapproved it is in no public view", Number(pubBefore.n) === 0, `public_adoption_updates rows: ${pubBefore.n}`);

{
  const context = await browser.newContext({ viewport: { width: 1024, height: 900 } });
  await context.addCookies([{ name: "locale", value: "en", url: base }]);
  const page = await context.newPage();
  await page.goto(`${base}/adopt/journey/${rid}`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(2500);
  const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  ok("and on no public page either", !text.includes(WORDS_MISMATCH));
  await context.close();
}

// ------------------------------------------------- 4. the match, and the silence
console.log("\n2. the same form, from the address the shelter already has");
const b = await sendAsVisitor({ about: "Fixture adupd", note: WORDS_MATCH, email: CARER_EMAIL, withPhoto: false });
const [subB] = await sql(
  `select s.state, s.matched_contact_id, c.name as contact
     from adoption_update_submissions s left join contacts c on c.id = s.matched_contact_id
    where s.shelter_id = ${q(SHELTER)} and s.note = ${q(WORDS_MATCH)}`,
);
ok("a matching email is NOT quarantined", subB?.state === "new", `state=${subB?.state}`);
ok("it is matched to that contact as the row is written", !!subB?.matched_contact_id, `matched to ${subB?.contact}`);
ok("the visitor is told exactly the same thing either way, so the form answers nothing about who is known", b.said === a.said);

// ---------------------- 5. the inbox, and the card that attaching a photo needs
console.log("\n3. staff holding exactly adoption_news, approve_text and approve_photos");
const near = await signedInPage({ args: ["--cards", "adoption_news,approve_text,approve_photos", "--port", PORT], base, viewport: { width: 1280, height: 1000 } });
{
  const page = near.page;
  page.on("pageerror", (e) => console.log("   [pageerror]", String(e).slice(0, 200)));
  // Reached by clicking through from the Operations landing, not by its address.
  await page.goto(`${base}/operations`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(2500);
  const tile = page.getByRole("link", { name: /Updates from the website/i });
  ok("the Operations landing offers the inbox to a login holding the card", (await tile.count()) > 0);
  if (await tile.count()) await tile.first().click();
  else await page.goto(`${base}/website-updates`, { waitUntil: "networkidle" });
  await page.waitForURL(/website-updates/, { timeout: 120000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2500);

  const card = page.locator("li", { hasText: WORDS_MISMATCH }).first();
  ok("the quarantined submission is in the inbox", (await page.locator("li", { hasText: WORDS_MISMATCH }).count()) > 0);
  const text = (await card.innerText()).replace(/\s+/g, " ");
  ok("it is marked quarantined, with the reason", /did not match/i.test(text) && /may not be from the adopter/i.test(text));
  ok("it says no name was given rather than leaving a blank", /no name given/i.test(text));
  ok("it shows the visitor's own words", text.includes(WORDS_MISMATCH));
  ok("it shows how many photos came with it", /1 photo/i.test(text));
  ok("it offers the publish tick to a login that may approve text", (await card.getByRole("checkbox").count()) > 0);
  ok(
    "but the attach button is REFUSED, because filing the photo would publish it and this login holds no card for that",
    await card.getByRole("button", { name: /^Attach to this animal$/i }).isDisabled(),
  );
  ok("and it says why, rather than failing on the press", /card that publishes resident photos/i.test(text));
  await near.browser.close();
}

// ---------------------------- 6-8. one press that attaches AND approves
console.log("\n4. the same, plus publish_resident_photos: one press attaches it and approves it");
const staff = await signedInPage({
  args: ["--cards", "adoption_news,approve_text,approve_photos,publish_resident_photos", "--port", PORT],
  base,
  viewport: { width: 1280, height: 1000 },
});
{
  const page = staff.page;
  page.on("pageerror", (e) => console.log("   [pageerror]", String(e).slice(0, 200)));
  await page.goto(`${base}/operations`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(2000);
  const tile = page.getByRole("link", { name: /Updates from the website/i });
  if (await tile.count()) await tile.first().click();
  else await page.goto(`${base}/website-updates`, { waitUntil: "networkidle" });
  await page.waitForURL(/website-updates/, { timeout: 120000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2500);

  const card = page.locator("li", { hasText: WORDS_MISMATCH }).first();
  await card.locator("select").selectOption({ label: "Fixture adupd (R-ADUPD)" });
  await card.getByRole("checkbox").check();
  await page.waitForTimeout(600);
  await card.locator("textarea").fill(STORY);
  await card.getByLabel(/First name to show/i).fill("Driven");
  const button = card.getByRole("button", { name: /^Attach to this animal$/i });
  ok("the attach button is offered once the login holds every card the press needs", !(await button.isDisabled()));
  await button.click();

  // Wait for the ANSWER, not for the clock. The press uploads nothing but it moves the Drive file, calls
  // record_attachment and writes three tables, and a first press also has to compile the action. A fixed 18-second
  // sleep read the database before any of that had finished and reported a perfectly good attach as broken.
  let after = null;
  let said = [];
  for (let waited = 0; waited < 150000; waited += 3000) {
    await page.waitForTimeout(3000);
    [after] = await sql(
      `select s.state, s.adoption_update_id, s.reviewed_by is not null as reviewed,
              (select count(*) from adoption_update_submission_files f where f.submission_id = s.id and f.attachment_id is not null) as attached_files
         from adoption_update_submissions s where s.id = ${q(subA.id)}`,
    );
    if (after?.state !== "quarantined") break;
    said = await card.locator("[role=alert]").allInnerTexts().catch(() => []);
    if (said.length) break;
  }
  if (said.length) console.log("   the page says:", said.join(" | "));

  ok("the submission is now attached", after?.state === "attached", `state=${after?.state}`);
  ok("it names the update it became", !!after?.adoption_update_id);
  ok("it records who reviewed it", after?.reviewed === true);
  ok("its photo became a resident photo", Number(after?.attached_files) === 1, `attached files=${after?.attached_files}`);

  if (after?.adoption_update_id) {
    const [made] = await sql(
      `select au.channel, au.resident_id, au.share_publicly, au.text_approval, au.public_story, au.public_first_name,
              au.sender_contact_id, au.note,
              (select count(*) from attachments at where at.adoption_update_id = au.id) as photos,
              (select count(*) from attachments at where at.adoption_update_id = au.id and at.approved_at is not null) as approved_photos
         from adoption_updates au where au.id = ${q(after.adoption_update_id)}`,
    );
    ok("it was recorded on the animal staff chose", made?.resident_id === rid, `resident ${made?.resident_id}`);
    ok("the channel says website, not app, so the two adopter paths can be told apart", made?.channel === "website", `channel=${made?.channel}`);
    ok("the visitor's own words are on the record", made?.note === WORDS_MISMATCH);
    ok("the ONE review approved the text for publishing", made?.share_publicly === true && made?.text_approval === "public_ok");
    ok("what shows publicly is what staff approved, not the raw message", made?.public_story === STORY);
    ok("the first name shown is the one staff typed", made?.public_first_name === "Driven");
    ok("a quarantined sender is recorded as nobody, not as the matched contact", made?.sender_contact_id === null);
    ok(
      "the photo came with it and was approved in the same press",
      Number(made?.photos) === 1 && Number(made?.approved_photos) === 1,
      `photos=${made?.photos} approved=${made?.approved_photos}`,
    );

    const [pubAfter] = await sql(
      `select count(*) as n from public_adoption_updates u where u.resident_id = ${q(rid)} and u.public_story = ${q(STORY)}`,
    );
    ok("it is NOW in the public view, having been absent from it before", Number(pubAfter.n) === 1, `rows=${pubAfter.n}`);
  }

  // A visitor with no account, on the animal's own public page.
  const visitor = await browser.newContext({ viewport: { width: 1024, height: 900 } });
  await visitor.addCookies([{ name: "locale", value: "en", url: base }]);
  const vp = await visitor.newPage();
  await vp.goto(`${base}/adopt/journey/${rid}`, { waitUntil: "networkidle", timeout: 120000 });
  await vp.waitForTimeout(3000);
  const journey = (await vp.locator("body").innerText()).replace(/\s+/g, " ");
  ok("a signed-out visitor now sees the approved words on the animal's page", journey.includes(STORY), journey.slice(0, 160));
  ok("and never sees the raw message staff read", !journey.includes(WORDS_MISMATCH));
  await visitor.close();

  await page.goto(`${base}/website-updates`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(3000);
  const left = await page.locator("li", { hasText: WORDS_MISMATCH }).count();
  ok("a settled submission leaves the inbox", left === 0, `cards still showing it: ${left}`);
  await staff.browser.close();
}

// ------------------------------- 5b. a picture with no words (#nodoc t42): either, or both, never nothing
console.log("\n4b. a picture and no words, then neither");
{
  const PO_EMAIL = `photoonly-${stamp}@example.invalid`;
  const neither = await sendAsVisitor({ about: "Fixture adupd", note: "", email: "", withPhoto: false });
  const [nStored] = await sql(`select count(*) as n from adoption_update_submissions where shelter_id = ${q(SHELTER)} and created_at > now() - interval '2 minutes' and note is null and about = 'Fixture adupd' and sender_email is null`);
  ok("neither words nor a picture is refused, and nothing is stored", Number(nStored.n) === 0, `said: ${neither.said || "(form stayed open)"}`);
  const po = await sendAsVisitor({ about: "Fixture adupd", note: "", email: PO_EMAIL, withPhoto: true });
  ok("a picture alone is accepted and the visitor is thanked", /with the shelter/i.test(po.said), po.said.slice(0, 100));
  const [row] = await sql(
    `select s.id, s.note, s.state,
            (select count(*) from adoption_update_submission_files f where f.submission_id = s.id) as files
       from adoption_update_submissions s where s.shelter_id = ${q(SHELTER)} and s.sender_email = ${q(PO_EMAIL)}`,
  );
  ok("it is stored with no words and one picture", row && row.note === null && Number(row.files) === 1, JSON.stringify(row));
  const [pub0] = await sql(`select count(*) as n from public_adoption_updates where resident_id = ${q(rid)} and id in (select adoption_update_id from adoption_update_submissions where id = ${q(row?.id ?? "00000000-0000-0000-0000-000000000000")})`);
  ok("nothing about it is public while it waits", Number(pub0.n) === 0);

  const st = await signedInPage({
    args: ["--cards", "adoption_news,approve_text,approve_photos,publish_resident_photos", "--port", PORT],
    base,
    viewport: { width: 1280, height: 1000 },
  });
  const page = st.page;
  await page.goto(`${base}/website-updates`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(3000);
  const card = page.locator("li", { hasText: PO_EMAIL }).first();
  const cardText = (await card.innerText()).replace(/\s+/g, " ");
  ok("staff see a plain note, not a blank message", /sent as a picture alone/i.test(cardText), cardText.slice(0, 140));
  await card.screenshot({ path: process.env.SHOTS ? `${process.env.SHOTS}/inbox-photo-only.png` : undefined }).catch(() => {});
  await card.locator("select").selectOption({ label: "Fixture adupd (R-ADUPD)" });
  await card.getByRole("checkbox").check();
  await page.waitForTimeout(600);
  await card.getByLabel(/First name to show/i).fill("Pic");
  const btn = card.getByRole("button", { name: /^Attach to this animal$/i });
  ok("sharing a picture-only update is offered with no story typed", !(await btn.isDisabled()));
  await btn.click();
  let after = null;
  for (let waited = 0; waited < 150000; waited += 3000) {
    await page.waitForTimeout(3000);
    [after] = await sql(`select state, adoption_update_id from adoption_update_submissions where id = ${q(row.id)}`);
    if (after?.state !== "quarantined" && after?.state !== "new") break;
    if ((await card.locator("[role=alert]").count().catch(() => 0)) > 0) break;
  }
  ok("it was attached", after?.state === "attached", `state=${after?.state}`);
  const [pub1] = await sql(`select count(*) as n from public_adoption_updates where id = ${q(after?.adoption_update_id ?? "00000000-0000-0000-0000-000000000000")}`);
  ok("it is now in the public view, as a picture with no words", Number(pub1.n) >= 1, `rows=${pub1.n}`);
  const visitor = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await visitor.addCookies([{ name: "locale", value: "en", url: base }]);
  const vp = await visitor.newPage();
  await vp.goto(`${base}/adopt/stories/${rid}`, { waitUntil: "networkidle", timeout: 120000 });
  await vp.waitForTimeout(3000);
  const txt = (await vp.locator("body").innerText()).replace(/\s+/g, " ");
  ok("a signed-out visitor sees the story page with no empty quotation", !/[“"]\s*[”"]/.test(txt) && txt.includes("Fixture adupd"), txt.slice(0, 120));
  if (process.env.SHOTS) await vp.screenshot({ path: `${process.env.SHOTS}/story-photo-only-390.png`, fullPage: true });
  await visitor.close();
  await st.browser.close();
}

// -------------------------------------------- 9. the throttle, on purpose
console.log("\n5. one visitor sending over and over");
const flooder = `198.51.100.${(stamp % 200) + 1}`;
let refusedAt = 0;
for (let i = 1; i <= WEBSITE_UPDATE_SENDS_PER_WINDOW + 1; i += 1) {
  const r = await sendAsVisitor({
    about: "Fixture adupd",
    note: `Driven proof ${stamp}: flood ${i}.`,
    withPhoto: false,
    ip: flooder,
    tolerateThrottle: true,
  });
  if (r.refused) {
    refusedAt = i;
    break;
  }
}
ok(
  "one caller is refused once past the limit, and only then",
  refusedAt === WEBSITE_UPDATE_SENDS_PER_WINDOW + 1,
  `refused on send ${refusedAt || "never"} of ${WEBSITE_UPDATE_SENDS_PER_WINDOW + 1}`,
);
const [{ n: flooded }] = await sql(
  `select count(*) as n from adoption_update_submissions
     where shelter_id = ${q(SHELTER)} and note like ${q(`Driven proof ${stamp}: flood %`)}`,
);
ok("a refused send stores nothing", Number(flooded) === WEBSITE_UPDATE_SENDS_PER_WINDOW, `rows stored: ${flooded}`);

await browser.close();
console.log(fail.length ? `\n${fail.length} FAILED: ${fail.join("; ")}` : "\nall ok");
process.exit(fail.length ? 1 : 0);
