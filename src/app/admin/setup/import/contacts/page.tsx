import { requirePermission } from "@/lib/permissions/require";
import { ImportSheetPage } from "../ImportSheetPage";

/** /admin/setup/import/contacts (#bulku): add many contacts from a spreadsheet. Opens on contacts.add, the activity canImportSheet asks. */
export default async function Page() {
  await requirePermission("contacts.add");
  return <ImportSheetPage sheet="contacts" />;
}
