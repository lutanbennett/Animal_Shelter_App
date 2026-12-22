// The shelter's time zone for a script (#regst t9, time-zone step 5). One helper, so no loader keeps its own copy.
// Order: --time-zone <zone> argument, then the shelter's own `shelters.time_zone` (step 3), then Bangkok, said out loud.
// `query(sql)` is the loader's own read-only SQL function returning rows. Returns { zone, source }.
export const FALLBACK_ZONE = "Asia/Bangkok";

export function isZone(z) {
  try { new Intl.DateTimeFormat("en-CA", { timeZone: z }); return typeof z === "string" && z.length > 0; } catch { return false; }
}

/** The value after --time-zone, or undefined. Throws on an unknown zone, so a typo cannot silently date records wrongly. */
export function zoneArg(argv) {
  const i = argv.indexOf("--time-zone");
  if (i < 0) return undefined;
  const z = argv[i + 1];
  if (!z || !isZone(z)) throw new Error(`--time-zone needs an IANA zone such as Asia/Bangkok (got ${z ?? "nothing"}); nothing was done.`);
  return z;
}

export async function resolveShelterZone({ argv = [], query, shelterId }) {
  const given = zoneArg(argv);
  if (given) return { zone: given, source: "--time-zone argument" };
  if (query && shelterId) {
    const rows = await query(`select time_zone from public.shelters where id = '${String(shelterId).replace(/'/g, "''")}'`);
    const z = rows?.[0]?.time_zone;
    if (z && isZone(z)) return { zone: z, source: "the shelter's own setting" };
  }
  return { zone: FALLBACK_ZONE, source: `fallback (no shelter setting found)` };
}

/** "+07:00" style offset of `zone` at `instant` (a Date or ms). Half-hour and 45-minute zones included. */
export function offsetAt(zone, instant = Date.now()) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" }).formatToParts(new Date(instant));
  const raw = p.find((x) => x.type === "timeZoneName")?.value ?? "GMT";
  return raw === "GMT" ? "+00:00" : raw.replace("GMT", "");
}

export const zoneLine = ({ zone, source }) => `time zone: ${zone} (${source})`;
