import { createHash, timingSafeEqual } from "node:crypto";
import PostalMime from "postal-mime";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { ensureMedicalInboxFolder, getDriveClient, uploadImageToFolder } from "@/lib/google/drive";
import { checkFileSignature } from "@/lib/uploads/file-signature";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads/limits";
import { todayIso } from "@/lib/format";
import { isInlineNoise } from "@/lib/bills/email-intake";

/**
 * POST /api/medical/email: an emailed medical document, handed over by the Worker (worker/bills-email.mjs, #mdocs t3).
 * Each acceptable attachment becomes ONE row in medical_inbox with the original kept on Drive. IT FILES NOTHING: a person does that
 * on /medical/triage. A message that files nothing leaves a row in medical_email_refusals, shown on that page.
 * Bearer-authenticated with the service-role key, like /api/bills/email; the proxy lets this path through signed out.
 */
export const dynamic = "force-dynamic";

const ACCEPTED = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"]);
const digest = (s: string) => createHash("sha256").update(s).digest();
const NO_STORE = { "cache-control": "no-store" };

function authorised(request: Request): boolean {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token || !key) return false;
  return timingSafeEqual(digest(token), digest(key));
}

const clip = (s: string | null | undefined, n: number) => (s ? s.slice(0, n) : null);
const toBytes = (c: ArrayBuffer | Uint8Array | string): Uint8Array =>
  typeof c === "string" ? new TextEncoder().encode(c) : c instanceof Uint8Array ? c : new Uint8Array(c);

export async function POST(request: Request) {
  if (!authorised(request)) return Response.json({ error: "Not authorised." }, { status: 401, headers: NO_STORE });
  const shelterId = await actingShelterId();
  if (!shelterId) return Response.json({ error: "No shelter." }, { status: 400, headers: NO_STORE });

  const rawBytes = new Uint8Array(await request.arrayBuffer());
  const envFrom = clip(request.headers.get("x-email-from"), 320);
  const envTo = clip(request.headers.get("x-email-to"), 320);
  const db = createAdminClient({ shelterId });
  const refuse = (row: { email_from: string | null; email_subject?: string | null; reason: string }) =>
    db.from("medical_email_refusals").insert({ shelter_id: shelterId, email_to: envTo, size_bytes: rawBytes.length, ...row, reason: row.reason.slice(0, 1000) });

  let parsed;
  try {
    parsed = await PostalMime.parse(rawBytes);
  } catch (err) {
    await refuse({ email_from: envFrom, reason: "The email could not be read, so nothing was filed. Ask the sender to attach the document and send it again." });
    console.error(`medical-email: unreadable message: ${(err as Error).message}`);
    return Response.json({ ok: false, filed: 0, refused: 1 }, { headers: NO_STORE });
  }

  const from = clip(parsed.from?.address ?? envFrom, 320);
  const subject = clip(parsed.subject, 500);
  const messageId = clip(parsed.messageId, 900) ?? `sha256:${createHash("sha256").update(rawBytes).digest("hex")}`;
  const attachments = (parsed.attachments ?? []).filter(
    (a) => !isInlineNoise({ disposition: a.disposition, mimeType: a.mimeType, size: toBytes(a.content).length }),
  );
  const refused: string[] = [];
  let filed = 0;
  let already = 0;
  let n = 0;

  for (const a of attachments) {
    n += 1;
    const name = (a.filename || `document-${n}`).replace(/[\\/]/g, "_").slice(0, 200);
    const bytes = toBytes(a.content);
    if (bytes.length > MAX_UPLOAD_BYTES) {
      refused.push(`${name} is larger than ${Math.round(MAX_UPLOAD_BYTES / 1048576)} MB.`);
      continue;
    }
    const file = new File([bytes as BlobPart], name, { type: a.mimeType });
    const mimeType = await checkFileSignature(file, ACCEPTED);
    if (!mimeType) {
      refused.push(`${name} is not a PDF or a photo.`);
      continue;
    }
    const key = `${messageId}#${n}`;
    const { data: existing } = await db.from("medical_inbox").select("id").eq("shelter_id", shelterId).eq("email_message_id", key).limit(1);
    if (existing?.length) {
      already += 1;
      continue;
    }
    try {
      const drive = getDriveClient();
      const folderId = await ensureMedicalInboxFolder(drive, todayIso().slice(0, 7));
      const driveFileId = await uploadImageToFolder(drive, folderId, { name, mimeType, content: file });
      const { error } = await db.from("medical_inbox").insert({
        shelter_id: shelterId,
        source: "email",
        email_from: from,
        email_to: envTo,
        email_subject: subject,
        email_message_id: key,
        drive_file_id: driveFileId,
        file_name: name,
        mime_type: mimeType,
        size_bytes: bytes.length,
        // The content hash is what makes filing the same report twice recognisable (scripts/lib/visit-report-file.mjs).
        fields: { sha256: createHash("sha256").update(bytes).digest("hex") },
      });
      if (error) {
        try {
          await drive.deleteFile(driveFileId);
        } catch {
          // best effort
        }
        // Two deliveries at once: the other one made the row.
        if (error.code === "23505") {
          already += 1;
          continue;
        }
        throw new Error(error.message);
      }
      filed += 1;
    } catch (err) {
      console.error(`medical-email: filing failed: ${(err as Error).message}`);
      return Response.json({ error: "filing_failed" }, { status: 500, headers: NO_STORE });
    }
  }

  if (attachments.length === 0) await refuse({ email_from: from, email_subject: subject, reason: "The email had no attachment, so there was nothing to file. Documents must be attached as a PDF or photo." });
  else if (refused.length) await refuse({ email_from: from, email_subject: subject, reason: refused.join(" ") });
  return Response.json({ ok: true, filed, already, refused: refused.length }, { headers: NO_STORE });
}
