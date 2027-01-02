import Link from "@/components/Link";
import type { MouseEvent, ReactNode } from "react";
import { Plus, type LucideIcon } from "lucide-react";

// "attention" is the amber `warning` colour: needs doing, nothing broke (#redus). "warning" stays the main colour.
export type StatCardTone = "success" | "warning" | "attention" | "danger" | "neutral";

/** Secondary link (e.g. "Book clinic visit") shown at the foot of a card. */
export type StatCardAction = { href: string; label: string; icon?: LucideIcon };

const TONE_CLASSES: Record<StatCardTone, string> = {
  success: "border-success/40 bg-success/10",
  warning: "border-primary/40 bg-primary/10",
  attention: "border-warning/40 bg-warning/10",
  danger: "border-danger/40 bg-danger/10",
  neutral: "border-border bg-surface",
};

const TONE_VALUE_CLASSES: Record<StatCardTone, string> = {
  success: "text-success",
  warning: "text-primary",
  attention: "text-warning",
  danger: "text-danger",
  neutral: "text-foreground",
};

const TONE_DOT_CLASSES: Record<StatCardTone, string> = {
  success: "bg-success",
  warning: "bg-primary",
  attention: "bg-warning",
  danger: "bg-danger",
  neutral: "bg-muted",
};

export function StatCard({
  href,
  onClick,
  title,
  value,
  detail,
  tone = "neutral",
  icon: Icon,
  actions = [],
  titleOnMobile = false,
  chip,
}: {
  /** Where the whole card links to; a card with no href is a plain read-out. */
  href?: string;
  /**
   * Runs alongside href, for a card whose target is on the same page and
   * needs state set on the way (the clinic hub's visit filter).
   */
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  title: string;
  value: string;
  /** Text, or text with a zone's dot in it (ZoneName). */
  detail?: ReactNode;
  tone?: StatCardTone;
  /**
   * Icon standing in for the title below the `md` breakpoint, where the
   * two-column card grid is too narrow for the heading text. Shown next to
   * the title on wider screens.
   */
  icon?: LucideIcon;
  /** Optional secondary links shown in a row at the foot of the card. */
  actions?: StatCardAction[];
  /** Keep the title beside the icon on phones too (the clinic hub, #pgfx5 t6); off by default. */
  titleOnMobile?: boolean;
  /** A small status chip under the value; it does not change the card's own tone (#btcrd). */
  chip?: ReactNode;
}) {
  // The title link's ::after overlay makes the whole card clickable without
  // nesting <a> inside <a>; the action links are raised above that overlay.
  const titleClass = `flex min-w-0 items-center gap-2 text-sm font-medium ${
    Icon ? TONE_VALUE_CLASSES[tone] : "text-muted"
  } md:text-muted`;
  const titleContent = (
    <>
      {Icon && (
        <Icon aria-hidden="true" className="h-5 w-5 shrink-0 md:h-4 md:w-4" />
      )}
      <span className={Icon && !titleOnMobile ? "hidden truncate md:inline" : "truncate"}>
        {title}
      </span>
    </>
  );
  return (
    <div
      className={`relative flex flex-col gap-2 rounded-lg border p-3 transition md:p-4 ${
        href ? "hover:brightness-110" : ""
      } ${TONE_CLASSES[tone]}`}
    >
      <div className="flex items-center justify-between gap-2">
        {href ? (
          <Link
            href={href}
            onClick={onClick}
            title={title}
            aria-label={title}
            className={`${titleClass} after:absolute after:inset-0 after:content-['']`}
          >
            {titleContent}
          </Link>
        ) : (
          <span title={title} className={titleClass}>
            {titleContent}
          </span>
        )}
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${TONE_DOT_CLASSES[tone]}`}
          aria-hidden
        />
      </div>
      <span
        className={`break-words text-lg font-semibold md:text-2xl ${TONE_VALUE_CLASSES[tone]}`}
      >
        {value}
      </span>
      {chip}
      {detail && (
        <span className="line-clamp-2 text-xs text-muted">{detail}</span>
      )}
      {actions.length > 0 && (
        <div className="mt-auto flex flex-wrap gap-2 md:gap-x-4">
          {actions.map((action) => {
            const ActionIcon = action.icon ?? Plus;
            return (
              <Link
                key={action.href}
                href={action.href}
                title={action.label}
                aria-label={action.label}
                className="relative z-10 inline-flex items-center gap-1 min-h-8 rounded-full border border-primary/40 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10 md:min-h-0 md:rounded md:border-0 md:p-0 md:hover:bg-transparent md:hover:underline"
              >
                <ActionIcon
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 md:h-3.5 md:w-3.5"
                />
                <span>{action.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
