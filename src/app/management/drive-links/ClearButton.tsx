"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { useConfirm } from "@/components/ConfirmProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { clearDeadSizes } from "./actions";

export function ClearButton() {
  const { t } = useI18n();
  const x = t.driveLinks;
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  async function clear() {
    if (!(await confirm({ body: x.clearConfirm, confirmLabel: x.clear }))) return;
    setError(null);
    start(async () => {
      const result = await clearDeadSizes();
      if (!result.ok) setError(result.error);
    });
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <ActionButton icon={Trash2} variant="danger" disabled={pending} onClick={clear}>
        {x.clear}
      </ActionButton>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
