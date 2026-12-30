import { ArrowLeft } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import Link from "@/components/Link";
import { addDaysIso, formatBaht, formatDate } from "@/lib/format";
import { formatQuantity } from "@/lib/diets/options";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { Locale } from "@/lib/i18n/locales";
import type { ItemAnimal } from "@/lib/management/item-people";
import type { StockFigures, StockReading } from "@/lib/management/stock";

type Figure = { label: string; value: string; note?: string };

/** The figures over one medicine or food. A part the login may not read is left out, never shown as zero. */
export function figuresOf({
  t,
  locale,
  currency,
  stock,
  unit,
  animals,
  cost,
}: {
  t: Dictionary;
  locale: Locale;
  currency: string;
  /** Null without stock read, or with Stocktaking off (there is no count to speak of). */
  stock: { figures: StockFigures; reading: StockReading } | null;
  unit: string | null;
  animals: number | null;
  cost: number | null;
}): Figure[] {
  const m = t.medicinesFood;
  const out: Figure[] = [];
  if (stock && unit) {
    const { figures, reading } = stock;
    out.push({
      label: m.left,
      value: figures.stock_on_hand == null ? m.notCounted : t.management.stock.quantity(formatQuantity(figures.stock_on_hand), unit),
      note: figures.stock_on_hand == null ? undefined : t.management.stock.countedAgo(reading.countedDaysAgo ?? 0),
    });
    out.push({ label: m.lasts, value: reading.daysLeft == null ? "—" : String(reading.daysLeft) });
    if (reading.runsOutOn) {
      out.push({
        label: m.reorderDate,
        value: figures.reorder_lead_days == null ? m.reorderDateNone : formatDate(addDaysIso(reading.runsOutOn, -figures.reorder_lead_days), locale),
      });
    }
  }
  if (animals != null) out.push({ label: m.onIt, value: String(animals) });
  if (cost != null) out.push({ label: m.cost, value: formatBaht(cost, locale, currency) });
  return out;
}

export function ItemHeader({ name, back }: { name: string; back: string }) {
  return (
    <div>
      <h1 className="break-words text-2xl font-semibold text-foreground">{name}</h1>
      <div className="mt-3 flex flex-wrap gap-2">
        <ActionLink href="/medicines-food" label={back} icon={ArrowLeft} iconOnlyOnMobile={false} />
      </div>
    </div>
  );
}

export function ItemFigures({ figures }: { figures: Figure[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
      {figures.map((f) => (
        <div key={f.label} className="rounded border border-border bg-surface p-3">
          <dt className="text-xs font-medium text-muted">{f.label}</dt>
          <dd className="text-lg font-semibold text-foreground">{f.value}</dd>
          {f.note && <dd className="text-xs text-muted">{f.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function WhoSection({ title, animals, empty, locale }: { title: string; animals: ItemAnimal[]; empty: string; locale: Locale }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {animals.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {animals.map((a) => (
            <li key={a.id}>
              <Link href={`/residents/${a.id}`} className="inline-flex min-h-11 items-center rounded border border-border bg-surface px-3 text-sm text-foreground hover:bg-surface-hover">
                {locale === "th" && a.thaiName?.trim() ? a.thaiName : a.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
