"use client";

import { useState, useTransition } from "react";
import { archiveSupplier, deleteSupplier, supplierDeleteBlockers } from "@/app/management/suppliers/actions";
import { useConfirm } from "@/components/ConfirmProvider";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { RowActionButton } from "@/components/RowAction";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";

/**
 * Delete a supplier nothing is linked to (#spfav t4), asked first; one that is used says what links to it and offers Archive.
 * The actions ask suppliers.directory at edit, so the caller draws this only when the login holds it.
 */
export function DeleteSupplierControl({ supplier }: { supplier: { id: string; name: string; archived_at: string | null } }) {
  const { t } = useI18n();
  const d = t.management.suppliers.remove;
  const confirm = useConfirm();
  const deleteCall = useWriteCall();
  const archiveCall = useWriteCall();
  const [blockers, setBlockers] = useState<{ kind: string; n: number }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [checking, setChecking] = useState(false);

  // Not one transition around the lot: await confirm() inside startTransition freezes the app.
  async function start() {
    setError(null);
    setBlockers(null);
    setChecking(true);
    const check = await supplierDeleteBlockers(supplier.id).catch(() => null);
    setChecking(false);
    if (!check) return setError(t.common.somethingWentWrong("suppliers.delete"));
    if (!check.ok) return setError(check.error);
    if (check.blockers.length) return setBlockers(check.blockers);
    if (!(await confirm({ body: d.confirm(supplier.name), confirmLabel: d.confirmLabel }))) return;
    startTransition(async () => {
      const result = await deleteCall((requestId) => deleteSupplier(supplier.id, requestId));
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <RowActionButton disabled={isPending || checking} onClick={() => void start()} label={t.common.delete} subject={supplier.name} icon={ACTION_ICONS.delete} />
      {blockers && (
        <div role="status" className="flex max-w-64 flex-col gap-2 rounded border border-border bg-surface p-2 text-xs text-muted">
          <p className="font-medium text-foreground">{d.blocked(supplier.name)}</p>
          <ul className="list-disc pl-4">
            {blockers.map((b) => (
              <li key={b.kind}>
                {(d.kinds as Record<string, string>)[b.kind] ?? b.kind}: {b.n}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            {supplier.archived_at === null && (
              <ActionButton
                icon={ACTION_ICONS.archive}
                compact
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    const result = await archiveCall((requestId) => archiveSupplier(supplier.id, null, requestId));
                    if (!result.ok) setError(result.error);
                    else setBlockers(null);
                  })
                }
              >
                {d.archiveInstead}
              </ActionButton>
            )}
            <ActionButton icon={ACTION_ICONS.clear} compact disabled={isPending} onClick={() => setBlockers(null)}>
              {t.common.cancel}
            </ActionButton>
          </div>
        </div>
      )}
      {error && <p role="alert" className="max-w-64 text-xs text-danger">{error}</p>}
    </div>
  );
}
