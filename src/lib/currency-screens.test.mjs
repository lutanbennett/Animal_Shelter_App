// #regst t10 part 1: screens showing the shelter's own money pass its currency to the formatters.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { formatBaht } from "./format.ts";

const SCREENS = [
  "src/app/clinics/[id]/ClinicHub.tsx", "src/app/deliveries/BillTotalsLine.tsx", "src/app/deliveries/DeliverySteps.tsx",
  "src/app/deliveries/page.tsx", "src/app/maintenance/MaintenanceBoard.tsx", "src/app/maintenance/MaintenanceForm.tsx",
  "src/app/maintenance/[id]/MaintenanceBills.tsx", "src/app/maintenance/[id]/MaintenanceJobView.tsx",
  "src/app/management/cashflow/CashflowChart.tsx", "src/app/management/cashflow/CashflowView.tsx",
  "src/app/management/cashflow/fixed-outgoings/FixedOutgoingsEditor.tsx", "src/app/management/dashboard/page.tsx",
  "src/app/management/diets/DietStockCards.tsx", "src/app/management/medications/MedicationStockCards.tsx",
  "src/app/admin/immunization-types/ImmunizationTypesTable.tsx", "src/app/awaiting-documents/page.tsx", "src/app/campaigns/AppealProgressDisplay.tsx",
  "src/app/campaigns/AppealView.tsx", "src/app/campaigns/[id]/page.tsx", "src/app/clinic-visits/[id]/page.tsx", "src/app/management/campaigns/AppealGifts.tsx",
  "src/app/management/campaigns/page.tsx", "src/app/management/campaigns/[id]/page.tsx", "src/app/management/donations/donors/[id]/page.tsx",
  "src/app/management/donations/e-donation/page.tsx", "src/app/management/donations/new/DonationForm.tsx", "src/app/management/donations/page.tsx",
  "src/app/management/tax-pack/page.tsx", "src/app/residents/[id]/[section]/sections/clinic-visits.tsx", "src/components/UnitsPanel.tsx",
];

test("no converted screen calls a money formatter without a currency", () => {
  for (const f of SCREENS) {
    const s = fs.readFileSync(f, "utf8");
    const bad = [...s.matchAll(/\b(formatBaht|formatBahtExact|formatBahtPrice|formatUnitCost)\(((?:[^()]|\([^()]*\))*)\)/g)]
      .filter((m) => !/(currency|currencyCode)\s*$/.test(m[2]));
    assert.deepEqual(bad.map((m) => m[0]), [], f);
  }
});

test("another currency prints its own symbol, Thai default unchanged", () => {
  assert.match(formatBaht(1500, "en", "AUD"), /\$|AUD/);
  assert.doesNotMatch(formatBaht(1500, "en", "AUD"), /฿/);
  assert.match(formatBaht(1500, "en"), /฿/);
});
