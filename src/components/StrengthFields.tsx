"use client";

import { useId } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { STRENGTH_UNITS } from "@/lib/prescriptions/dose";

/** A medicine's strength: how much active ingredient is in one dose unit. Named for a form, or controlled. */
export function StrengthFields({
  valueName,
  unitName,
  value,
  unit,
  onValue,
  onUnit,
  className,
}: {
  valueName?: string;
  unitName?: string;
  value?: string;
  unit?: string;
  onValue?: (value: string) => void;
  onUnit?: (unit: string) => void;
  className: string;
}) {
  const { t } = useI18n();
  const id = useId();
  const s = t.prescriptions.strength;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-muted">{s.label}</label>
      <div className="flex gap-2">
        <input
          id={id}
          name={valueName}
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={value}
          onChange={onValue ? (e) => onValue(e.target.value) : undefined}
          className={`${className} w-28`}
        />
        <select
          name={unitName}
          aria-label={s.unit}
          value={unit}
          defaultValue={unit === undefined ? "mg" : undefined}
          onChange={onUnit ? (e) => onUnit(e.target.value) : undefined}
          className={`${className} w-24`}
        >
          {STRENGTH_UNITS.map((u) => (
            <option key={u} value={u}>{u}</option>
          ))}
        </select>
      </div>
      <span className="max-w-64 text-xs text-muted">{s.hint}</span>
    </div>
  );
}
