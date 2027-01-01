"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { removeVisitReport } from "@/app/clinic-visits/[id]/report-actions";
import { RowActionButton } from "@/components/RowAction";
import { useConfirm } from "@/components/ConfirmProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { WRITE_REQUEST_FIELD } from "@/lib/write-requests";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** Takes one filed document off a visit from the Records pop-up; the line goes when it is gone. */
export function RemoveDocumentButton({ visitId, attachmentId, name }: { visitId: string; attachmentId: string; name: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const confirm = useConfirm();
  const remove = useWriteCall();
  const [isPending, start] = useTransition();
  const [gone, setGone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (gone) return <span role="status" className="text-xs text-muted">{t.common.remove} ✓</span>;
  return (
    <>
      <RowActionButton
        icon={X}
        label={t.common.remove}
        subject={name}
        disabled={isPending}
        onClick={async () => {
          if (!(await confirm({ body: t.common.removeFileConfirm(name), confirmLabel: t.common.remove }))) return;
          start(async () => {
            const result = await remove((rid) => {
              const data = new FormData();
              data.set(WRITE_REQUEST_FIELD, rid);
              return removeVisitReport(visitId, attachmentId, data);
            });
            if (!result.ok) return setError(result.error);
            setGone(true);
            router.refresh();
          });
        }}
      />
      {error && <span role="alert" className="text-xs text-danger">{error}</span>}
    </>
  );
}
