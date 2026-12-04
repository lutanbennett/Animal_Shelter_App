"use client";

import { useState } from "react";
import { StatusChip, TranslationPanel } from "@/components/TranslationPanel";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { TranslationRow } from "@/lib/translations/types";

export type ProductSiteRow = TranslationRow & { page: string; key: string };

/**
 * The product site's own words (#ptxlq): the cooperjaidee.org pages, which every shelter's public site shows, so they belong to no
 * shelter. Drawn from the same `translations` rows as everything else, and approved through the same panel; what differs is the
 * activity. `canApprove` is can(perms, "translations.product"), the one approve_platform_translation() asks (card
 * approve_product_translations), and defaults to false, so a caller that forgets it offers nothing: a login with only a read card sees the
 * words and their state and no control.
 */
export function ProductSiteTranslations({ rows: initial, canApprove = false }: { rows: ProductSiteRow[]; canApprove?: boolean }) {
  const { t } = useI18n();
  const tr = t.translations;
  const [rows, setRows] = useState(initial);
  if (rows.length === 0) return null;
  const onChange = (saved: TranslationRow) => setRows((prev) => prev.map((r) => (r.id === saved.id ? { ...r, ...saved } : r)));
  return (
    <section aria-labelledby="product-site-translations" className="flex flex-col gap-2">
      <h2 id="product-site-translations" className="text-lg font-semibold text-foreground">
        {tr.productSite.title}
      </h2>
      <p className="max-w-3xl text-sm text-muted">
        {tr.productSite.hint} {!canApprove && tr.productSite.readOnlyHint}
      </p>
      <ul className="flex flex-col gap-3">
        {rows.map((row) => (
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
    </section>
  );
}
