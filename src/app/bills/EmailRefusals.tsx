"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useWriteCall } from "@/lib/use-write-form";
import { EmailBodyText } from "@/components/EmailBodyText";
import { dismissEmailRefusal } from "./actions";

/** Emails to the shelter's bills address that nothing could be filed from (#vmail). Drawn only for a holder of bills.all, the card dismissEmailRefusal asks. */
export function EmailRefusals({ title, hint, dismissLabel, items, bodyLabel }: { title: string; hint: string; dismissLabel: string; items: { id: string; text: string; body?: string | null }[]; bodyLabel: string }) {
  const router = useRouter();
  const write = useWriteCall();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="rounded-lg border border-border p-3">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <p className="text-sm text-muted">{hint}</p>
      {error && <p className="text-sm text-danger">{error}</p>}
      <ul className="mt-2 flex flex-col gap-2">
        {items.map((i) => (
          <li key={i.id} className="flex items-start justify-between gap-3 text-sm">
            <span className="min-w-0 break-words">
              {i.text}
              <EmailBodyText label={bodyLabel} text={i.body} />
            </span>
            <button
              type="button"
              disabled={pending}
              className="shrink-0 rounded border border-border px-2 py-1"
              onClick={() =>
                startTransition(async () => {
                  setError(null);
                  const r = await write((id) => dismissEmailRefusal(i.id, id));
                  if (!r.ok) setError("error" in r && r.error ? r.error : "");
                  else router.refresh();
                })
              }
            >
              {dismissLabel}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
