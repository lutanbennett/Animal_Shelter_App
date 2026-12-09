import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { loadPermissions } from "@/lib/permissions/load";
import { canImportSheet } from "@/lib/onboarding/import/access";
import { loadImportCatalogue } from "@/lib/onboarding/import/load";
import { isImportSheet, templateRows } from "@/lib/onboarding/import/sheets";
import { toCsv } from "@/lib/csv";

/**
 * The spreadsheet to fill in for one sheet of the setup wizard: the exact columns the importer accepts, then comment rows (first cell
 * "#", skipped on import) with a worked example and the names this shelter has already loaded, so the typist picks rather than spells.
 * Asks the same question the page does (canImportSheet). UTF-8 with a byte-order mark, so Excel opens Thai names correctly.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ sheet: string }> }) {
  const { sheet } = await ctx.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { t } = await getT();
  if (!user) return new Response(t.admin.setup.import.fault.notAllowed, { status: 401 });
  if (!isImportSheet(sheet)) return new Response(t.admin.setup.import.fault.noFile, { status: 404 });
  const perms = await loadPermissions();
  if (!canImportSheet(perms, sheet)) return new Response(t.admin.setup.import.fault.notAllowed, { status: 403 });
  const cat = await loadImportCatalogue(supabase, perms);
  if ("error" in cat) return new Response(t.admin.setup.import.fault.loadFailed(cat.error), { status: 500 });
  return new Response("﻿" + toCsv(templateRows(sheet, cat)), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="setup-${sheet}-template.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
