// The 375 px check: opens each page at phone width, in English and Thai,
// signed in as each of a few roles, and fails if (1) the page scrolls sideways —
// as loaded, or once any text box, select or textarea in it is focused —
// printing the element that sticks out, or (2) an action the app's shared
// components render is smaller than 44 px, printing which component.
//
//   node scripts/worktree.mjs dev                                  (another terminal)
//   node scripts/check-phone-width.mjs [http://localhost:<port>]   (defaults to this checkout's .port)
//   node scripts/check-phone-width.mjs --roles=admin,second_in_command --locales=en --pages=/clinics,/enclosures
//   (In Git Bash a leading /path in --pages is rewritten to C:/Program Files/Git/…; prefix the command with MSYS_NO_PATHCONV=1.)
//   node scripts/check-phone-width.mjs --width=768 --no-public --pages=/residents    (the page checks, docs/page-checks/, run 375, 768,
//                                                    1024 and 1440: the 44 px rule applies to 1024 and below, the 16 px rule to the phone)
//   node scripts/check-phone-width.mjs --keep      (leave the seeded rows and the throwaway logins in dev)
//   node scripts/check-phone-width.mjs --verbose   (also list every page that passed)
//   node scripts/check-phone-width.mjs --clean     (remove what a killed run left behind - rows over an hour old - and stop)
//   node scripts/check-phone-width.mjs --no-public  (skip the signed-out public pass; --pages narrows only the signed-in pages,
//                                                    and the public pass always adds ~20 page views, so use this to go smaller)
//
// IT IS LONG, AND IT SAYS WHERE IT IS. It prints the planned size first and one line per page view as it is
// measured ("[n/N] role locale path -> outcome"). An unnarrowed run is roles x locales x ~119 pages, ~1,700 page
// views at 6-8 s each: hours. Background it with its output redirected to a file and read the file; never run it
// in the foreground, where the ten-minute cap kills it. A narrowed run, e.g.
// --roles=admin --locales=en --pages=/clinics,/enclosures,/residents,/home, takes a few minutes.
//
// Run it by hand, or in the release smoke test. It is deliberately NOT in
// `npm run lint` or scripts/gates.mjs: it needs a server, a browser and seeded
// rows, and the gates run on every push from every stream
// (docs/decisions/2026-10-05-phone-width-check.md).
//
// What it makes, against DEV only (it refuses any other Supabase project):
//   - one throwaway login per role, with a user_roles row, signed in by password
//     through the app's own SSR client so the cookies are exactly the app's.
//     No password is read from .env.local; a random one is made per run.
//   - rows with awkwardly long names, because short dev names pass while the
//     real site fails: a zone and an enclosure called "Blue Enclosure 3 (Hallway
//     Small Dogs Only)" and longer, a clinic with a long name, a contact with a
//     long name and address, a resident in that enclosure, one at the hospital.
// Everything is deleted at the end, whatever happened (--keep to look at it).
//
// The 44 px rule (docs/decisions/2026-10-06-phone-width-44px.md). There is no
// exemption list. An action is something a shared component renders —
// ActionLink, ActionButton, RowActionLink, RowActionButton — and each stamps
// data-action="<Component>" on what it renders. Only those are measured, so a
// plain link in a sentence, a list or a table (navigation) is out by
// construction. A bare <button> that bypasses the components is NOT failed,
// because a button can be a stepper, a chip or a calendar cell as well as an
// action: those under 44 px are printed as notes, once per page, so the blind
// spot is visible without crying wolf.
//
// Red means something is really wrong, never noise: a page a role cannot open
// (redirected, 404), a page that errors, an element it cannot measure, are
// printed as "skipped" or "warning" and do not fail the run.
// Exit 0: nothing overflowed and every component action is 44 px. Exit 1: at
// least one is not. Exit 2: could not run.
import { createHmac, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright-core";
import { exitWith } from "./lib/exit.mjs";
import { scriptShelterHeaders } from "./lib/shelter-env.mjs";

const root = process.cwd();
const { loadEnv, projectRef } = await import(pathToFileURL(join(root, "scripts/lib/env.mjs")).href);

const args = process.argv.slice(2);
const opt = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3).split(",").filter(Boolean);
const VERBOSE = args.includes("--verbose");
const KEEP = args.includes("--keep");
const NO_PUBLIC = args.includes("--no-public");
/** Progress is printed as each page view finishes, not at the end, so a killed run still shows where it got to. */
let seen = 0;
let planned = 0;
const SHOTS = opt("shots")?.[0];

const WIDTH = Number(opt("width")?.[0] ?? 375);
/** The iPhone-zoom rule is a phone's; the tap-size rule is any touch screen's (phone 375, iPad 768 and 1024). */
const PHONE = WIDTH < 768;
const TOUCH = WIDTH <= 1024;
/** Slack for sub-pixel rounding: a 1 px nudge is not a page you can scroll. */
const TOLERANCE = 1;
/** The touch-target rule, in CSS px; half a pixel of slack for sub-pixel layout. */
const TAP = 44;
const TAP_TOLERANCE = 0.5;

/**
 * Roles worth covering, and why (docs/decisions/2026-10-05-phone-width-check.md).
 * admin and management are the two with the widest page sets; the 2IC stands in for staff (retired by 0173)
 * and is, like staff were, about 100% on phones.
 * doctor and volunteer see different, narrower pages (the doctor's
 * own screens, the volunteer's R1 set). head_of_medical stands for the configured
 * roles: a narrow set of pages assembled from jobs, which is the kind that shows
 * up in nav only when the job is held.
 */
const ALL_ROLES = {
  admin: { legacy: "admin" },
  management: { legacy: "management" },
  second_in_command: { legacy: "volunteer", configured: "second_in_command" },
  doctor: { legacy: "doctor" },
  volunteer: { legacy: "volunteer" },
  head_of_medical: { legacy: "volunteer", configured: "head_of_medical" },
  head_of_maintenance: { legacy: "volunteer", configured: "head_of_maintenance" },
};
const roleNames = opt("roles") ?? Object.keys(ALL_ROLES);
const locales = opt("locales") ?? ["en", "th"];
for (const r of roleNames) if (!ALL_ROLES[r]) fail(`unknown role ${r}; one of ${Object.keys(ALL_ROLES).join(", ")}`);
for (const l of locales) if (!["en", "th"].includes(l)) fail(`unknown locale ${l}`);

/**
 * The pages, with {placeholders} for the seeded rows. The first block is the
 * F-06 regression set (docs/decisions/2026-10-03-phone-width.md); the rest is
 * the app's main screens. A page a role cannot open is skipped for that role,
 * and the links in each role's own nav are added to the list as well.
 */
const PAGES = [
  // F-06's pages
  "/enclosures",
  "/clinics",
  "/deliveries",
  "/residents/new",
  "/residents/{resident}/edit",
  "/residents/{hospitalised}/hospital/return",
  "/residents/{resident}/rehome",
  "/clinics/{clinic}",
  "/contacts",
  "/clinic-visits/new?residentId={resident}",
  // the rest of the day-to-day screens
  "/home",
  "/my",
  "/residents",
  "/residents/{resident}",
  "/residents/{resident}/housing",
  "/residents/{resident}/move",
  "/residents/{resident}/hospital",
  "/residents/{resident}/photos",
  "/residents/{resident}/weight",
  "/enclosures/{enclosure}",
  "/contacts/{contact}",
  "/appointments",
  "/maintenance",
  "/maintenance/new",
  "/stocktake",
  "/projects",
  "/prescriptions/new?residentId={resident}",
  "/diets/new?residentId={resident}",
  "/procedures/new?residentId={resident}",
  "/blood-tests/new?residentId={resident}",
  "/immunizations/new",
  // management and admin
  "/management",
  "/management/dashboard",
  "/management/contacts",
  "/management/clinics",
  "/management/clinics/{clinic}/doctors",
  "/management/medications",
  "/management/medications?view=order",
  "/management/diets",
  "/management/diets?view=order",
  "/management/stock-usage",
  "/management/cashflow",
  "/management/purchasing",
  "/admin",
  "/admin/zones",
  "/admin/enclosures",
  "/admin/website",
  "/admin/medications",
  "/admin/diets",
  "/about",
  "/privacy",
  "/campaigns",
  "/assistant",
  "/bills",
  "/friends/join",
  "/no-access",
  "/operations",
  "/operations/medication-list",
  "/outreach",
  "/outreach/new",
  "/photos/add",
  "/weight/new",
  "/clinic-visits/new",
  "/medical/diets",
  "/medical/photos",
  "/medical/weight",
  "/upcoming-visits",
  "/management/campaigns",
  "/management/campaigns/new",
  "/management/events",
  "/management/events/new",
  "/management/cashflow/fixed-outgoings",
  "/management/donations",
  "/management/donations/new",
  "/management/donations/donors",
  "/management/donations/donors/new",
  "/management/medication-list",
  "/management/recurring-jobs",
  "/management/shelter-friends",
  "/management/shelter-friends/new",
  "/management/translations",
  "/admin/blood-test-types",
  "/admin/facility-map",
  "/admin/immunization-types",
  "/admin/medical-settings",
  "/admin/procedure-types",
  "/admin/recent-changes",
  "/admin/role-draft",
  "/admin/security",
  "/admin/status",
  "/admin/who-does-what",
  "/admin/who-does-what/details",
  "/admin/who-does-what/features",
  "/admin/who-does-what/simulate",
  "/residents/new",
  "/residents/{resident}/deceased",
  "/residents/{resident}/adoption-updates/new",
  "/clinic-visits/{visit}/edit",
  "/diets/{dietRow}/edit",
  "/prescriptions/{rx}/edit",
  "/weight/{weightRow}/edit",
  "/management/donations/{donation}",
  "/management/campaigns/{appeal}",
  "/management/campaigns/{appeal}/preview",
  "/management/events/{event}",
  "/campaigns/{appeal}",
  "/projects/{folder}",
  "/maintenance/{job}",
  "/maintenance/{job}/edit",
  "/residents/{updateResident}/adoption-updates/{updateId}/edit",
  "/e/{enclosure}",
  "/r/{code}",
  "/adopt/stories/{resident}",
  "/appointments",
  "/management/medication-list",
  "/admin/role-draft",
  "/admin/security",
  "/admin/security/verify",
  "/admin/who-does-what/details",
  "/admin/who-does-what/features",
  "/admin/who-does-what/simulate",
  // everyone
  "/manual",
  "/releases",
  "/account/password",
];
// Signed-out public site, checked by publicPass() below.
const PUBLIC_PAGES = ["/", "/adopt", "/adopt/international", "/friends", "/friends/join", "/donate", "/foster", "/volunteer", "/our-work", "/about", "/privacy", "/login", "/login/forgot", "/login/request", "/projects", "/releases"];
const onlyPages = opt("pages");

const env = loadEnv("test");
const ref = projectRef(env);
if (ref !== "qxkmhwybjggxvsfxsxbd") fail(`refusing: ${ref} is not the dev project`);
const base = (args.find((a) => /^https?:/.test(a)) ?? `http://localhost:${readFileSync(join(root, ".port"), "utf8").trim()}`).replace(/\/$/, "");
const supaUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const service = createClient(supaUrl, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
  // Rows written with no shelter header take a null shelter and are refused (0392).
  global: { headers: scriptShelterHeaders(env) },
});

const tag = randomBytes(4).toString("hex");
const made = { users: [], seed: [], links: [] }; // for cleanup, in creation order
let exitCode = 0;

function fail(message) {
  console.error(`check-phone-width: ${message}`);
  process.exit(2);
}

// Every exit after a network call goes through exitWith (scripts/lib/exit.mjs), with the rest of the
// script in an else, because exitWith returns instead of stopping. fail() keeps process.exit(2): it
// runs before any request (env/project guards) or right after a fetch that was refused outright,
// where no keep-alive socket exists to trip libuv, and it is a red either way.
if (args.includes("--clean")) {
  await sweep();
  await exitWith(0);
} else {
  try {
    await fetch(`${base}/login`, { redirect: "manual" });
  } catch {
    fail(`nothing is answering at ${base}. Start it: node scripts/worktree.mjs dev`);
  }

  if (args.includes("--public-only")) {
    await exitWith(await publicPass());
  } else {
    try {
      const ids = await seed();
      const accounts = await makeAccounts(ids.clinic);
      exitCode = await run(ids, accounts);
    } catch (error) {
      console.error(error);
      exitCode = 2;
    } finally {
      if (KEEP) console.log(`\n--keep: seeded rows named "ZZ Width ${tag}…" and ${made.users.length} throwaway login(s) are left in dev.`);
      else await cleanup();
    }
    await exitWith(exitCode);
  }
}

// ---------------------------------------------------------------------------
// Seeding
// ---------------------------------------------------------------------------

/** Insert a row, remember it for cleanup, and return it. */
async function insert(table, row) {
  const { data, error } = await service.from(table).insert(row).select().single();
  if (error) throw new Error(`seeding ${table}: ${error.message}`);
  made.seed.push([table, data.id]);
  return data;
}

async function seed() {
  const LONG_ENCLOSURE = `ZZ Width ${tag} Blue Enclosure 3 (Hallway Small Dogs Only, near the old laundry)`;
  const LONG_CLINIC = `ZZ Width ${tag} Chiang Mai Small Animal Hospital (CMCAH) Faculty of Veterinary Medicine`;
  const zone = await insert("zones", { name: `ZZ Width ${tag} Hallway and Laundry Zone, Small Dogs` });
  const enclosure = await insert("enclosures", { name: LONG_ENCLOSURE, zone_id: zone.id, capacity: 4 });
  const clinic = await insert("clinics", {
    name: LONG_CLINIC,
    contact_info: "+66 53 948 000 / reception@a-very-long-clinic-address-for-a-small-animal-hospital.example.invalid",
  }).catch((error) => (console.warn(`  warning: no clinic row, so clinic pages are skipped (${error.message})`), { id: null }));
  const contact = await insert("contacts", {
    name: `ZZ Width ${tag} Khun Pimchanok Sirikanchanakul-Thanasombat`,
    type: "Carer",
    phone: "+66 81 234 5678",
    email: "pimchanok.sirikanchanakul-thanasombat@a-long-domain-name.example.invalid",
    address: "99/123 Moo 4, Tambon Suthep, Amphoe Mueang Chiang Mai, Chiang Mai 50200, Thailand",
  });
  const resident = await insert("residents", {
    name: `ZZ Width ${tag} Sir Reginald Fluffington-Smythe the Third of Hallway Small Dogs`,
    species: "Dog",
    breed: "Thai Ridgeback cross with a very long breed description",
    intake_date: "2026-01-15",
    resident_code: `ZZ${tag}A`,
  });
  await insert("placement_history", {
    resident_id: resident.id,
    placement_type: "Intake",
    zone_id: zone.id,
    enclosure_id: enclosure.id,
  });
  const ill = await insert("residents", { name: `ZZ Width ${tag} Hospital Patient`, species: "Cat", intake_date: "2026-02-01", resident_code: `ZZ${tag}B` });
  await insert("placement_history", { resident_id: ill.id, placement_type: "Intake", zone_id: zone.id, enclosure_id: enclosure.id, start_date: "2026-02-01T00:00:00Z", end_date: "2026-03-01T00:00:00Z" });
  await insert("placement_history", { resident_id: ill.id, placement_type: "SendToHospital", zone_id: zone.id, enclosure_id: enclosure.id, start_date: "2026-03-01T00:00:00Z" })
    .catch((error) => console.warn(`  warning: could not put a resident in hospital, so the Return from hospital page will be skipped (${error.message})`));
  // A prescription on the living resident, so /prescriptions/{rx}/edit shows the form, not the closed-record notice.
  const med = (await service.from("medication").select("id").limit(1)).data?.[0]?.id;
  const livingRx = med
    ? await insert("prescriptions", { resident_id: resident.id, medication_id: med, start_date: "2026-10-01", notes: `ZZ Width ${tag} a long note to see how the form wraps on a phone` }).catch((error) => (console.warn(`  warning: no living prescription (${error.message})`), null))
    : null;
  // Existing dev rows, for the pages that open one record (read only; never created or deleted here).
  const first = async (table, column = "id") => (await service.from(table).select(column).limit(1)).data?.[0]?.[column] ?? null;
  const update = (await service.from("adoption_updates").select("id, resident_id").limit(1)).data?.[0];
  return {
    resident: resident.id,
    hospitalised: ill.id,
    enclosure: enclosure.id,
    clinic: clinic.id,
    contact: contact.id,
    visit: await first("clinic_visits"),
    dietRow: await first("resident_diets"),
    rx: livingRx?.id ?? (await first("prescriptions")),
    weightRow: await first("weight"),
    donation: await first("donations"),
    appeal: await first("appeals"),
    event: await first("fundraising_events"),
    folder: await first("project_folders"),
    job: await first("maintenance"),
    updateId: update?.id ?? null,
    updateResident: update?.resident_id ?? null,
    code: resident.resident_code,
  };
}

// ---------------------------------------------------------------------------
// Accounts and sessions
// ---------------------------------------------------------------------------

async function makeAccounts(clinicId) {
  const out = {};
  for (const name of roleNames) {
    const spec = ALL_ROLES[name];
    const email = `phonewidth-${name.replace(/_/g, "-")}-${tag}@example.invalid`;
    const password = randomBytes(18).toString("base64url");
    const { data, error } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: `Phone width ${name}` },
    });
    if (error) throw new Error(`creating the ${name} login: ${error.message}`);
    made.users.push(data.user.id);
    const { data: role, error: roleError } = await service.from("roles").select("id").eq("key", spec.configured ?? spec.legacy).eq("shelter_id", scriptShelterHeaders(env)["x-shelter-id"]).single();
    if (roleError) throw new Error(`no role ${spec.configured ?? spec.legacy} in dev: ${roleError.message}`);
    const { error: roleWriteError } = await service.from("user_roles").insert({ user_id: data.user.id, role_id: role.id });
    if (roleWriteError) throw new Error(`giving the ${name} login its role: ${roleWriteError.message}`);
    // A doctor login with no clinic is refused by /appointments: give this one the seeded clinic.
    if (name === "doctor") {
      const doctor = await insert("doctors", { name: `ZZ Width ${tag} Dr Throwaway`, user_id: data.user.id });
      await service.from("doctor_clinics").insert({ doctor_id: doctor.id, clinic_id: clinicId }).then(({ error }) => { if (error) throw error; made.links.push(doctor.id); }).catch((e) => console.warn(`  warning: doctor not linked to a clinic (${e.message})`));
    }
    out[name] = { email, password, userId: data.user.id };
  }
  return out;
}

/** RFC 6238 code for a base32 secret (as scripts/check-two-step-session.mjs). */
function totp(secret) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret.replace(/=+$/, "").toUpperCase()].map((c) => alphabet.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac("sha1", key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/**
 * Lifts the throwaway admin's session to aal2 so /admin/security renders instead of redirecting to /verify:
 * enrols an authenticator app on that login, verifies it with a computed code, then marks it the approved one
 * (app_metadata, service role only). Scoped to this run: the login and its factor are deleted at the end.
 */
async function passTwoStep(ssr, userId) {
  const { data: factor, error } = await ssr.auth.mfa.enroll({ factorType: "totp", friendlyName: `phonewidth ${tag}` });
  if (error) throw new Error(`enrolling 2-step for the throwaway admin: ${error.message}`);
  const { error: verifyError } = await ssr.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(factor.totp.secret) });
  if (verifyError) throw new Error(`verifying 2-step for the throwaway admin: ${verifyError.message}`);
  const { error: metaError } = await service.auth.admin.updateUserById(userId, { app_metadata: { two_step_factor: factor.id } });
  if (metaError) throw new Error(`approving the throwaway admin factor: ${metaError.message}`);
}

/** The session cookies the app's own SSR client would set for a password sign-in. */
async function signInCookies({ email, password, userId }, verified = false) {
  const jar = new Map();
  const ssr = createServerClient(supaUrl, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { error } = await ssr.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`signing in as ${email}: ${error.message}`);
  if (verified) await passTwoStep(ssr, userId);
  return [...jar].map(([name, value]) => ({ name, value, url: base }));
}

// ---------------------------------------------------------------------------
// The measuring
// ---------------------------------------------------------------------------

async function launch() {
  let lastError;
  for (const channel of ["msedge", "chrome"]) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`Couldn't start Edge or Chrome: ${lastError?.message ?? lastError}`);
}

/** Runs in the page. Resolves to the overflow in px and the elements responsible. */
function measureInPage({ tolerance }) {
  const root = document.scrollingElement ?? document.documentElement;
  const overflow = root.scrollWidth - root.clientWidth;
  if (overflow <= tolerance) return { overflow, culprits: [] };

  const viewport = root.clientWidth;
  const clips = (el) => {
    const s = getComputedStyle(el);
    return /(auto|scroll|hidden|clip)/.test(s.overflowX);
  };
  /** A box that sticks out and that nothing between it and the page scrolls or clips. */
  const sticksOut = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.right <= viewport + tolerance) return false;
    for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.display === "none" || s.visibility === "hidden") return false;
      if (s.position === "fixed") return false;
      if (p !== el && p !== document.body && clips(p)) return false;
    }
    return true;
  };
  const describe = (el) => {
    const one = (e) => {
      const cls = typeof e.className === "string" ? e.className.trim().split(/\s+/).filter(Boolean).slice(0, 4).join(".") : "";
      return `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}${cls ? `.${cls}` : ""}`;
    };
    const chain = [];
    for (let p = el; p && p !== document.body && chain.length < 3; p = p.parentElement) chain.unshift(one(p));
    const text = (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 50);
    const r = el.getBoundingClientRect();
    return { path: chain.join(" > "), text, right: Math.round(r.right), width: Math.round(r.width) };
  };

  const main = document.querySelector("main") ?? document.body;
  const out = [...document.querySelectorAll("body *")].filter(
    (el) => !["SCRIPT", "STYLE", "NEXTJS-PORTAL"].includes(el.tagName) && !el.closest("nextjs-portal") && sticksOut(el),
  );
  // The deepest boxes that stick out are what set the width; their parents only follow.
  const deepest = out.filter((el) => !out.some((other) => other !== el && el.contains(other)));
  deepest.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right);
  if (!deepest.length) {
    // Nothing sticks out on its own: a clipping box or an off-screen element is holding the page wide. Name what reaches past the screen, clipped or not.
    const reaching = [...document.querySelectorAll("body *")]
      .filter((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().right > viewport + tolerance)
      .sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right);
    if (reaching.length) return { overflow, inMain: main !== document.body, culprits: reaching.slice(0, 3).map(describe) };
    // Still nothing (a pseudo-element, a transform, an inline box): hide boxes one at a time and name the one whose removal ends the scroll.
    const hit = [...document.querySelectorAll("body *")].filter((el) => !el.closest("nextjs-portal")).reverse().find((el) => {
      const before = el.style.display;
      el.style.display = "none";
      const gone = root.scrollWidth - root.clientWidth <= tolerance;
      el.style.display = before;
      return gone;
    });
    // The first box that does it is the outermost; walk down to the innermost that still does.
    return { overflow, inMain: main !== document.body, culprits: hit ? [describe(hit)] : [] };
  }
  return { overflow, inMain: main !== document.body, culprits: deepest.slice(0, 3).map(describe) };
}

/**
 * Runs in the page. Every visible [data-action] under 44 px either way is a
 * failure; every visible bare <button> under 44 px (not inside a component) is
 * a note. Zero-size boxes are display:none or collapsed, so not on screen.
 */
function measureTapTargets({ tap, tolerance }) {
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    for (let p = el; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.display === "none" || s.visibility === "hidden") return null;
    }
    return r;
  };
  const describe = (el, r) => {
    const label = el.getAttribute("aria-label") || el.getAttribute("title") || (el.textContent ?? "").replace(/\s+/g, " ").trim();
    const region = el.closest("main, header, nav, dialog, [role=dialog]")?.tagName.toLowerCase() ?? "page";
    return { label: label.slice(0, 40), region, width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10 };
  };
  const small = (r) => r.width < tap - tolerance || r.height < tap - tolerance;
  const failures = [];
  let components = 0;
  for (const el of document.querySelectorAll("[data-action]")) {
    const r = shown(el);
    if (!r) continue;
    components += 1;
    if (small(r)) failures.push({ component: el.getAttribute("data-action"), ...describe(el, r) });
  }
  const notes = [];
  let bare = 0;
  for (const el of document.querySelectorAll("button, input[type=submit], input[type=button]")) {
    if (el.closest("[data-action]") || el.closest("nextjs-portal")) continue;
    const r = shown(el);
    if (!r) continue;
    bare += 1;
    if (small(r)) notes.push(describe(el, r));
  }
  return { components, bare, failures, notes };
}

/**
 * Focus each text box, select and textarea in turn and re-measure. A control
 * can be fine as loaded and widen the page the moment it is tapped (a
 * `field-sizing: content` textarea with a long placeholder did, 2026-10-07),
 * which a measure of the untouched page cannot see. Returns the first field that
 * pushes the page past the screen, or the widest overflow seen as 0.
 */
async function checkFocus(page) {
  const count = await page
    .evaluate(() => document.querySelectorAll("main textarea, main input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]), main select").length)
    .catch(() => 0);
  for (let i = 0; i < Math.min(count, 60); i++) {
    const field = await page
      .evaluate((n) => {
        const el = document.querySelectorAll("main textarea, main input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]), main select")[n];
        if (!el || el.disabled || el.getBoundingClientRect().width === 0) return null;
        el.focus({ preventScroll: true });
        return `${el.tagName.toLowerCase()}${el.name ? `[name=${el.name}]` : el.id ? `#${el.id}` : ""}`;
      }, i)
      .catch(() => null);
    if (!field) continue;
    await page.waitForTimeout(60);
    const m = await page.evaluate(measureInPage, { tolerance: TOLERANCE }).catch(() => null);
    if (m && m.overflow > TOLERANCE) return { overflow: m.overflow, culprits: m.culprits, field };
  }
  await page.evaluate(() => document.activeElement?.blur?.()).catch(() => {});
  return { overflow: 0, culprits: [] };
}

async function settle(page) {
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  // A page still streaming reports the loading skeleton's width (docs/decisions/2026-10-03-phone-width.md):
  // wait until nothing in main says it is busy.
  await page
    .waitForFunction(() => !document.querySelector('[aria-busy="true"], [data-loading], .animate-pulse'), null, { timeout: 8_000 })
    .catch(() => {});
  await page.waitForTimeout(250);
}

function progress(r) {
  seen += 1;
  const why = r.why ? `  (${r.why})` : "";
  console.log(`  [${seen}/${planned}] ${r.role} ${r.locale} ${r.path} -> ${r.kind}${why}`);
}

async function run(ids, accounts) {
  const browser = await launch();
  const results = []; // { role, locale, path, kind: ok|overflow|skipped|warning, ... }
  const baseCount = (onlyPages ?? PAGES).length;
  planned = roleNames.length * locales.length * baseCount;
  console.log(
    `Planned: ${roleNames.length} role(s) x ${locales.length} locale(s) x ${baseCount} page(s) = ${planned} signed-in page views` +
      (onlyPages ? "" : " (N grows as each login's own nav links are found)") +
      (NO_PUBLIC ? ", no public pass (--no-public)" : `, then the public pass (${PUBLIC_PAGES.length} pages + a resident, a story and the phone menu, per locale)`) +
      ". Output is one line per page view.",
  );
  try {
    for (const roleName of roleNames) {
      const cookies = await signInCookies(accounts[roleName], roleName === "admin");
      for (const locale of locales) {
        const context = await browser.newContext({ viewport: { width: WIDTH, height: PHONE ? 800 : 900 }, isMobile: TOUCH && WIDTH < 1024, hasTouch: TOUCH, deviceScaleFactor: 1 });
        await context.addCookies([...cookies, { name: "locale", value: locale, url: base }]);
        const page = await context.newPage();

        const targets = new Set(PAGES.map((p) => fill(p, ids)).filter(Boolean));
        // The role's own nav, so a page added after this list was written is covered too.
        await page.goto(`${base}/home`).catch(() => {});
        await settle(page);
        const navLinks = await page
          .evaluate(() => [...document.querySelectorAll("nav a[href^='/']")].map((a) => a.getAttribute("href")))
          .catch(() => []);
        for (const href of navLinks) if (href && !href.startsWith("/api/") && !href.includes("#")) targets.add(href);

        const todo = onlyPages ? onlyPages.map((p) => fill(p, ids)).filter(Boolean) : [...targets];
        planned += todo.length - baseCount;
        for (const target of todo) {
          const r = await checkPage(page, { roleName, locale, target });
          results.push(r);
          progress(r);
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  const code = report(results);
  return NO_PUBLIC ? code : (await publicPass()) || code;
}

/**
 * The public website, signed out, English and Thai
 * (docs/decisions/2026-10-14-public-site-phone-polish.md). Unlike the staff
 * pages above these are plain links and buttons, not shared components, so
 * every visible link or button inside <main> under 44 px tall is a FAIL here,
 * and so is the phone menu: it must show the "Talk to us" panel without
 * scrolling at 375 x 667 (the hard case).
 */

async function publicPass() {
  const browser = await launch();
  let failures = 0;
  try {
    for (const locale of locales) {
      const context = await browser.newContext({ viewport: { width: WIDTH, height: 667 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
      await context.addCookies([{ name: "locale", value: locale, url: base }]);
      const page = await context.newPage();
      const targets = [...PUBLIC_PAGES];
      // A resident and a story, found the way a visitor would.
      for (const [list, pattern] of [["/adopt", /^\/adopt\/[0-9a-f-]{36}$/], ["/our-work", /^\/our-work\/[0-9a-f-]{36}$/]]) {
        await page.goto(`${base}${list}`, { waitUntil: "domcontentloaded", timeout: 60_000 }).catch(() => {});
        await settle(page);
        const hrefs = await page.evaluate(() => [...document.querySelectorAll("main a")].map((a) => a.getAttribute("href") ?? "")).catch(() => []);
        const one = hrefs.find((h) => pattern.test(h));
        if (one) targets.push(one);
      }
      for (const [i, target] of targets.entries()) {
        console.log(`  [public ${locale} ${i + 1}/${targets.length}] ${target}`);
        try {
          await page.goto(`${base}${target}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
        } catch (error) {
          console.log(`  warning  public ${locale} ${target}  (did not load: ${error.message.split("\n")[0]})`);
          continue;
        }
        await settle(page);
        // The public site is not a signed-in page, so it never went through checkPage: look for a sideways scroll here too.
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth).catch(() => 0);
        if (wide > TOLERANCE) {
          failures += 1;
          console.log(`
FAIL  public ${locale} ${target}  scrolls sideways by ${wide} px at ${WIDTH} px`);
        }
        if (SHOTS) {
          mkdirSync(SHOTS, { recursive: true });
          const h = await page.evaluate(() => document.documentElement.scrollHeight).catch(() => 2000);
          await page.screenshot({ path: join(SHOTS, `public-${locale}-${target.replace(/[^a-z0-9]+/gi, "_")}.png`), clip: { x: 0, y: 0, width: WIDTH, height: Math.min(h, 2000) } }).catch(() => {});
        }
        const small = await page
          .evaluate((tap) => {
            const out = [];
            for (const el of document.querySelectorAll("main a, main button")) {
              const r = el.getBoundingClientRect();
              if (r.width === 0 || r.height === 0) continue;
              if (r.height < tap - 0.5) out.push(`"${(el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40)}" ${Math.round(r.width)} x ${Math.round(r.height)}`);
            }
            return out;
          }, TAP)
          .catch(() => []);
        for (const line of small) {
          failures += 1;
          console.log(`\nFAIL  public ${locale} ${target}  ${line} px is under ${TAP} at ${WIDTH} px`);
        }
      }
      // The phone menu: Talk to us must be on screen without scrolling.
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 60_000 }).catch(() => {});
      await settle(page);
      await page.locator("button[aria-controls]:visible").first().click().catch(() => {});
      await page.waitForTimeout(400);
      const menu = await page
        .evaluate(() => {
          const d = document.querySelector("[role=dialog]");
          if (!d) return null;
          const talk = [...d.querySelectorAll("a")].filter((a) => a.closest(".bg-site-cream"));
          return { bottoms: talk.map((a) => Math.round(a.getBoundingClientRect().bottom)), height: innerHeight };
        })
        .catch(() => null);
      if (!menu) console.log(`  warning  public ${locale} phone menu did not open`);
      else if (!menu.bottoms.length || menu.bottoms.some((b) => b > menu.height)) {
        failures += 1;
        console.log(`\nFAIL  public ${locale} phone menu: Talk to us is not fully on screen at ${WIDTH} x 667 (bottoms ${menu.bottoms.join(", ")}, screen ${menu.height})`);
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
  console.log(failures ? `\n${failures} public-page control(s) or menu check(s) failed.` : "\nPublic pages: every link and button in the page is at least 44 px, and the phone menu shows Talk to us.");
  return failures ? 1 : 0;
}

function fill(template, ids) {
  let missing = false;
  const out = template.replace(/\{(\w+)\}/g, (_, key) => {
    if (!ids[key]) missing = true;
    return ids[key] ?? "";
  });
  return missing ? null : out;
}

async function checkPage(page, { roleName, locale, target }) {
  const where = { role: roleName, locale, path: target };
  let response;
  try {
    response = await page.goto(`${base}${target}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  } catch (error) {
    return { ...where, kind: "warning", why: `did not load: ${error.message.split("\n")[0]}` };
  }
  await settle(page);
  const wanted = new URL(target, base).pathname;
  const landed = new URL(page.url()).pathname;
  if (landed !== wanted) return { ...where, kind: "skipped", why: `redirected to ${landed}` };
  const status = response?.status() ?? 0;
  if (status === 404) return { ...where, kind: "skipped", why: "404 for this role" };
  if (status >= 500) return { ...where, kind: "warning", why: `server error ${status}` };
  // Next's not-found page can answer 200 in some setups.
  const notFound = await page.evaluate(() => /could not be found|This page could not be found/i.test(document.querySelector("main")?.textContent ?? "")).catch(() => false);
  if (notFound) return { ...where, kind: "skipped", why: "not found" };
  // Pages judged desktop-only show a notice at phone width with a Show anyway button (LargerScreenNotice); an admin who presses it must get a usable page, so press it before measuring.
  for (const b of await page.locator("main [role=note] button").all()) await b.click().catch(() => {});
  await settle(page);
  if (SHOTS) {
    // --shots=<dir>: keep what each page looks like (first 2000 px), for the by-eye pass overflow checks cannot do.
    mkdirSync(SHOTS, { recursive: true });
    const h = await page.evaluate(() => document.documentElement.scrollHeight).catch(() => 2000);
    await page.screenshot({ path: join(SHOTS, `${WIDTH}-${roleName}-${locale}-${target.replace(/[^a-z0-9]+/gi, "_")}.png`), fullPage: true }).catch(() => {});
  }
  let m;
  try {
    m = await page.evaluate(measureInPage, { tolerance: TOLERANCE });
  } catch (error) {
    return { ...where, kind: "warning", why: `could not measure: ${error.message.split("\n")[0]}` };
  }
  let t;
  try {
    t = await page.evaluate(measureTapTargets, { tap: TAP, tolerance: TAP_TOLERANCE });
  } catch (error) {
    return { ...where, kind: "warning", why: `could not measure tap targets: ${error.message.split("\n")[0]}` };
  }
  const tap = { components: t.components, bare: t.bare, small: TOUCH ? t.failures : [], notes: TOUCH ? t.notes : [] };
  if (m.overflow > TOLERANCE) return { ...where, kind: "overflow", overflow: m.overflow, culprits: m.culprits, ...tap };
  // Only a page that fits unfocused is worth focusing: an overflowing one is already red.
  const f = await checkFocus(page);
  const zoom = await page.evaluate(() => [...document.querySelectorAll("main textarea, main select, main input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=button]):not([type=submit]):not([type=reset]):not([type=image])")].filter((el) => el.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => el.name || el.id || el.tagName.toLowerCase())).catch(() => []);
  tap.zoom = PHONE ? zoom : [];
  if (f.overflow > TOLERANCE) return { ...where, kind: "overflow", overflow: f.overflow, culprits: f.culprits, focused: f.field, ...tap };
  if (tap.small.length) return { ...where, kind: "small", ...tap };
  return { ...where, kind: "ok", ...tap };
}

// ---------------------------------------------------------------------------
// Reporting
// ---------------------------------------------------------------------------

function report(results) {
  const by = (kind) => results.filter((r) => r.kind === kind);
  const label = (r) => `${r.role} ${r.locale} ${r.path}`;
  for (const r of by("ok")) if (VERBOSE) console.log(`  ok       ${label(r)}`);
  for (const r of by("skipped")) if (VERBOSE) console.log(`  skipped  ${label(r)}  (${r.why})`);
  for (const r of by("warning")) console.log(`  warning  ${label(r)}  (${r.why})`);

  // One line per page and overflow, not per role: the same page fails the same way for several roles.
  const bad = by("overflow");
  for (const r of bad) {
    console.log(`\nFAIL  ${label(r)}  scrolls sideways by ${r.overflow} px at ${WIDTH} px${r.focused ? ` once ${r.focused} is focused` : ""}`);
    if (!r.culprits.length) console.log("      (no single element found: the overflow may come from a transform or a pseudo-element)");
    for (const c of r.culprits) console.log(`      ${c.path}  — right edge ${c.right} px, ${c.width} px wide${c.text ? `  "${c.text}"` : ""}`);
  }

  // Tap targets, on every measured view (an overflowing page is measured too).
  // Grouped by page + component + label, with the roles and languages that saw it.
  const measuredViews = results.filter((r) => r.kind === "ok" || r.kind === "overflow" || r.kind === "small");
  // `across`: fold the same control on many pages (the app header's buttons) into one entry.
  const group = (pick, across = false) => {
    const map = new Map();
    for (const r of measuredViews)
      for (const c of r[pick]) {
        const key = `${across ? `${c.width}x${c.height}` : r.path}|${c.component ?? ""}|${c.region}|${c.label}`;
        const g = map.get(key) ?? { path: r.path, paths: new Set(), c, views: [] };
        g.paths.add(r.path);
        g.views.push(`${r.role}/${r.locale}`);
        map.set(key, g);
      }
    return [...map.values()];
  };
  const zooming = results.filter((r) => r.zoom?.length);
  for (const r of zooming)
    console.log(`
FAIL  ${label(r)}  ${r.zoom.join(", ")} has type under 16 px: iPhone Safari zooms the page in when it is tapped, and the page then scrolls sideways`);
  const smallActions = group("small");
  for (const g of smallActions) {
    console.log(`\nFAIL  ${g.path}  ${g.c.component} "${g.c.label}" (in ${g.c.region}) is ${g.c.width} x ${g.c.height} px at ${WIDTH} px, under ${TAP}`);
    console.log(`      seen by ${[...new Set(g.views)].join(", ")}`);
  }
  const notes = group("notes", true).sort((a, b) => b.paths.size - a.paths.size);
  if (notes.length) {
    console.log(`\nnote: ${notes.length} bare <button>(s) under ${TAP} px that no shared component renders (not failed: a button may be a stepper or a chip, not an action):`);
    for (const g of notes.slice(0, VERBOSE ? notes.length : 25))
      console.log(`      "${g.c.label}" (in ${g.c.region}) ${g.c.width} x ${g.c.height} px  on ${g.paths.size} page(s)${g.paths.size > 1 ? `, e.g. ${[...g.paths][0]}` : `: ${g.path}`}`);
    if (!VERBOSE && notes.length > 25) console.log(`      … and ${notes.length - 25} more (--verbose lists them all)`);
  }

  const measured = measuredViews.length;
  const components = measuredViews.reduce((n, r) => n + r.components, 0);
  console.log(
    `\n${measured} page view(s) measured (${roleNames.join(", ")}; ${locales.join(" + ")}), ${by("skipped").length} skipped because the role cannot open them, ${by("warning").length} warning(s).`,
  );
  console.log(TOUCH ? `${components} component action(s) measured for tap size.` : `Width ${WIDTH}: not a touch screen, so tap size and type size are not judged.`);
  console.log(bad.length ? `${bad.length} page view(s) overflow.` : "No page scrolls sideways.");
  if (PHONE) console.log(zooming.length ? `${zooming.length} page view(s) have a text box, select or textarea under 16 px.` : "No text box, select or textarea is under 16 px (iPhone zoom on tap).");
  if (TOUCH) console.log(smallActions.length ? `${smallActions.length} component action(s) under ${TAP} px.` : `Every component action is at least ${TAP} px.`);
  return bad.length || smallActions.length || zooming.length ? 1 : 0;
}

// ---------------------------------------------------------------------------
// Cleanup
// ---------------------------------------------------------------------------

async function cleanup() {
  for (const id of made.links) await service.from("doctor_clinics").delete().eq("doctor_id", id);
  // Children before parents: placements, then residents, then the rest, newest first.
  for (const id of made.seed.filter(([t]) => t === "residents").map(([, i]) => i)) {
    await service.from("placement_history").delete().eq("resident_id", id);
  }
  for (const [table, id] of [...made.seed].reverse()) {
    const { error } = await service.from(table).delete().eq("id", id);
    if (error) console.warn(`  cleanup: could not delete ${table} ${id}: ${error.message}`);
  }
  for (const id of made.users) {
    await service.from("user_roles").delete().eq("user_id", id);
    const { error } = await service.auth.admin.deleteUser(id);
    if (error) console.warn(`  cleanup: could not delete login ${id}: ${error.message}`);
  }
}

/**
 * --clean: sweeps what a *killed* run left behind. A run's rows carry "ZZ Width"
 * or "phonewidth-", but so do those of another session mid-run, so only rows
 * older than an hour are removed; a live run finishes well inside that. Every
 * row or login removed is printed, so the sweep can be audited afterwards.
 */
async function sweep() {
  const cutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  console.log(`  sweeping rows created before ${cutoff} (younger ones may belong to a run in progress)`);
  const { data: residents } = await service
    .from("residents").select("id").like("name", "ZZ Width %").lt("created_at", cutoff);
  for (const { id } of residents ?? []) await service.from("placement_history").delete().eq("resident_id", id);
  for (const table of ["residents", "contacts", "clinics", "enclosures", "zones"]) {
    const { data, error } = await service
      .from(table).delete().like("name", "ZZ Width %").lt("created_at", cutoff).select("id, name");
    if (error) console.log(`  ${table}: ${error.message}`);
    else {
      console.log(`  ${table}: ${data.length} removed`);
      for (const row of data) console.log(`    ${row.name} (${row.id})`);
    }
  }
  const { data } = await service.auth.admin.listUsers({ perPage: 200 });
  const stale = data?.users.filter((u) => u.email?.startsWith("phonewidth-") && u.created_at < cutoff) ?? [];
  const young = (data?.users.filter((u) => u.email?.startsWith("phonewidth-")).length ?? 0) - stale.length;
  for (const user of stale) {
    await service.from("user_roles").delete().eq("user_id", user.id);
    await service.auth.admin.deleteUser(user.id);
    console.log(`  login ${user.email} removed`);
  }
  if (young > 0) console.log(`  ${young} newer phonewidth- login(s) left alone`);
}
