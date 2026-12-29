"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";

export function HomeSwitchSelect({ label, items, current }: { label: string; items: { key: string; href: string; label: string }[]; current: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const value = items.find((i) => i.key === current)?.href ?? "";
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium uppercase tracking-wide text-muted">{label}</span>
      <span className="flex items-center gap-2">
        <select
          value={value}
          onChange={(e) => start(() => router.push(e.target.value))}
          className="min-h-11 w-full max-w-sm rounded border border-border bg-surface px-3 text-base text-foreground"
        >
          {value === "" && <option value="" disabled />}
          {items.map((i) => (
            <option key={i.key} value={i.href}>
              {i.label}
            </option>
          ))}
        </select>
        {pending && <LoaderCircle aria-hidden="true" className="h-5 w-5 shrink-0 animate-spin text-primary" />}
      </span>
    </label>
  );
}
