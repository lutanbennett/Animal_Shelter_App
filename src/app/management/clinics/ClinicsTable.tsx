"use client";

import { contactLine } from "@/lib/clinics/organisations";
import { labelValuesOf, labelDisplay, type LabelValues } from "@/lib/i18n/labels";
import { LabelInputs } from "@/components/LabelInputs";
import { ActionButton } from "@/components/ActionButton";
import { useConfirm } from "@/components/ConfirmProvider";
import { Fragment, useState, useTransition } from "react";
import Link from "@/components/Link";
import { removeClinic, updateClinic } from "./actions";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { ACTION_ICONS } from "@/components/hub-icons";
import { RowActionButton } from "@/components/RowAction";
import { type Labels } from "@/lib/i18n/labels";
import { SupplierStar } from "@/components/SupplierStar";

export type ClinicRow = {
  id: string;
  name: string;
  labels: Labels;
  phone: string | null;
  address: string | null;
  map_url: string | null;
  notes: string | null;
  archived_at: string | null;
  /** Logged visits, all statuses — a clinic with any can't be deleted. */
  visit_count: number;
  /** Doctors on the clinic's list (doctors), active or not. */
  doctor_count: number;
  /** The shared favourite (#spfav): favourites come first in every clinic field (#clfav). */
  is_favourite: boolean;
};

const inputClass =
  "w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground outline-none focus:border-primary";

function ClinicRowItem({ clinic, canManageDoctors = false, canStar = false }: { clinic: ClinicRow; canManageDoctors?: boolean; canStar?: boolean }) {
  const { t } = useI18n();
  const [favourite, setFavourite] = useState(clinic.is_favourite);
  const doctorLabel =
    clinic.doctor_count > 0
      ? t.management.vets.table.doctorCount(clinic.doctor_count)
      : t.management.vets.table.noDoctors;
  const confirm = useConfirm();
  const [name, setName] = useState(clinic.name);
  // One per action: a request id kept from an unknown save must never reach another action.
  const removeClinicCall = useWriteCall();
  const updateClinicCall = useWriteCall();
  const [nameLabels, setNameLabels] = useState<LabelValues>(labelValuesOf(clinic.labels, "name"));
  const [phone, setPhone] = useState(clinic.phone ?? "");
  const [address, setAddress] = useState(clinic.address ?? "");
  const [mapUrl, setMapUrl] = useState(clinic.map_url ?? "");
  const [notes, setNotes] = useState(clinic.notes ?? "");
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<
    { type: "error" | "success"; text: string } | null
  >(null);
  const [isPending, startTransition] = useTransition();

  function reset() {
    setName(clinic.name);
    setNameLabels(labelValuesOf(clinic.labels, "name"));
    setPhone(clinic.phone ?? "");
    setAddress(clinic.address ?? "");
    setMapUrl(clinic.map_url ?? "");
    setNotes(clinic.notes ?? "");
  }

  function handleSave() {
    setMessage(null);
    startTransition(async () => {
      const result = await updateClinicCall((requestId) => updateClinic(clinic.id, { name, nameLabels, phone, address, mapUrl, notes }, requestId));
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setEditing(false);
      setMessage({ type: "success", text: t.common.saved });
    });
  }

  async function handleRemove() {
    if (!await confirm({ body: t.management.vets.removeConfirm(clinic.name), confirmLabel: t.management.vets.remove })) return;
    setMessage(null);
    startTransition(async () => {
      const result = await removeClinicCall((requestId) => removeClinic(clinic.id, requestId));
      if (!result.ok) setMessage({ type: "error", text: result.error });
    });
  }

  return (
    <Fragment>
      <tr className="align-top hover:bg-surface-hover">
        <td className="px-4 py-2">
          {editing ? (
            <div className="flex flex-col gap-1">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`${inputClass} min-w-40`}
              />
              <LabelInputs bare column="name" label={t.common.name} idPrefix={`clinic-${clinic.id}`} values={nameLabels} onChange={(l, v) => setNameLabels((p) => ({ ...p, [l]: v }))} className={`${inputClass} min-w-40`} />
            </div>
          ) : (
            <div className="flex flex-col">
              <div className="flex items-center gap-1">
                {/* What setSupplierFavourite asks (suppliers.directory at edit), not clinics.list: editing clinics is not enough. */}
                {canStar && <SupplierStar supplier={clinic} favourite={favourite} onChanged={setFavourite} />}
                <Link
                  href={`/clinics/${clinic.id}`}
                  className="font-medium text-foreground hover:underline"
                >
                  {clinic.name}
                </Link>
              </div>
              {clinic.archived_at && <span className="text-xs text-muted">{t.management.vets.archived}</span>}
              {labelDisplay(clinic.labels, "name") && (
                <span lang="th" className="text-sm text-foreground">
                  {labelDisplay(clinic.labels, "name")}
                </span>
              )}
            </div>
          )}
        </td>
        <td className="px-4 py-2">
          {editing ? (
            <div className="flex min-w-56 flex-col gap-1">
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} aria-label={t.management.contacts.createForm.phone} placeholder={t.management.contacts.createForm.phone} className={inputClass} />
              <input value={address} onChange={(e) => setAddress(e.target.value)} aria-label={t.management.contacts.createForm.address} placeholder={t.management.contacts.createForm.address} className={inputClass} />
              <input inputMode="url" value={mapUrl} onChange={(e) => setMapUrl(e.target.value)} aria-label={t.management.contacts.createForm.mapUrl} placeholder={t.management.contacts.createForm.mapUrl} className={inputClass} />
            </div>
          ) : (
            <span className="whitespace-pre-line break-all text-muted">
              {contactLine(clinic) ?? t.common.dash}
            </span>
          )}
        </td>
        <td className="px-4 py-2">
          {editing ? (
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.management.vets.createForm.notesPlaceholder}
              rows={2}
              className={`${inputClass} min-w-56`}
            />
          ) : (
            <span className="whitespace-pre-line text-muted">{clinic.notes ?? t.common.dash}</span>
          )}
        </td>
        <td className="px-4 py-2 text-muted">
          <Link href={`/clinics/${clinic.id}`} className="hover:underline">
            {t.management.vets.table.visitCount(clinic.visit_count)}
          </Link>
        </td>
        <td className="px-4 py-2">
          {canManageDoctors ? (
            <Link
              href={`/management/clinics/${clinic.id}/doctors`}
              className="whitespace-nowrap text-primary hover:underline"
            >
              {doctorLabel}
            </Link>
          ) : (
            <span className="whitespace-nowrap text-muted">{doctorLabel}</span>
          )}
        </td>
        <td className="px-4 py-2">
          <div className="flex items-center gap-2">
            {editing ? (
              <>
                <ActionButton icon={ACTION_ICONS.save} variant="primary" compact disabled={isPending} onClick={handleSave}>
                  {t.common.save}
                </ActionButton>
                <ActionButton
                  icon={ACTION_ICONS.clear}
                  compact
                  disabled={isPending}
                  onClick={() => {
                    setEditing(false);
                    reset();
                  }}
                >
                  {t.common.cancel}
                </ActionButton>
              </>
            ) : (
              <RowActionButton
                onClick={() => setEditing(true)}
                label={t.common.edit}
                subject={clinic.name}
                icon={ACTION_ICONS.edit}
              />
            )}
            <RowActionButton
              disabled={isPending || clinic.visit_count > 0 || clinic.doctor_count > 0}
              onClick={handleRemove}
              label={t.management.vets.remove}
              hint={
                clinic.visit_count > 0
                  ? t.management.vets.errors.hasVisits(clinic.visit_count)
                  : clinic.doctor_count > 0
                    ? t.management.vets.errors.hasDoctors(clinic.doctor_count)
                    : undefined
              }
              subject={clinic.name}
              icon={ACTION_ICONS.delete}
              tone="danger"
            />
          </div>
        </td>
      </tr>
      {message && (
        <tr>
          <td
            colSpan={6}
            className={`px-4 pb-2 text-xs ${
              message.type === "error" ? "text-danger" : "text-success"
            }`}
          >
            {message.text}
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export function ClinicsTable({ clinics, canManageDoctors = false, canStar = false }: { clinics: ClinicRow[]; canManageDoctors?: boolean; canStar?: boolean }) {
  const { t } = useI18n();

  return (
    <div className="overflow-x-auto rounded border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-muted">
          <tr>
            <th className="px-4 py-2 font-medium">{t.management.vets.table.name}</th>
            <th className="px-4 py-2 font-medium">{t.management.vets.table.contact}</th>
            <th className="px-4 py-2 font-medium">{t.management.vets.table.notes}</th>
            <th className="px-4 py-2 font-medium">{t.management.vets.table.visits}</th>
            <th className="px-4 py-2 font-medium">{t.management.vets.table.doctors}</th>
            <th className="px-4 py-2 font-medium" />
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {clinics.map((clinic) => (
            <ClinicRowItem key={clinic.id} clinic={clinic} canManageDoctors={canManageDoctors} canStar={canStar} />
          ))}
          {clinics.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-6 text-center text-muted">
                {t.management.vets.table.noVets}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
