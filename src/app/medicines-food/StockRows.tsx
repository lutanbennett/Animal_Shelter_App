"use client";

import Link from "@/components/Link";
import { DaysOfStockCell, StockOnHandCell } from "@/components/StockCells";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { StockFigures, StockReading } from "@/lib/management/stock";

export type HubRow = {
  id: string;
  href: string;
  name: string;
  /** Already translated base unit; null when the login reads no stock. */
  unit: string | null;
  /** Null when the login does not read this kind's stock: the row then shows no figure at all. */
  stock: { figures: StockFigures; reading: StockReading; purchaseUnit: { quantity: number; unit: string } | null; stocktaking: boolean } | null;
  /** Animals on it today; null when the login may not read who. */
  animals: number | null;
  /** One line per forecast window, ready to print. */
  forecast: { heading: string; text: string }[];
};

/** The Medicines or Food list on the hub. The stock figures are drawn by the same cells the stock pages use. */
export function StockRows({ rows, empty }: { rows: HubRow[]; empty: string }) {
  const { t } = useI18n();
  const m = t.medicinesFood;
  if (rows.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {rows.map((row) => (
        <li key={row.id} className="flex min-w-0 flex-col gap-2 rounded border border-border bg-surface p-4 text-sm">
          <Link href={row.href} className="min-h-11 break-words font-semibold text-primary hover:underline">
            {row.name}
          </Link>
          {row.stock && row.unit && (
            <div className="grid grid-cols-2 gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-medium text-muted">{m.left}</span>
                <StockOnHandCell
                  as="div"
                  figures={row.stock.figures}
                  reading={row.stock.reading}
                  unit={row.unit}
                  stocktakingOff={!row.stock.stocktaking}
                  counting={false}
                  countValue=""
                  onCountChange={() => {}}
                  inPurchaseUnit={row.stock.purchaseUnit}
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-medium text-muted">{m.lasts}</span>
                <DaysOfStockCell
                  as="div"
                  figures={row.stock.figures}
                  reading={row.stock.reading}
                  stocktakingOff={!row.stock.stocktaking}
                  editing={false}
                  leadDaysValue=""
                  onLeadDaysChange={() => {}}
                />
              </div>
            </div>
          )}
          {row.animals != null && (
            <p className="text-muted">
              {m.onIt}: <span className="font-medium text-foreground">{m.animals(row.animals)}</span>
            </p>
          )}
          {row.forecast.length > 0 && (
            <dl className="flex flex-col gap-1">
              {row.forecast.map((f) => (
                <div key={f.heading} className="flex flex-wrap justify-between gap-x-3">
                  <dt className="text-muted">{f.heading}</dt>
                  <dd className="text-right text-foreground">{f.text}</dd>
                </div>
              ))}
            </dl>
          )}
        </li>
      ))}
    </ul>
  );
}
