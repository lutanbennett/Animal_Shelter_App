import type { ReactNode } from "react";
import { BloodTestTypesTable } from "@/app/admin/blood-test-types/BloodTestTypesTable";
import { CreateBloodTestTypeForm } from "@/app/admin/blood-test-types/CreateBloodTestTypeForm";
import { loadBloodTestTypes } from "@/app/admin/blood-test-types/load";
import { CreateImmunizationTypeForm } from "@/app/admin/immunization-types/CreateImmunizationTypeForm";
import { ImmunizationTypesTable } from "@/app/admin/immunization-types/ImmunizationTypesTable";
import { loadImmunizationTypes } from "@/app/admin/immunization-types/load";
import { CreateProcedureTypeForm } from "@/app/admin/procedure-types/CreateProcedureTypeForm";
import { loadProcedureTypes } from "@/app/admin/procedure-types/load";
import { ProcedureTypesTable } from "@/app/admin/procedure-types/ProcedureTypesTable";
import { LargerScreenNotice } from "@/components/LargerScreenNotice";
import { getT } from "@/lib/i18n/get-t";
import { loadStocktakingSwitches } from "@/lib/management/stocktaking-switches";
import { requirePermission } from "@/lib/permissions/require";
import { createClient } from "@/lib/supabase/server";

/**
 * Medical settings (#mrhub t6): the vaccination, procedure and blood test type lists on one page, each with its add form.
 * All three lists and their actions ask reference.types edit, as the route and this page do, so there is no per-part gate to draw.
 */
export default async function MedicalSettingsPage() {
  await requirePermission("reference.types", "edit");
  const supabase = await createClient();
  const { t } = await getT();
  const m = t.medicalSettings;

  const [switches, vaccines, procedures, bloodTests] = await Promise.all([
    loadStocktakingSwitches(supabase),
    loadImmunizationTypes(supabase),
    loadProcedureTypes(supabase),
    loadBloodTestTypes(supabase),
  ]);

  const unpriced = vaccines.immunizationTypes.filter((x) => x.cost == null).map((x) => x.name);
  const errors = [
    vaccines.error && `${t.admin.immunizationTypes.couldntLoad}: ${vaccines.error}`,
    procedures.typesError && `${t.admin.procedureTypes.couldntLoad}: ${procedures.typesError}`,
    procedures.usageError && `${t.admin.procedureTypes.couldntLoadUsage}: ${procedures.usageError}`,
    bloodTests.typesError && `${t.admin.bloodTestTypes.couldntLoad}: ${bloodTests.typesError}`,
    bloodTests.usageError && `${t.admin.bloodTestTypes.couldntLoadUsage}: ${bloodTests.usageError}`,
  ].filter(Boolean);

  const figures = [
    { href: "#vaccines", label: m.vaccines, value: vaccines.immunizationTypes.length },
    { href: "#procedures", label: m.procedures, value: procedures.procedureTypes.length },
    { href: "#blood-tests", label: m.bloodTests, value: bloodTests.bloodTestTypes.length },
  ];

  const section = (id: string, title: string, subtitle: string, addLabel: string, form: ReactNode, list: ReactNode) => (
    <section id={id} className="flex min-w-0 scroll-mt-4 flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        <p className="text-sm text-muted">{subtitle}</p>
      </div>
      <details className="flex flex-col gap-2">
        <summary className="inline-flex min-h-11 w-fit cursor-pointer items-center rounded border border-primary px-4 text-sm font-medium text-primary hover:bg-surface-hover">
          {addLabel}
        </summary>
        <div className="mt-2">{form}</div>
      </details>
      {list}
    </section>
  );

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{m.title}</h1>
        <p className="text-sm text-muted">{m.subtitle}</p>
      </div>

      {errors.map((e) => (
        <p key={String(e)} className="text-sm text-danger">{e}</p>
      ))}

      {vaccines.immunizationTypes.length > 0 && (
        <p className="rounded border border-border bg-surface p-3 text-sm font-medium text-foreground">
          {unpriced.length ? m.noPrice(unpriced.join(", ")) : m.allPriced}
        </p>
      )}

      <dl className="grid grid-cols-3 gap-3">
        {figures.map((f) => (
          <a key={f.href} href={f.href} className="rounded border border-border bg-surface p-3 hover:bg-surface-hover">
            <dt className="text-xs font-medium text-muted">{f.label}</dt>
            <dd className="text-2xl font-semibold text-foreground">{f.value}</dd>
          </a>
        ))}
      </dl>

      {section(
        "vaccines",
        m.vaccines,
        t.admin.immunizationTypes.subtitle,
        t.nav.immunizationTypesNew,
        <CreateImmunizationTypeForm idPrefix="vaccine-" />,
        <LargerScreenNotice>
          <ImmunizationTypesTable immunizationTypes={vaccines.immunizationTypes} stocktaking={switches.medical} />
        </LargerScreenNotice>,
      )}
      {section(
        "procedures",
        m.procedures,
        t.admin.procedureTypes.subtitle,
        t.nav.procedureTypesNew,
        <CreateProcedureTypeForm idPrefix="procedure-" />,
        <ProcedureTypesTable procedureTypes={procedures.procedureTypes} />,
      )}
      {section(
        "blood-tests",
        m.bloodTests,
        t.admin.bloodTestTypes.subtitle,
        t.nav.bloodTestTypesNew,
        <CreateBloodTestTypeForm idPrefix="blood-" />,
        <BloodTestTypesTable bloodTestTypes={bloodTests.bloodTestTypes} />,
      )}
    </main>
  );
}
