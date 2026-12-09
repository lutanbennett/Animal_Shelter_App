import { requireAnyPermission } from "@/lib/permissions/require";
import { ImportSheetPage } from "../ImportSheetPage";

/** /admin/setup/import/placements (#bulku): record many moves, fosters and adoptions from a spreadsheet. Opens on placement.move or placement.rehome, the activity canImportSheet asks. */
export default async function Page() {
  await requireAnyPermission(["placement.move", "placement.rehome"]);
  return <ImportSheetPage sheet="placements" />;
}
