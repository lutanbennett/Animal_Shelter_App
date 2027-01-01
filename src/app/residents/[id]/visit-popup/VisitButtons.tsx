"use client";

import { useCallback, useState, useTransition, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, FileText, LoaderCircle, Paperclip, type LucideIcon } from "lucide-react";
import { Sheet } from "@/app/admin/diets/Sheet";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS, PLACEMENT_ICONS, SECTION_ICONS } from "@/components/hub-icons";
import { ArchiveRecordControl } from "@/components/ArchiveRecordControl";
import { AttachmentUploader } from "@/components/AttachmentUploader";
import { PopupForm } from "@/components/MoveAfterSave";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { loadVisitForm, loadVisitRecords, VisitForm } from "./actions";

export type VisitKind = "blood" | "prescription" | "procedure" | "weight" | "report" | "bill";
export type DocumentKind = "report" | "prescription" | "procedure" | "blood";

type Popup = { title: string; savedAt: string | null } & (
  | { kind: "records" | "form"; node: ReactNode | null }
  | { kind: "attach"; document: DocumentKind }
);

/**
 * One visit's buttons on the clinic visits tab (#pgfx2 t10-t12): Records, Attach document and the Actions list.
 * The server says what this login may do (`forms`, `documents`, `canArchive`); nothing else is offered.
 */
export function VisitButtons({
  residentId,
  visitId,
  weightId,
  subject,
  recorded,
  forms,
  documents,
  canArchive,
  loadForm,
  loadRecords,
}: {
  residentId: string;
  visitId: string;
  weightId: string | null;
  subject: string;
  /** How many of each kind were recorded, only for the kinds this login may read. */
  recorded: Partial<Record<VisitKind, number>>;
  forms: VisitForm[];
  documents: DocumentKind[];
  canArchive: boolean;
  /** Passed down by the server page, not imported here, so the forms' client parts are part of this page's bundle. */
  loadForm: typeof loadVisitForm;
  loadRecords: typeof loadVisitRecords;
}) {
  const { t } = useI18n();
  const r = t.vetVisits.record.rows;
  const router = useRouter();
  const saved = useSearchParams().get("saved");
  const [popup, setPopup] = useState<Popup | null>(null);
  const [menu, setMenu] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [isPending, start] = useTransition();
  const returnTo = `/residents/${residentId}/clinic-visits`;
  const close = useCallback(() => setPopup(null), []);
  const done = useCallback(() => {
    setPopup(null);
    router.refresh();
  }, [router]);
  // A form whose action redirected comes back with a new `saved`: that pop-up is finished.
  const open = popup && popup.savedAt === saved ? popup : null;

  const FORM: Record<VisitForm, { label: string; icon: LucideIcon }> = {
    edit: { label: r.editVisit, icon: ACTION_ICONS.edit },
    weightNew: { label: t.residents.sections.logWeight, icon: SECTION_ICONS.weight },
    weightEdit: { label: t.residents.sections.editWeight, icon: SECTION_ICONS.weight },
    hospital: { label: t.residents.hub.placementActions.hospital, icon: PLACEMENT_ICONS.hospital },
    blood: { label: t.residents.sections.logBloodTest, icon: SECTION_ICONS["blood-tests"] },
    prescription: { label: t.residents.sections.addPrescription, icon: SECTION_ICONS.prescriptions },
    procedure: { label: t.residents.sections.logProcedure, icon: SECTION_ICONS.procedures },
  };

  function show(key: string, title: string, kind: "records" | "form", load: () => Promise<ReactNode>) {
    setMenu(false);
    setLoading(key);
    start(async () => {
      const node = await load();
      setPopup({ title, savedAt: saved, kind, node });
      setLoading(null);
    });
  }

  const entries = Object.entries(recorded) as [VisitKind, number][];
  const total = entries.reduce((n, [, count]) => n + count, 0);
  const words = entries.map(([kind, count]) => (count > 1 ? `${r.kinds[kind]} ×${count}` : r.kinds[kind])).join(", ");
  const spinner = <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />;

  return (
    <div className="flex flex-col gap-2">
      {words && <p className="text-xs text-muted">{words}</p>}
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        {isPending && <span role="status" aria-label={t.common.loading}>{spinner}</span>}
        <ActionButton icon={FileText} compact disabled={isPending} onClick={() => show("records", `${r.records} · ${subject}`, "records", () => loadRecords(residentId, visitId))}>
          {total > 0 ? `${r.records} (${total})` : r.records}
        </ActionButton>
        {documents.length > 0 && (
          <ActionButton icon={Paperclip} compact disabled={isPending} onClick={() => setPopup({ title: `${r.attach} · ${subject}`, savedAt: saved, kind: "attach", document: documents[0] })}>
            {r.attach}
          </ActionButton>
        )}
        {(forms.length > 0 || canArchive) && (
          <ActionButton icon={ChevronDown} compact disabled={isPending && loading !== null} aria-expanded={menu} onClick={() => setMenu(!menu)}>
            {r.actions}
          </ActionButton>
        )}
      </div>
      {menu && (
        <ul className="flex flex-col items-stretch gap-1 self-start rounded-lg sm:self-end border border-border bg-surface p-2 shadow-lg">
          {forms.map((form) => {
            const Icon = FORM[form].icon;
            return (
              <li key={form}>
                <button
                  type="button"
                  onClick={() => show(form, `${FORM[form].label} · ${subject}`, "form", () => loadForm(form, residentId, visitId, weightId ?? undefined))}
                  className="flex min-h-11 w-full items-center gap-2 rounded px-3 text-left text-sm text-foreground hover:bg-surface-hover md:min-h-9"
                >
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                  {FORM[form].label}
                </button>
              </li>
            );
          })}
          {canArchive && (
            <li className="flex justify-end px-1">
              <ArchiveRecordControl kind="visit" residentId={residentId} id={visitId} archived={false} subject={subject} />
            </li>
          )}
        </ul>
      )}
      <Sheet open={open !== null} title={open?.title ?? ""} wide onClose={close}>
        {open?.kind === "records" && open.node}
        {open?.kind === "form" && (
          <PopupForm returnTo={returnTo} done={done}>
            {/* The page's own heading and back link would repeat the pop-up's title and leave it. */}
            <div className="[&_h1]:hidden [&_main>a]:hidden [&_main]:p-0">{open.node}</div>
          </PopupForm>
        )}
        {open?.kind === "attach" && (
          <div className="flex flex-col gap-3">
            <fieldset className="flex flex-col gap-1">
              <legend className="text-sm font-medium text-foreground">{r.whatIsIt}</legend>
              {documents.map((kind) => (
                <label key={kind} className="flex min-h-11 items-center gap-2 text-sm text-foreground md:min-h-9">
                  <input type="radio" name={`document-${visitId}`} checked={open.document === kind} onChange={() => setPopup({ ...open, document: kind })} className="h-4 w-4 accent-primary" />
                  {r.documents[kind]}
                </label>
              ))}
            </fieldset>
            {open.document === "blood" ? (
              <>
                <p className="text-sm text-muted">{r.bloodHint}</p>
                <div className="self-start">
                  <ActionButton icon={SECTION_ICONS["blood-tests"]} variant="primary" disabled={isPending} onClick={() => show("blood", `${FORM.blood.label} · ${subject}`, "form", () => loadForm("blood", residentId, visitId))}>
                    {isPending ? spinner : FORM.blood.label}
                  </ActionButton>
                </div>
              </>
            ) : (
              <AttachmentUploader
                key={open.document}
                uploadUrl={`/api/clinic-visits/${visitId}/report?kind=${open.document}`}
                dropHere={r.dropHere}
                hint={r.uploadHint}
                onUploaded={() => router.refresh()}
                onHeld={() => router.refresh()}
                holds={open.document === "report"}
              />
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}
