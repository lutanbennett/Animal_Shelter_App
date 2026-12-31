/**
 * #y1dqu t5: fill the platform wording review queue (platform_wording, 0668). Run by deploy.mjs after every upload, and by
 * hand through scripts/fill-platform-wording.mjs. Rules: docs/decisions/2026-12-30-platform-cards-and-wording-queue.md and
 * docs/decisions/2026-12-31-fill-platform-wording-queue.md.
 *
 *   app      the Thai a person has not read (the same list as list-thai-added.mjs, from docs/thai-read-progress.md), by dictionary key.
 *   website  platform_content lines whose Thai in the shelters' translation queue is not approved, as page/key.
 *
 * Order for reading is carried by `created_at` (new rows are stamped in reading order): website visitors' first, then what staff
 * see most. t6 orders by created_at. The console's own wording is left out.
 */
import { diffDictionaries, withoutRead, resolveRev, loadAt, loadNow, show } from "../list-thai-added.mjs";

export const LANGUAGE = "th"; // Lao joins when #mulng t13 is done.
const SINCE = "2026-11-12";
/** Ranges a person has read or accepted (docs/thai-read-progress.md, "NEXT RUN"). */
const READ = [["2026-11-12", "4bf320928"], ["4bf320928", "4644759ef"], ["4644759ef", "a637f36a2"]];

/** Dictionary areas a signed-out visitor meets, most seen first. */
const VISITOR_AREAS = [
  "home", "publicNav", "publicFooter", "adopt", "ourWork", "shelterFriends", "donateWays", "appeals", "publicEvents", "shop", "sitePages",
  "animalReport", "contactChannels", "trustBlock", "adoptionUpdates", "adopterUpdate", "share", "linkErrors", "privacy", "login",
];
/** Then what staff see most; areas in neither list follow these, with the admin screens last. */
const STAFF_AREAS = ["common", "header", "nav", "appHome", "hubs", "my", "residents", "enclosures", "maintenance", "vetVisits", "prescriptions", "medicalJobs", "diets"];
/** The public parts of admin.productAdmin (the product site). Everything else under it is the console's own wording. */
const PRODUCT_PUBLIC = ["about", "cooper", "spending", "demo", "enquiry", "faq", "platformName", "platformHomeLink"];

export function isConsoleWording(path) {
  const m = /^admin\.productAdmin\.([A-Za-z]+)/.exec(path);
  return !!m && !PRODUCT_PUBLIC.includes(m[1]);
}

/** A sortable reading rank: [group, position]. Group 0 the public site, 1 staff, 2 the admin screens. */
export function rank(path) {
  if (path.startsWith("admin.productAdmin.")) return [0, -1];
  const area = path.split(/[.[]/)[0];
  const v = VISITOR_AREAS.indexOf(area);
  if (v >= 0) return [0, v];
  if (area === "admin") return [2, 0];
  const s = STAFF_AREAS.indexOf(area);
  return [1, s >= 0 ? s : STAFF_AREAS.length];
}

/** The app surface's wanted rows, in reading order. `websiteEnglish`: lines the website surface already carries. */
export function appRows(entries, websiteEnglish = new Set()) {
  return entries
    .filter((e) => !isConsoleWording(e.path))
    .filter((e) => !(e.path.startsWith("admin.productAdmin.") && websiteEnglish.has(e.en.trim())))
    .map((e) => ({ language: LANGUAGE, surface: "app", place: e.path, english: show(e.en), translation: show(e.th) }))
    .sort((a, b) => {
      const [ag, ap] = rank(a.place);
      const [bg, bp] = rank(b.place);
      return ag - bg || ap - bp || a.place.localeCompare(b.place, "en", { numeric: true });
    });
}

/** The website surface's wanted rows: every platform_content line whose Thai is not approved. */
export function websiteRows(content, translations) {
  const byRow = new Map(translations.map((t) => [t.row_id, t]));
  return content
    .filter((c) => c.en?.trim() && c.key !== "order" && !c.key.startsWith("src."))
    .filter((c) => byRow.get(c.id)?.status !== "approved")
    .map((c) => ({ language: LANGUAGE, surface: "website", place: `${c.page}/${c.key}`, english: c.en, translation: byRow.get(c.id)?.text ?? "" }))
    .sort((a, b) => Number(b.place.startsWith("home/")) - Number(a.place.startsWith("home/")) || a.place.localeCompare(b.place, "en", { numeric: true }));
}

/**
 * What to do to the queue. New rows are inserted as waiting. A row whose English or incoming translation changed goes back to
 * waiting; a reviewer's correction is safe because the comparison is with `proposed`. An incoming translation that equals what the
 * reviewer already settled (t8 writing corrections into the dictionaries) only moves `proposed`. Waiting app rows whose key is gone
 * are removed: nobody should read dead wording.
 */
export function plan(wanted, existing, livePlaces, now) {
  const key = (r) => `${r.language}|${r.surface}|${r.place}`;
  const have = new Map(existing.map((r) => [key(r), r]));
  const insert = [];
  const update = [];
  for (const w of wanted) {
    const old = have.get(key(w));
    if (!old) {
      const at = new Date(now + insert.length).toISOString();
      insert.push({ ...w, proposed: w.translation, status: "waiting", created_at: at, updated_at: at });
    } else if (old.english !== w.english || (old.proposed !== w.translation && old.translation !== w.translation)) {
      update.push({ id: old.id, patch: { english: w.english, proposed: w.translation, translation: w.translation, status: "waiting", reviewed_by: null, reviewed_at: null } });
    } else if (old.proposed !== w.translation) {
      update.push({ id: old.id, patch: { proposed: w.translation } });
    }
  }
  const remove = existing.filter((r) => r.surface === "app" && r.status === "waiting" && !livePlaces.has(r.place)).map((r) => r.id);
  return { insert, update, remove };
}

/** The unread Thai in the dictionaries as they are in this checkout. Needs full git history (the release runs from the main checkout). */
export async function unreadDictionary() {
  const now = await loadNow();
  let entries = diffDictionaries(await loadAt(resolveRev(SINCE)), now);
  for (const [base, end] of READ) {
    entries = withoutRead(entries, diffDictionaries(await loadAt(resolveRev(base)), await loadAt(resolveRev(end))));
  }
  return { entries, places: new Set(Object.keys(now.en)) };
}

/** Fill the queue of the database at `url`, with its service-role key. Returns counts; `dryRun` writes nothing. */
export async function fillPlatformWording({ url, key, dryRun = false }) {
  const headers = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
  const call = async (path, init = {}) => {
    const r = await fetch(`${url}/rest/v1/${path}`, { ...init, headers: { ...headers, ...init.headers } });
    if (!r.ok) throw new Error(`${init.method ?? "GET"} ${path.split("?")[0]} answered ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return init.method ? null : r.json();
  };
  const all = async (path) => {
    const out = [];
    for (;;) {
      const page = await call(`${path}&limit=1000&offset=${out.length}`);
      out.push(...page);
      if (page.length < 1000) return out;
    }
  };
  const content = await all("platform_content?select=id,page,key,en&order=id");
  const translations = await all(`translations?select=row_id,text,status&table_name=eq.platform_content&column_name=eq.en&target_lang=eq.${LANGUAGE}&order=id`);
  const existing = await all(`platform_wording?select=id,language,surface,place,english,proposed,translation,status&language=eq.${LANGUAGE}&order=id`);
  const { entries, places } = await unreadDictionary();
  const website = websiteRows(content, translations);
  const app = appRows(entries, new Set(content.map((c) => c.en?.trim()).filter(Boolean)));
  const todo = plan([...website, ...app], existing, places, Date.now());
  if (!dryRun) {
    for (let i = 0; i < todo.insert.length; i += 500) {
      await call("platform_wording?on_conflict=language,surface,place", {
        method: "POST",
        headers: { prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify(todo.insert.slice(i, i + 500)),
      });
    }
    for (const { id, patch } of todo.update) {
      await call(`platform_wording?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }) });
    }
    for (let i = 0; i < todo.remove.length; i += 100) {
      await call(`platform_wording?id=in.(${todo.remove.slice(i, i + 100).join(",")})`, { method: "DELETE" });
    }
  }
  return { website: website.length, app: app.length, added: todo.insert.length, changed: todo.update.length, removed: todo.remove.length };
}

export function summary(r, dryRun = false) {
  return `platform wording queue${dryRun ? " (dry run, nothing written)" : ""}: ${r.website} website and ${r.app} app lines unreviewed; ${r.added} added, ${r.changed} updated, ${r.removed} removed`;
}
