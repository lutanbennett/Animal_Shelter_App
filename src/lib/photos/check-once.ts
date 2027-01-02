import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SHELTER_HEADER, requestShelterHeaders } from "@/lib/supabase/shelter-header";
import { rememberPageFiles } from "@/lib/photos/page-files";

/**
 * Check once, then draw the page (#phstd t9; the photo standard's rule 1, docs/design/photo-standard.md). A page or server action that
 * has just read photo rows with the SIGNED-IN client calls this with their file ids, so the picture requests that follow are answered
 * from the note in page-files.ts instead of one database question per picture.
 *
 * A public file must not be noted: a noted file is served as private, so it would lose its shared cache. So:
 *  - `neverPublic: true` for files no public view can list (clinic reports, procedure and blood-test pages, the Medical folder,
 *    photos still waiting for approval). Nothing is asked: the page costs no permission question at all.
 *  - otherwise the public ones are taken out first with ONE ask of public_drive_files() (0662) for the whole list, the same function
 *    the photo route's own check reads, so a page costs one question instead of one per picture.
 *
 * Never call this with rows read through the service role: the note says "this login's own policies showed it this file".
 */
export async function noteShownFiles(
  supabase: SupabaseClient,
  fileIds: (string | null | undefined)[],
  { neverPublic = false }: { neverPublic?: boolean } = {},
): Promise<void> {
  const ids = [...new Set(fileIds.filter((id): id is string => !!id))];
  if (ids.length === 0) return;
  let privateIds = ids;
  if (!neverPublic) {
    const { data, error } = await supabase.rpc("public_drive_files", { p_drive_file_ids: ids });
    if (error) return; // not noted is never "no": the photo route asks, as before
    const isPublic = new Set(((data ?? []) as unknown[]).map((r) => (typeof r === "string" ? r : Object.values(r as object)[0])));
    privateIds = ids.filter((id) => !isPublic.has(id));
  }
  const shelter = requestShelterHeaders((await headers()).get(SHELTER_HEADER))[SHELTER_HEADER] ?? "";
  await rememberPageFiles(supabase, shelter, privateIds);
}
