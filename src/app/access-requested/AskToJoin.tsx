"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { askToJoinShelter } from "./actions";

export function AskToJoin({ label, sending }: { label: string; sending: string }) {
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
              const r = await askToJoinShelter();
              if (!r.ok) setError(r.error);
              else router.refresh();
            } catch {
              setError("!");
            }
          })
        }
        className="flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? sending : label}
      </button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
