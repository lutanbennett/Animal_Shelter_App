"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { askAgain } from "./actions";

export function AskAgain({ label, sending, failed }: { label: string; sending: string; failed: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            try {
              const r = await askAgain();
              if (!r.ok) setError(r.error);
              else router.refresh();
            } catch {
              setError(failed);
            }
          })
        }
        className="flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? sending : label}
      </button>
      {error && <p className="text-center text-sm text-danger">{error}</p>}
    </div>
  );
}
