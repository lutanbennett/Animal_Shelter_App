import { uploadFileName } from "@/lib/google/drive-names";
import { createHash, timingSafeEqual } from "node:crypto";
import PostalMime from "postal-mime";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { getDriveClient, ensureBillsFolder, uploadImageToFolder } from "@/lib/google/drive";
import { billAttachmentDate, billNameDate, billFolderPath, postedBillDate } from "@/lib/bills/date-precision";
import { checkFileSignature } from "@/lib/uploads/file-signature";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads/limits";
import { holdable, holdAttachment, isHeld, markConnected } from "@/lib/holding/email-holding";
import { bounceReason, fileOrHold, type Refusal } from "@/lib/holding/hold-file";
import { todayIso } from "@/lib/format";
import { isInlineNoise, looksLikeSlip, refusalReason } from "@/lib/bills/email-intake";
import { capEmailBody } from "@/lib/holding/email-body";
import { authenticatedDomains, checkSender, trustedAuthResults } from "@/lib/bills/sender-check";

/**
 * POST /api/bills/email: an emailed invoice, handed over by the Worker's email() handler (worker/index.mjs, #vmail t3).
 * The body is the raw message. The Worker has already matched bills.<shelter key>@ to a shelter and sent it as x-shelter-id.
 * Each acceptable attachment becomes ONE card in the Bills inbox, source "email", sender and date recorded. IT CREATES NO BILL.
 * A card whose SIGNED domain is one a supplier records arrives with that supplier filled in (#vmail t4); the rest are held apart.
 * A message that files nothing leaves a row in bills_email_refusals, shown on the Bills page to holders of bills.all.
 * While the shelter's Drive is DISCONNECTED (not never connected) the file is held in the platform's Drive and the email accepted
 * (#emhld t2, src/lib/holding/); past the 7 days or the cap it answers 422 with the reason the Worker puts in the bounce.
 * Bearer-authenticated with the service-role key (the staged-sweep shape); the proxy lets this path through signed out.
 */
export const dynamic = "force-dynamic";

const ACCEPTED = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"]); // = ALLOWED_MIME_TYPES in bills/upload.ts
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

export async function POST(request: Request) {
  if (!authorised(request)) return Response.json({ error: "Not authorised." }, { status: 401, headers: NO_STORE });
  const shelterId = await actingShelterId();
  if (!shelterId) return Response.json({ error: "No shelter." }, { status: 400, headers: NO_STORE });

  const rawBytes = new Uint8Array(await request.arrayBuffer());
  const envFrom = clip(request.headers.get("x-email-from"), 320);
  const envTo = clip(request.headers.get("x-email-to"), 320);
  const db = createAdminClient({ shelterId });

  let parsed;
  try {
    parsed = await PostalMime.parse(rawBytes);
  } catch (err) {
    await db.from("bills_email_refusals").insert({ shelter_id: shelterId, email_from: envFrom, email_to: envTo, size_bytes: rawBytes.length, reason: "The email could not be read, so nothing was filed. Ask the sender to attach the invoice and send it again." });
    console.error(`bills-email: unreadable message: ${(err as Error).message}`);
    return Response.json({ ok: false, filed: 0, refused: 1 }, { headers: NO_STORE });
  }

  const from = clip(parsed.from?.address ?? envFrom, 320);
  const subject = clip(parsed.subject, 500);
  const received = parsed.date && !Number.isNaN(Date.parse(parsed.date)) ? new Date(parsed.date).toISOString() : new Date().toISOString();
  const messageId = clip(parsed.messageId, 900) ?? `sha256:${createHash("sha256").update(rawBytes).digest("hex")}`;

  // The body is kept once per message: on the first card made, else on the refusal row (#nodoc t54). Never overwritten, never read into other fields.
  const body = capEmailBody(parsed.text);
  let bodyKept = false;
  const attachments = (parsed.attachments ?? []).filter((a) => !isInlineNoise({ disposition: a.disposition, mimeType: a.mimeType, size: byteLength(a.content) }));
  const refused: string[] = [];
  let filed = 0;
  let already = 0;
  let held = 0;
  let refusal: Refusal | null = null;
  let n = 0;

  // The sender, from what the receiving server verified, never from From.
  const authResults = trustedAuthResults(parsed.headers ?? []);
  const { data: suppliers, error: suppliersError } = await db.from("suppliers").select("id, email_domains").eq("shelter_id", shelterId).is("archived_at", null).not("email_domains", "eq", "{}");
  if (suppliersError) {
    console.error(`bills-email: suppliers not read: ${suppliersError.message}`);
    return Response.json({ error: "suppliers_not_read" }, { status: 500, headers: NO_STORE });
  }
  const sender = checkSender(authenticatedDomains(authResults), suppliers ?? []);
  const billDate = postedBillDate(null, null, todayIso())!;

  for (const a of attachments) {
    n += 1;
    const name = (a.filename || `invoice-${n}`).replace(/[\\/]/g, "_").slice(0, 200);
    const bytes = toBytes(a.content);
    if (bytes.length > MAX_UPLOAD_BYTES) {
      refused.push(`${name} is larger than ${Math.round(MAX_UPLOAD_BYTES / 1048576)} MB.`);
      continue;
    }
    const file = new File([bytes as BlobPart], name, { type: a.mimeType });
    const mimeType = await checkFileSignature(file, ACCEPTED);
    if (!mimeType) {
      refused.push(`${name} is not a PDF or a photo the Bills inbox accepts.`);
      continue;
    }
    const key = `${messageId}#${n}`;
    const { data: existing } = await db.from("bills_inbox").select("id").eq("shelter_id", shelterId).eq("email_message_id", key).limit(1);
    if (existing?.length || (await isHeld(db, shelterId, "bills", key))) {
      already += 1;
      continue;
    }
    // A card is made first and removed again if the file does not reach the shelter's Drive.
    const fileIt = async () => {
      const { data: card, error: cardError } = await db
        .from("bills_inbox")
        .insert({ shelter_id: shelterId, source: "email", email_from: from, email_subject: subject, email_received_at: received, email_message_id: key, supplier_id: sender.supplierId, email_sender_check: sender.check, email_auth_results: clip(authResults, 2000), is_slip: looksLikeSlip(subject, sender.supplierId != null), email_body: bodyKept ? null : body })
        .select("id")
        .single();
      if (cardError || !card) throw new Error(`card not made: ${cardError?.message}`);
      if (body) bodyKept = true;
      try {
        const drive = getDriveClient();
        const folderId = await ensureBillsFolder(drive, billFolderPath(billDate));
        const fileName = uploadFileName({ type: "Bill", originalName: name, ...billNameDate(billDate) });
        const driveFileId = await uploadImageToFolder(drive, folderId, { name: fileName, mimeType, content: file });
        const { error } = await db.from("attachments").insert({
          owner_type: "bill_inbox",
          owner_id: card.id,
          drive_file_id: driveFileId,
          file_name: fileName,
          date_taken: billAttachmentDate(billDate),
          uploaded_by: null,
        });
        if (error) {
          try {
            await drive.deleteFile(driveFileId);
          } catch {
            // best effort
          }
          throw new Error(error.message);
        }
      } catch (err) {
        await db.from("bills_inbox").delete().eq("id", card.id);
        throw err;
      }
    };
    try {
      const result = await fileOrHold(fileIt, holdable, () => holdAttachment(db, { inbox: "bills", shelterId, from, to: envTo, subject, bill: { supplierId: sender.supplierId, senderCheck: sender.check, authResults: clip(authResults, 2000), receivedAt: received } }, { messageKey: key, name, mimeType, content: file, size: bytes.length }));
      if (result === "filed") {
        filed += 1;
        await markConnected(db, shelterId);
      } else if (result === "held") held += 1;
      else if (result === "already") already += 1;
      else refusal = result;
    } catch (err) {
      console.error(`bills-email: filing failed: ${(err as Error).message}`);
      return Response.json({ error: "filing_failed" }, { status: 500, headers: NO_STORE });
    }
    if (refusal) break;
  }

  if (refusal) {
    const bounce = bounceReason(refusal, "invoice", filed + held + already);
    await db.from("bills_email_refusals").insert({ shelter_id: shelterId, email_from: from, email_to: envTo, email_subject: subject, size_bytes: rawBytes.length, reason: bounce, email_body: bodyKept ? null : body });
    return Response.json({ error: "holding_refused", bounce }, { status: 422, headers: NO_STORE });
  }
  const reason = refusalReason(filed + held + already, refused, attachments.length);
  if (reason || refused.length) {
    await db.from("bills_email_refusals").insert({ shelter_id: shelterId, email_from: from, email_to: envTo, email_subject: subject, size_bytes: rawBytes.length, reason: (reason ?? refused.join(" ")).slice(0, 1000), email_body: bodyKept ? null : body });
  }
  return Response.json({ ok: true, filed, held, already, refused: refused.length }, { headers: NO_STORE });
}

function toBytes(c: ArrayBuffer | Uint8Array | string): Uint8Array {
  return typeof c === "string" ? new TextEncoder().encode(c) : c instanceof Uint8Array ? c : new Uint8Array(c);
}
function byteLength(c: ArrayBuffer | Uint8Array | string): number {
  return typeof c === "string" ? c.length : c.byteLength;
}
