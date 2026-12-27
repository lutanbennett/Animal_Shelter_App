import Link from "@/components/Link";
import { getT } from "@/lib/i18n/get-t";
import { createClient } from "@/lib/supabase/server";
import { loadPermissions } from "@/lib/permissions/load";
import { loadImportCatalogue } from "@/lib/onboarding/import/load";
import { SHEET_COLUMNS, SHEET_NEEDS, type ImportSheet as Sheet } from "@/lib/onboarding/import/sheets";
import { ImportSheet } from "./ImportSheet";

/**
 * One sheet of the setup wizard's uploads (#bulku). Each page file guards with its own activity (the same one canImportSheet asks),
 * then renders this. The lists below are what the earlier sheets loaded, written as the file must write them.
 */
export async function ImportSheetPage({ sheet }: { sheet: Sheet }) {
  const { t } = await getT();
  const m = t.admin.setup.import;
  const supabase = await createClient();
  const cat = await loadImportCatalogue(supabase, await loadPermissions());
  const list = (items: string[]) => (items.length === 0 ? <p className="text-sm text-muted">{m.noneYet}</p> : <p className="text-sm text-foreground">{items.join(" · ")}</p>);
  const needs = SHEET_NEEDS[sheet];

  return (
    <main className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{m.sheetTitle[sheet]}</h1>
        <p className="text-sm text-muted">{m.sheetIntro[sheet]}</p>
      </div>
      <Link href="/admin/setup" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
        {m.backToSetup}
      </Link>
      {"error" in cat && <p className="text-sm text-danger">{m.fault.loadFailed(cat.error)}</p>}
      {needs.length > 0 && <p className="text-sm text-muted">{m.loadFirst(needs.map((n) => m.sheetTitle[n]).join(", "))}</p>}
      <section className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4 text-sm text-foreground">
        <p>{m.stepTemplate}</p>
        <a href={`/admin/setup/import-template/${sheet}`} download className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
          {m.templateLink}
        </a>
        <p>{m.stepColumns(SHEET_COLUMNS[sheet].join(", "))}</p>
        <p>{m.stepRules}</p>
      </section>
      <ImportSheet sheet={sheet} nextHref="/admin/setup" />
      {!("error" in cat) && (
        <section className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
          <h2 className="text-lg font-semibold text-foreground">{m.namesHeading}</h2>
          {(sheet === "enclosures" || sheet === "residents" || sheet === "placements") && (
            <>
              <h3 className="text-sm font-medium text-muted">{m.zonesHeading}</h3>
              {list(cat.zones.filter((z) => !z.protected).map((z) => z.name))}
            </>
          )}
          {(sheet === "residents" || sheet === "placements") && (
            <>
              <h3 className="text-sm font-medium text-muted">{m.enclosuresHeading}</h3>
              {list(cat.enclosures.filter((e) => !e.protected).map((e) => e.zoneName + " / " + e.name))}
            </>
          )}
          {sheet === "placements" && (
            <>
              <h3 className="text-sm font-medium text-muted">{m.residentsHeading}</h3>
              {list(cat.residents.map((r) => r.name))}
              <h3 className="text-sm font-medium text-muted">{m.carersHeading}</h3>
              {list(cat.contacts.filter((c) => c.type === "Carer").map((c) => c.name))}
            </>
          )}
          {sheet === "residents" && (
            <>
              <h3 className="text-sm font-medium text-muted">{m.dietsHeading}</h3>
              {list(cat.diets.map((d) => d.name))}
            </>
          )}
        </section>
      )}
    </main>
  );
}
