// THE ONE PATH that files a doctor's/visit report: find the clinic visit already recorded on the day, or create it,
// and attach the document to it as attachments.purpose = 'report' (0220). Pure SQL building: no network, no Drive.
//
// `#vdocl` (scripts/load-visit-docs.mjs) uses it, and `#mdocs` t3 (the medical@ queue) MUST reuse it rather than grow a
// write path of its own: one door, so a report that arrives twice, or from two doors, makes one visit and one attachment
// (`#obvst` t2: whichever document arrives second attaches to the event the first one recorded).
//
// WHAT IS RECORDED, so a later model re-run cannot quietly overwrite a person's edit:
//   - the visit made here says so in its notes ("Added by <source> from ...") and is created_by the actor;
//   - the attachment's caption carries `[sha256:<16 hex>]`, which is also the idempotency key.
// The original file is kept (the caller puts the bytes on Drive; this only records the reference).

const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);

// The FALLBACK only: callers pass the shelter's own zone (scripts/lib/shelter-zone.mjs, #regst t9). src/ callers still get this.
export const SHELTER_TZ = "Asia/Bangkok";
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The marker that makes a re-run recognisable. */
export const hashMarker = (sha256) => `[sha256:${String(sha256).slice(0, 16)}]`;

/** Plan problems that need no database. Empty means the shape is fine. */
export function reportPlanProblems({ date, hash, fileName, visit }) {
  const p = [];
  if (!ISO.test(date ?? "")) p.push(`date "${date}" is not YYYY-MM-DD.`);
  if (!/^[0-9a-f]{16,64}$/i.test(hash ?? "")) p.push("hash (sha256 of the file) is required.");
  if (!fileName) p.push("file name is required.");
  if (visit && typeof visit === "object" && !visit.id && !visit.create) p.push("visit must be { id } or { create }, or left out to find or create.");
  if (visit?.id && !UUID.test(visit.id)) p.push(`visit.id ${visit.id} is not an id.`);
  return p;
}

/** SQL that finds this file already attached to the resident (any visit): the idempotency check. */
export const alreadyAttachedSql = (residentId, hash) => `
  select a.id as attachment_id, a.owner_id as visit_id from attachments a
  join clinic_visits v on v.id = a.owner_id
  where a.owner_type = 'clinic_visit' and a.purpose = 'report' and v.resident_id = ${q(residentId)}
    and a.caption like ${q(`%${hashMarker(hash)}%`)} limit 1`;

/** SQL listing the non-archived visits on that shelter-local day, for find-or-create. */
export const visitsOnDaySql = (residentId, date, zone = SHELTER_TZ) => `
  select v.id, c.name as clinic, v.reason, to_char(v.appointment_date at time zone ${q(zone)}, 'HH24:MI') as at
  from clinic_visits v left join suppliers c on c.id = v.clinic_id
  where v.resident_id = ${q(residentId)} and v.archived_at is null
    and (v.appointment_date at time zone ${q(zone)})::date = ${q(date)}
  order by v.appointment_date`;

/**
 * Decide what to do from what the database said. `existing` = visitsOnDaySql rows, `already` = alreadyAttachedSql row.
 * Returns { action: 'skip'|'attach'|'create'|'ask', ... }. Never guesses between two visits: it asks.
 */
export function decideVisit({ existing, already, visit }) {
  if (already) return { action: "skip", reason: "this file is already attached to a visit", visitId: already.visit_id, attachmentId: already.attachment_id };
  if (visit?.id) {
    const hit = existing.find((v) => v.id === visit.id);
    return hit ? { action: "attach", visitId: hit.id } : { action: "ask", question: `Visit ${visit.id} is not one of the visits on that day; which visit is meant?` };
  }
  if (existing.length === 1 && !visit?.create) return { action: "attach", visitId: existing[0].id };
  if (existing.length > 1) return { action: "ask", question: `There are ${existing.length} visits that day (${existing.map((v) => `${v.id} ${v.clinic ?? "no clinic"} ${v.at}`).join("; ")}): which one is this report for?` };
  if (!visit?.create) return { action: "ask", question: "No visit is recorded that day. Which clinic (and time) should the new visit have?" };
  if (existing.length && visit.create) return { action: "ask", question: "A visit already exists that day; use it (give visit.id) rather than creating a second." };
  return { action: "create", create: visit.create };
}

/**
 * The write, as one SQL string for the caller to wrap in begin…commit/rollback. The caller has already set app.actor and the
 * shelter header. `decision` is decideVisit()'s answer with action attach|create.
 */
export function reportWriteSql({ decision, resident, actor, date, source, fileName, driveFileId, hash, note, zone = SHELTER_TZ }) {
  const caption = `${note ? `${note} ` : ""}${hashMarker(hash)}`.trim();
  const visitCte =
    decision.action === "attach"
      ? `select ${q(decision.visitId)}::uuid as id`
      : `insert into clinic_visits (resident_id, clinic_id, appointment_date, reason, notes, status, created_by)
         values (${q(resident.id)}, ${q(decision.create.clinic)}, (${q(`${decision.create.at}:00`)}::timestamp at time zone ${q(zone)}),
                 ${q(decision.create.reason || "Vet visit")}, ${q(`Added by ${source} from the document "${fileName}".`)}, 'completed', ${q(actor)})
         returning id`;
  return `
    with v as (${visitCte}),
    a as (
      insert into attachments (owner_type, owner_id, sub_folder, drive_file_id, file_name, date_taken, purpose, caption, uploaded_by)
      select 'clinic_visit', v.id, 'Medical', ${q(driveFileId)}, ${q(fileName)}, ${q(date)}::date, 'report', ${q(caption)}, ${q(actor)} from v
      returning id, owner_id
    )
    select (select id from v) as visit_id, (select id from a) as attachment_id;`;
}
