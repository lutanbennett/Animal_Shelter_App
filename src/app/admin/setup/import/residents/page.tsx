import { requirePermission } from "@/lib/permissions/require";
import { ImportSheetPage } from "../ImportSheetPage";

/** /admin/setup/import/residents (#bulku): register many residents from a spreadsheet. Opens on resident.register, the activity canImportSheet asks. */
export default async function Page() {
  await requirePermission("resident.register");
  return <ImportSheetPage sheet="residents" />;
}
