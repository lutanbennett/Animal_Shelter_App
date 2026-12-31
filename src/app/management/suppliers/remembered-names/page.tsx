import Link from "@/components/Link";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { requireRoute } from "@/lib/permissions/require";
import { learnedNameKey } from "@/lib/residents/learned-names";
import { DeleteNameButton } from "./DeleteNameButton";
import { DeleteAnimalNameButton } from "./DeleteAnimalNameButton";
import { DeleteStockNameButton } from "./DeleteStockNameButton";
import { AddNameForm } from "./AddNameForm";
import { dbErrorText, dbErrorTextOrNull } from "@/lib/db-error-text";

type PayeeRow = { id: string; name: string; source: string; created_at: string; is_processor: boolean; suppliers: { name: string } | null };

/**
 * Management → Suppliers → Remembered names (#lrnnm t5): what supplier_payees holds, the names a bill slip may carry for a supplier.
 * Laid out as tabs so resident and stock names can join later. Reading asks suppliers.directory at read (the select policy, 0573,
 * also admits other cards); Delete is drawn only at edit, the level the delete policy asks.
 */
export default async function RememberedNamesPage(props: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  // The route entry admits a login holding any one tab's card (#rmtab); each tab below is drawn only for its own card.
  const { supabase, perms } = await requireRoute("/management/suppliers/remembered-names");
  const { t } = await getT();
  const wanted = (await props.searchParams).tab;
  const canSeeSuppliers = can(perms, "suppliers.directory", "read");
  const canSeeStock = can(perms, "stock.delivery") || can(perms, "stock.purchasing");
  const canWriteStock = canSeeStock;
  const canSeeAnimals = can(perms, "resident.record", "read");
  // The tab asked for if this login holds its card, else the first it does hold (suppliers, animals, stock).
  const tab = wanted === "animals" && canSeeAnimals ? "animals" : wanted === "stock" && canSeeStock ? "stock"
    : canSeeSuppliers ? "suppliers" : canSeeAnimals ? "animals" : "stock";
  const animalsTab = tab === "animals";
  const stockTab = tab === "stock";
  const suppliersTab = tab === "suppliers";
  const r = t.management.suppliers.remembered;
  const canDelete = can(perms, "suppliers.directory", "edit");
  const { data, error } = !suppliersTab ? { data: null, error: null } : await supabase
    .from("supplier_payees")
    .select("id, name, source, created_at, is_processor, suppliers(name)")
    .order("created_at", { ascending: false })
    .returns<PayeeRow[]>();
  const rows = data ?? [];
  // The animals tab (#lrnnm t4): remembered_names' resident branch, which only a login that may read residents sees any rows of.
  const canDeleteAnimal = can(perms, "resident.record", "edit");
  type AnimalRow = { id: string; printed_name: string; record_id: string; record_label: string; source: string; created_at: string; differs_from_record: boolean };
  let animals: (AnimalRow & { deceased: boolean })[] = [];
  let animalError: string | null = null;
  let stockRows: { id: string; printed_name: string; record_label: string; source: string; created_at: string }[] = [];
  let addOptions: { id: string; label: string }[] = [];
  if (stockTab) {
    const res = await supabase.from("remembered_names").select("id, printed_name, record_label, source, created_at").eq("kind", "stock_item").order("created_at", { ascending: false }).returns<typeof stockRows>();
    stockRows = res.data ?? [];
    const dt = await supabase.from("diet_types").select("id, name").order("name").returns<{ id: string; name: string }[]>();
    addOptions = (dt.data ?? []).map((d) => ({ id: d.id, label: d.name }));
  }
  if (animalsTab && canDeleteAnimal) {
    const rs = await supabase.from("residents").select("id, name").order("name").limit(1000).returns<{ id: string; name: string }[]>();
    addOptions = (rs.data ?? []).map((d) => ({ id: d.id, label: d.name }));
  }
  if (animalsTab) {
    const res = await supabase.from("remembered_names").select("id, printed_name, record_id, record_label, source, created_at, differs_from_record")
      .eq("kind", "resident").order("created_at", { ascending: false }).returns<AnimalRow[]>();
    animalError = await dbErrorTextOrNull("management.suppliers.remembered-names", res.error);
    const base = res.data ?? [];
    const state = base.length ? await supabase.from("resident_current_state").select("resident_id, is_deceased").in("resident_id", base.map((x) => x.record_id)).returns<{ resident_id: string; is_deceased: boolean }[]>() : { data: [] as { resident_id: string; is_deceased: boolean }[] };
    const dead = new Set((state.data ?? []).filter((x) => x.is_deceased).map((x) => x.resident_id));
    const count = new Map<string, number>();
    for (const x of base) { const k = learnedNameKey(x.printed_name); count.set(k, (count.get(k) ?? 0) + 1); }
    animals = base.map((x) => ({ ...x, deceased: dead.has(x.record_id) }));
    (animals as (AnimalRow & { deceased: boolean; shared?: boolean })[]).forEach((x) => { (x as { shared?: boolean }).shared = (count.get(learnedNameKey(x.printed_name)) ?? 0) > 1; });
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{r.title}</h1>
        <p className="text-sm text-muted">{r.subtitle}</p>
      </div>
      <nav aria-label={r.title} className="flex gap-2">
        {!canSeeSuppliers ? null : !suppliersTab ? (
          <Link href="/management/suppliers/remembered-names" className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted hover:text-foreground">{r.tabSuppliers}</Link>
        ) : (
          <span aria-current="page" className="rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{r.tabSuppliers}</span>
        )}
        {canSeeAnimals && (animalsTab ? (
          <span aria-current="page" className="rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{r.tabAnimals}</span>
        ) : (
          <Link href="/management/suppliers/remembered-names?tab=animals" className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted hover:text-foreground">{r.tabAnimals}</Link>
        ))}
        {canSeeStock && (stockTab ? (
          <span aria-current="page" className="rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{r.tabStock}</span>
        ) : (
          <Link href="/management/suppliers/remembered-names?tab=stock" className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted hover:text-foreground">{r.tabStock}</Link>
        ))}
        {canDelete && <Link href="/management/suppliers" className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted hover:text-foreground">{r.backToSuppliers}</Link>}
      </nav>
      {animalsTab ? (
        <>
          <p className="text-sm text-muted">{r.animalsHint}</p>
          {canDeleteAnimal && <AddNameForm kind="animal" options={addOptions} canAdd={canDeleteAnimal} />}
          {animalError && <p className="text-sm text-danger">{r.couldntLoad}: {animalError}</p>}
          {animals.length === 0 && !animalError ? (
            <p className="text-sm text-muted">{r.none}</p>
          ) : (
            <div className="overflow-x-auto rounded border border-border">
              <table className="w-full text-sm">
                <thead className="bg-surface text-left text-muted">
                  <tr>
                    <th className="p-2">{r.name}</th>
                    <th className="p-2">{r.animal}</th>
                    <th className="p-2">{r.source}</th>
                    <th className="p-2">{r.when}</th>
                    {canDeleteAnimal && <th className="p-2"><span className="sr-only">{r.delete}</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {animals.map((row) => (
                    <tr key={row.id} className="border-t border-border">
                      <td className="p-2 text-foreground">{row.printed_name}</td>
                      <td className="p-2">
                        {row.record_label}
                        {row.deceased && <span className="ml-2 rounded bg-surface px-1.5 py-0.5 text-xs text-muted">{r.deceased}</span>}
                        {row.differs_from_record && <span className="ml-2 text-xs text-muted">{r.notCurrentName}</span>}
                        {(row as { shared?: boolean }).shared && <span className="ml-2 text-xs text-warning">{r.sharedName}</span>}
                      </td>
                      <td className="p-2">{row.source === "learned" ? r.sourceLearnedAnimal : r.sourceTyped}</td>
                      <td className="p-2 whitespace-nowrap">{row.created_at.slice(0, 10)}</td>
                      {canDeleteAnimal && <td className="p-2"><DeleteAnimalNameButton id={row.id} canForget={canDeleteAnimal} /></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
      {stockTab && (
        <>
          <p className="text-sm text-muted">{r.stockHint}</p>
          {canWriteStock && <AddNameForm kind="stock" options={addOptions} canAdd={canWriteStock} />}
          {stockRows.length === 0 ? <p className="text-sm text-muted">{r.none}</p> : (
            <div className="overflow-x-auto rounded border border-border">
              <table className="w-full text-sm">
                <thead className="bg-surface text-left text-muted"><tr><th className="p-2">{r.name}</th><th className="p-2">{r.stockItem}</th><th className="p-2">{r.source}</th><th className="p-2">{r.when}</th>{canWriteStock && <th className="p-2"><span className="sr-only">{r.delete}</span></th>}</tr></thead>
                <tbody>
                  {stockRows.map((row) => (
                    <tr key={row.id} className="border-t border-border">
                      <td className="p-2 text-foreground">{row.printed_name}</td>
                      <td className="p-2">{row.record_label}</td>
                      <td className="p-2">{row.source === "learned" ? r.sourceLearnedAnimal : r.sourceTyped}</td>
                      <td className="p-2 whitespace-nowrap">{row.created_at.slice(0, 10)}</td>
                      {canWriteStock && <td className="p-2"><DeleteStockNameButton id={row.id} canForget={canWriteStock} /></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {!suppliersTab ? null : error && <p className="text-sm text-danger">{r.couldntLoad}: {await dbErrorText("management.suppliers.remembered-names", error)}</p>}
      {!suppliersTab ? null : rows.length === 0 && !error ? (
        <p className="text-sm text-muted">{r.none}</p>
      ) : (
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-muted">
              <tr>
                <th className="p-2">{r.name}</th>
                <th className="p-2">{r.supplier}</th>
                <th className="p-2">{r.source}</th>
                <th className="p-2">{r.when}</th>
                {canDelete && <th className="p-2"><span className="sr-only">{r.delete}</span></th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="p-2 text-foreground">{row.name}</td>
                  <td className="p-2">{row.is_processor ? r.processor : (row.suppliers?.name ?? "")}</td>
                  <td className="p-2">{row.source === "learned" ? r.sourceLearned : r.sourceTyped}</td>
                  <td className="p-2 whitespace-nowrap">{row.created_at.slice(0, 10)}</td>
                  {canDelete && <td className="p-2"><DeleteNameButton id={row.id} canForget={canDelete} /></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
