"use client";

import { PressedMark } from "@/components/LinkPending";
import { usePressNav } from "@/components/usePressNav";

export function HomeSwitchSelect({ label, items, current }: { label: string; items: { key: string; href: string; label: string }[]; current: string }) {
  const { pressed, go } = usePressNav();
  const value = items.find((i) => i.key === current)?.href ?? "";
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium uppercase tracking-wide text-muted">{label}</span>
      <span className="relative flex w-full max-w-sm">
        <select
          value={pressed ?? value}
          onChange={(e) => go(e.target.value)}
          data-pressed={pressed !== null || undefined}
          className="min-h-11 w-full rounded border border-border bg-surface px-3 text-base text-foreground"
        >
          {value === "" && <option value="" disabled />}
          {items.map((i) => (
            <option key={i.key} value={i.href}>
              {i.label}
            </option>
          ))}
        </select>
        {pressed !== null && <PressedMark />}
      </span>
    </label>
  );
}
