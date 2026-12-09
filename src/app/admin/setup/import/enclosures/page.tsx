import { requirePermission } from "@/lib/permissions/require";
import { ImportSheetPage } from "../ImportSheetPage";

/** /admin/setup/import/enclosures (#bulku): add many enclosures from a spreadsheet. Opens on facility.enclosures, the activity canImportSheet asks. */
export default async function Page() {
  await requirePermission("facility.enclosures", "edit");
  return <ImportSheetPage sheet="enclosures" />;
}
