"use client";

import { useState } from "react";
import { reportMismatches, type ChosenAnimal } from "@/lib/blood-values/report-match";
import { speciesLabel, sexLabel } from "@/lib/i18n/enum-labels";
import { useI18n } from "@/lib/i18n/I18nProvider";

const inputClass =
  "rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/**
 * What the lab report says about the animal, typed by the person, against the
 * resident chosen (#btchk t4). Optional, and nothing here is saved: it only
 * warns, and a warning has to be ticked before the test can be saved.
 */
export function ReportCheckFields({ animal }: { animal: ChosenAnimal }) {
  const { t } = useI18n();
  const words = t.bloodTests.reportCheck;
  const [name, setName] = useState("");
  const [species, setSpecies] = useState("");
  const [sex, setSex] = useState("");
  const mismatches = reportMismatches({ names: [name], species, sex }, animal);

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-medium text-muted">{words.heading}</legend>
      <p className="text-xs text-muted">{words.hint}</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {words.name}
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {words.species}
          <select value={species} onChange={(e) => setSpecies(e.target.value)} className={inputClass}>
            <option value="">{words.notPrinted}</option>
            <option value="Dog">{t.enums.species.Dog}</option>
            <option value="Cat">{t.enums.species.Cat}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {words.sex}
          <select value={sex} onChange={(e) => setSex(e.target.value)} className={inputClass}>
            <option value="">{words.notPrinted}</option>
            <option value="Male">{t.enums.sex.Male}</option>
            <option value="Female">{t.enums.sex.Female}</option>
          </select>
        </label>
      </div>
      {mismatches.length > 0 && (
        <div role="alert" className="flex flex-col gap-2 rounded border border-danger p-3 text-sm">
          <p className="font-medium text-danger">{words.warning}</p>
          <ul className="list-disc pl-5">
            {mismatches.map((m) => (
              <li key={m.field}>
                {words.differs(
                  words[m.field],
                  m.field === "species" ? speciesLabel(t, m.onReport) : m.field === "sex" ? sexLabel(t, m.onReport) : m.onReport,
                  m.field === "species" ? speciesLabel(t, m.onRecord) : m.field === "sex" ? sexLabel(t, m.onRecord) : m.onRecord,
                )}
              </li>
            ))}
          </ul>
          {/* Keyed by what differs: a changed answer has to be ticked again. */}
          <label key={JSON.stringify(mismatches)} className="flex items-start gap-2">
            <input type="checkbox" required className="mt-1" />
            {words.confirm}
          </label>
        </div>
      )}
    </fieldset>
  );
}
