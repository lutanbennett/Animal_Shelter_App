"use client";

import { useState } from "react";
import Link from "@/components/Link";
import { StatusChip, TranslationPanel } from "@/components/TranslationPanel";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { TranslationRow } from "@/lib/translations/types";
import type { Show } from "@/lib/translations/labels";
import { PRODUCT_GROUP } from "@/lib/translations/shown";

export type ProductSiteRow = TranslationRow & { page: string; key: string };

/**
 * The product site's own words (#ptxlq): the cooperjaidee.org pages, which every shelter's public site shows, so they belong to no
 * shelter. Drawn from the same `translations` rows as everything else, and approved through the same panel; what differs is the
 * activity. `canApprove` is can(perms, "translations.product"), the one approve_platform_translation() asks (card
 * approve_product_translations), and defaults to false, so a caller that forgets it offers nothing: a login with only a read card sees the
 * words and their state and no control.
 *
 * Approved lines are not listed until asked for (#trord), with ?product=all, and only 40 are sent until the section is opened whole
 * (?group=product_site, #pgown). This is its own switch, not the queue's ?show=: that filter's default leaves out
 * stale rows, the queue's counts never include these lines, and reaching approved ones through ?show=all would list the whole shelter queue too.
 */
export function ProductSiteTranslations({
  rows: initial,
  waiting,
  total,
  showApproved,
  hidden,
  show,
  canApprove = false,
}: {
  /** Only the lines being shown; the two counts are over all of them. */
  rows: ProductSiteRow[];
  waiting: number;
  total: number;
  showApproved: boolean;
  /** Lines left out by the cap. */
  hidden: number;
  /** The queue's filter, kept in this section's links. */
  show: Show;
  canApprove?: boolean;
}) {
  const { t } = useI18n();
  const tr = t.translations;
  const [rows, setRows] = useState(initial);
  if (total === 0) return null;
  const onChange = (saved: TranslationRow) => setRows((prev) => prev.map((r) => (r.id === saved.id ? { ...r, ...saved } : r)));
  // A line approved on this page drops out of the waiting list at once.
  const listed = showApproved ? rows : rows.filter((r) => r.status !== "approved");
  const choices = [
    { all: false, label: tr.productSite.needsReview(waiting) },
    { all: true, label: tr.productSite.everything(total) },
  ];
  const href = (all: boolean, open = false) => {
    const q = new URLSearchParams();
    if (show !== "missing") q.set("show", show);
    if (all) q.set("product", "all");
    if (open) q.set("group", PRODUCT_GROUP);
    return `/management/translations${q.size ? `?${q}` : ""}#product-site-translations`;
  };
  return (
    <section aria-labelledby="product-site-translations" className="flex flex-col gap-2">
      <h2 id="product-site-translations" className="text-lg font-semibold text-foreground">
        {tr.productSite.title}
      </h2>
      <p className="max-w-3xl text-sm text-muted">
        {tr.productSite.hint} {!canApprove && tr.productSite.readOnlyHint}
      </p>
      <div role="group" aria-label={tr.productSite.filterLabel} className="flex flex-wrap items-center gap-2">
        {choices.map((c) => (
          <Link
            key={String(c.all)}
            href={href(c.all)}
            aria-current={c.all === showApproved ? "true" : undefined}
            className={`rounded-full border px-3 py-1 text-sm ${
              c.all === showApproved
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-foreground hover:bg-surface-hover"
            }`}
          >
            {c.label}
          </Link>
        ))}
      </div>
      {listed.length === 0 && (
        <p className="rounded-lg border border-border bg-surface p-6 text-center text-sm text-muted">{tr.productSite.nothingWaiting}</p>
      )}
      <ul className="flex flex-col gap-3">
        {listed.map((row) => (
          <li key={row.id} className="rounded-lg border border-border bg-surface p-4">
            <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-sm font-semibold text-foreground">{tr.productSite.line(row.page, row.key)}</span>
            </div>
            {canApprove ? (
              <TranslationPanel
                key={`${row.id}:${row.updated_at}`}
                row={row}
                canManage={canApprove}
                showOriginal
                defaultOpen={row.status !== "approved"}
                onChange={onChange}
              />
            ) : (
              <div className="flex flex-col gap-1 text-sm">
                <StatusChip status={row.status} />
                <p lang={row.source_lang} className="whitespace-pre-line text-foreground">{row.source_text}</p>
                {row.text && row.status === "approved" && (
                  <p lang={row.target_lang} className="whitespace-pre-line text-foreground">{row.text}</p>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <Link href={href(showApproved, true)} className="self-start text-sm text-primary underline">
          {tr.showAllInSection(hidden, tr.productSite.title)}
        </Link>
      )}
    </section>
  );
}
