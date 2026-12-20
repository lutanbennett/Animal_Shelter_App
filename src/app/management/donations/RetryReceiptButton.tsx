"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useWriteCall } from "@/lib/use-write-form";
import { retryDriveFiling } from "./actions";

/** The retry that already exists (retryDriveFiling, asking donation.receipt), pressed from the not-on-Drive list. Drawn only for a login holding that card. */
export function RetryReceiptButton({ receiptId, label, failed }: { receiptId: string; label: string; failed: string }) {
  const router = useRouter();
  const call = useWriteCall();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex flex-col gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => {
          setError(null);
          const r = await call((requestId) => retryDriveFiling(receiptId, requestId));
          if (!r.ok) setError(r.error ?? failed);
          else router.refresh();
        })}
        className="inline-flex min-h-11 items-center rounded border border-border px-3 text-sm text-foreground hover:bg-surface-hover disabled:opacity-60 md:min-h-9"
      >
        {label}
      </button>
      {error && <span role="alert" className="text-sm text-danger">{error}</span>}
    </span>
  );
}
