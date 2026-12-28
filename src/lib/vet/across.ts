import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/tags/links";
import type { VetPatient } from "./patients";

/** One of the login's shelters, as my_shelters() (0439) reports it. */
export type VetShelter = { id: string; name: string };

export type AcrossPatient = VetPatient & { shelter: VetShelter };

/** The live shelters this login holds a role at. Which of them show any animal is decided by each shelter's own cards. */
export async function myVetShelters(): Promise<VetShelter[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_shelters");
  if (error) throw error;
  return ((data ?? []) as { shelter_id: string; name: string; archived: boolean }[])
    .filter((r) => !r.archived)
    .map((r) => ({ id: r.shelter_id, name: r.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The shelter named in a vet link, only if it is one of the login's own live shelters. */
export async function myVetShelter(id: string | undefined): Promise<VetShelter | null> {
  if (!id || !isUuid(id)) return null;
  return (await myVetShelters()).find((s) => s.id === id) ?? null;
}

/**
 * Every animal of this vet's, from every shelter (#vtmod t5). One shelter at a time, each read as that shelter with the
 * login's own session, so no wall between shelters is lowered: vet_patients() (0652) asks the card and the doctor link there
 * and returns nothing otherwise. A shelter that cannot be read is named in `failed` and does not hide the others. Clinics are
 * never merged: each belongs to its animal's shelter.
 */
export async function loadAllPatients(): Promise<{ patients: AcrossPatient[]; failed: string[] }> {
  const patients: AcrossPatient[] = [];
  const failed: string[] = [];
  for (const shelter of await myVetShelters()) {
    const supabase = await createClient({ shelterId: shelter.id });
    const { data, error } = await supabase.rpc("vet_patients");
    if (error) failed.push(shelter.name);
    else for (const p of (data ?? []) as VetPatient[]) patients.push({ ...p, shelter });
  }
  patients.sort((a, b) => a.name.localeCompare(b.name) || a.shelter.name.localeCompare(b.shelter.name));
  return { patients, failed };
}

/** The address of a photo or file kept in that shelter's own Drive. */
export function vetFileUrl(shelterId: string, fileId: string, query = ""): string {
  return `/api/vet/file/${shelterId}/${fileId}${query}`;
}
