import { NextResponse } from "next/server";
import { getT } from "@/lib/i18n/get-t";
import { createClient } from "@/lib/supabase/server";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { fileBillPhoto, readBillFile, refuseUnlessAllowed } from "@/lib/bills/upload";

/**
 * One photo becomes one new card in the bills inbox: the Bills page's
 * "Add bills" posts each picked photo here in turn. A card whose photo fails
 * is removed again, so a failed upload leaves no empty card.
 */
async function handlePost(request: Request) {
  const refused = await refuseUnlessAllowed(request, "bill_inbox");
  if (refused) return refused;
  const read = await readBillFile(request);
  if ("response" in read) return read.response;

  const supabase = await createClient();
  // Recorded from a maintenance job: the card keeps the job, and review carries it onto the bill line.
  const job = new URL(request.url).searchParams.get("job") ?? "";
  const { data, error } = await supabase.from("bills_inbox").insert(/^[0-9a-f-]{36}$/i.test(job) ? { maintenance_id: job } : {}).select("id").limit(1).returns<{ id: string }[]>();
  const card = data?.[0];
  if (error || !card) {
    return NextResponse.json({ error: error?.message ?? (await getT()).t.uploads.errors.couldNotStartBill }, { status: 500 });
  }

  let response: NextResponse;
  try {
    response = await fileBillPhoto("bill_inbox", card.id, read.file, read.mimeType, read.billDate);
  } catch (err) {
    await supabase.from("bills_inbox").delete().eq("id", card.id);
    throw err;
  }
  if (!response.ok) {
    await supabase.from("bills_inbox").delete().eq("id", card.id);
    return response;
  }
  const body = await response.json();
  return NextResponse.json({ ...body, cardId: card.id });
}

export const POST = withDriveErrors(handlePost);
