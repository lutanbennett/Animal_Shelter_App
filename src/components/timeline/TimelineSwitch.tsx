"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { usePressNav } from "@/components/usePressNav";

/**
 * The drop-down that switches a resident's timeline between Medical and Placement (#rtmln t4). It offers only the
 * timelines the page found this login may open, and keeps the chosen one in the address (?view=), with the zoom.
 */
export function TimelineSwitch({ value, options, label }: { value: string; options: { value: string; label: string }[]; label: string }) {
  const { pressed, go } = usePressNav();
  const pathname = usePathname();
  const params = useSearchParams();
  if (options.length < 2) return null;
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      {label}
      <select
        className="rounded-md border border-border bg-surface px-2 py-1 text-foreground"
        value={value}
        data-pressed={pressed ? "" : undefined}
        onChange={(e) => {
          const next = new URLSearchParams(params.toString());
          next.set("view", e.target.value);
          go(`${pathname}?${next.toString()}`, "view", { replace: true });
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
