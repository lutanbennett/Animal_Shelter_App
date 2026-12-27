"use client";

import Link from "@/components/Link";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatDate } from "@/lib/format";
import type { Lookalike } from "./list/actions";

/**
 * "This looks like a bill you already have." It asks and never refuses: the person answers yes (a real second bill) or goes back.
 * The existing bill is fixed on its own list (Void, with "it repeats this one"), so this links there rather than offering a second way.
 */
export function LookalikeWarning({ matches, pending, onYes, onNo, repeatOfInvoice }: { matches: Lookalike[]; pending: boolean; onYes: () => void; onNo: () => void; /** The matches share this invoice number (same supplier) rather than looking alike. */ repeatOfInvoice?: string }) {
  const { t, locale } = useI18n();
  const b = t.bills.page;
  return (
    <div role="alert" className="flex flex-col gap-2 rounded border border-warning bg-surface-hover p-3 text-sm">
      <p className="font-semibold text-foreground">{repeatOfInvoice ? b.repeatInvoiceHead(repeatOfInvoice) : b.lookalikeHead}</p>
      <p className="text-muted">{repeatOfInvoice ? b.repeatInvoiceBody : b.lookalikeBody}</p>
      <ul className="list-disc pl-5 text-foreground">
        {matches.map((m) => (
          <li key={m.id}>
            {[m.date ? formatDate(m.date, locale) : "", String(m.amount), m.note].filter(Boolean).join(" · ")}{" "}
            <Link href={`/bills/list#bill-${m.id}`} target="_blank" className="font-medium text-primary hover:underline">{b.lookalikeOpen}</Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <ActionButton variant="primary" icon={ACTION_ICONS.save} disabled={pending} onClick={onYes}>
          {b.lookalikeSecond}
        </ActionButton>
        <ActionButton icon={ACTION_ICONS.back} disabled={pending} onClick={onNo}>
          {b.lookalikeCancel}
        </ActionButton>
        <Link href="/bills/list" className="text-sm font-medium text-primary hover:underline">
          {b.lookalikeLook}
        </Link>
      </div>
    </div>
  );
}
