"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown, ListFilter, Zap, type LucideIcon } from "lucide-react";

/**
 * A full-width bar that folds its contents away (#onebx t10, t11). The contents stay in the page while folded, so
 * fields in them are still submitted with their form. The badge says what is inside without opening it.
 */
export function FoldedBar({
  label,
  badge,
  icon: Icon,
  open,
  onToggle,
  children,
}: {
  label: string;
  badge: string | null;
  icon: LucideIcon;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className="flex min-h-11 w-full items-center gap-2 rounded border border-border bg-surface px-3 py-2 text-left text-sm font-medium text-foreground hover:bg-surface-hover pointer-fine:lg:min-h-9"
      >
        <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
        <span className="min-w-0">{label}</span>
        {badge && <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{badge}</span>}
        <ChevronDown aria-hidden="true" className={`ml-auto h-4 w-4 shrink-0 ${open ? "rotate-180" : ""}`} />
      </button>
      <div id={id} className={open ? "flex min-w-0 flex-col gap-3" : "hidden"}>
        {children}
      </div>
    </div>
  );
}

/** An "Actions" bar with nothing that opens it but a press (#onebx t12). Residents drives FoldedBar itself, to follow its ticks. */
export function ActionsBar({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <FoldedBar label={label} badge={null} icon={Zap} open={open} onToggle={() => setOpen(!open)}>
      {children}
    </FoldedBar>
  );
}

/**
 * The one "Advanced filters" bar of a list page: search box above it, list below it. Closed on every device until
 * pressed (Lutan, 2026-12-30); the badge says how many filters are on, so a shortened list is never a surprise.
 */
export function AdvancedFilters({ label, badge, children }: { label: string; badge: string | null; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <FoldedBar label={label} badge={badge} icon={ListFilter} open={open} onToggle={() => setOpen(!open)}>
      {children}
    </FoldedBar>
  );
}
