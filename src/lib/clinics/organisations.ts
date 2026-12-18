// A clinic is an organisation in `suppliers` with `is_clinic` ticked; what only a clinic has (its Thai name and notes)
// is in `supplier_clinic_details` (0563, 0564, #orgcl). Every read of clinics goes through here or CLINIC_EMBED.

import type { Labels } from "@/lib/i18n/labels";

/** The clinic of a visit, doctor link or bulk appointment: `clinics:` keeps the row shape callers already had. */
export const CLINIC_EMBED = "clinics:suppliers(name, supplier_clinic_details(name_th, labels))";

type Details = { name_th: string | null; labels: Labels | null; notes?: string | null };
export type EmbeddedClinic = { name: string; supplier_clinic_details?: Details | Details[] | null } | null | undefined;

const detailsOf = (c: EmbeddedClinic): Details | null => {
  const d = c?.supplier_clinic_details;
  return (Array.isArray(d) ? d[0] : d) ?? null;
};

/** The embedded clinic's Thai name and labels, wherever PostgREST put them. */
export const clinicNameTh = (c: EmbeddedClinic): string | null => detailsOf(c)?.name_th ?? null;
export const clinicLabels = (c: EmbeddedClinic): Labels => detailsOf(c)?.labels ?? {};

export type ClinicOrg = {
  id: string;
  name: string;
  name_th: string | null;
  labels: Labels;
  notes: string | null;
  phone: string | null;
  address: string | null;
  map_url: string | null;
  archived_at: string | null;
};

/** The columns behind a ClinicOrg. Filter the query with `.eq("is_clinic", true)`, and pickers with `archived_at`. */
export const CLINIC_COLUMNS = "id, name, phone, address, map_url, archived_at, supplier_clinic_details(name_th, labels, notes)";

export type ClinicOrgRow = Omit<ClinicOrg, "name_th" | "labels" | "notes"> & { supplier_clinic_details?: Details | Details[] | null };

export function toClinic({ supplier_clinic_details, ...row }: ClinicOrgRow): ClinicOrg {
  const d = detailsOf({ name: row.name, supplier_clinic_details });
  return { ...row, name_th: d?.name_th ?? null, labels: d?.labels ?? {}, notes: d?.notes ?? null };
}

/** One line of the organisation's contact details, as the clinic screens show it. */
export const contactLine = (c: { phone: string | null; address: string | null; map_url: string | null }): string | null =>
  [c.phone, c.address, c.map_url].filter(Boolean).join(" · ") || null;
