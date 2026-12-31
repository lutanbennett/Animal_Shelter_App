import { NextResponse } from "next/server";
import { getT } from "@/lib/i18n/get-t";
import { createClient } from "@/lib/supabase/server";
import { driveErrorMessage, withDriveErrors } from "@/lib/google/drive-errors";
import { fileBillPhoto, readBillFile, refuseUnlessAllowed } from "@/lib/bills/upload";
import { holdableUpload, holdBillUpload, markUploadConnected } from "@/lib/holding/app-holding";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/**
 * One photo becomes one new card in the bills inbox: the Bills page's
 * "Add bills" posts each picked photo here in turn. A card whose photo fails
 * is KEPT (#nodoc t39, Lutan 2026-12-19): it stays waiting with no photo, which is how it reads as "photo did not store", and the
 * answer says so ({ cardKept: true, cardId }). Only a HELD file leaves no card, so one photo never becomes two cards.
 *
 * While the shelter's Drive is DISCONNECTED (not never connected) the file is held instead and the answer is { held: true }
 * (#emhld t6): there is no card until it is filed. A receipt recorded from a maintenance job is held WITH its job (t13): the drain gives its card the job; the held row
 * keeps it in maintenance_id (0572).
 */
async function handlePost(request: Request) {
  const refused = await refuseUnlessAllowed(request, "bill_inbox");
  if (refused) return refused;
  const read = await readBillFile(request);
  if ("response" in read) return read.response;

  const supabase = await createClient();
  // Recorded from a maintenance job: the card keeps the job, and review carries it onto the bill line.
  const job = new URL(request.url).searchParams.get("job") ?? "";
  const jobId = /^[0-9a-f-]{36}$/i.test(job) ? job : undefined;
  // "I paid for this" (#whopd t4): the person who took the photo paid for it themselves.
  const paidByTaker = new URL(request.url).searchParams.get("paidByTaker") === "1";
  const { data, error } = await supabase.from("bills_inbox").insert({ ...(jobId ? { maintenance_id: jobId } : {}), ...(paidByTaker ? { paid_by_taker: true } : {}) }).select("id").limit(1).returns<{ id: string }[]>();
  const card = data?.[0];
  if (error || !card) {
    return NextResponse.json({ error: (await dbErrorTextOrNull("api.bills.new", error)) ?? (await getT()).t.uploads.errors.couldNotStartBill }, { status: 500 });
  }

  let response: NextResponse;
  try {
    response = await fileBillPhoto("bill_inbox", card.id, read.file, read.mimeType, read.billDate);
  } catch (err) {
    if (!holdableUpload(err)) {
      return NextResponse.json({ error: await driveErrorMessage(err), cardId: card.id, cardKept: true }, { status: 502 });
    }
    await supabase.from("bills_inbox").delete().eq("id", card.id);
    const result = await holdBillUpload(read.file, read.mimeType, jobId);
    if (result === "held") return NextResponse.json({ held: true }, { status: 202 });
    const { t } = await getT();
    return NextResponse.json({ error: t.refusals[result === "full" ? "held_files.full" : "held_files.expired"]() }, { status: 503 });
  }
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    return NextResponse.json({ ...failure, cardId: card.id, cardKept: true }, { status: response.status });
  }
  await markUploadConnected();
  const body = await response.json();
  return NextResponse.json({ ...body, cardId: card.id });
}

export const POST = withDriveErrors(handlePost);
