"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { RangeMark } from "@/components/RangeMark";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { CBC_UNITS, CHEMISTRY_UNITS, EXTRA_ROW_LIMIT, panelAnalytes, parseNumber, parseValue, rangeFlag, type Panel } from "@/lib/medical/cbc";

const boxClass =
  "w-full min-w-0 rounded border border-border bg-surface px-2 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/** One printed line: value, unit and the report's own range, marked as it is typed. */
function ValueLine({ prefix, label, named }: { prefix: string; label: string; named?: boolean }) {
  const { t } = useI18n();
  const [value, setValue] = useState("");
  const [low, setLow] = useState("");
  const [high, setHigh] = useState("");
  const [name, setName] = useState("");
  const flag = rangeFlag(parseValue(value), parseNumber(low), parseNumber(high));
  const shown = named ? name || label : label;
  const c = t.bloodTests.cbc;

  return (
    <div className="flex flex-col gap-1 border-b border-border pb-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {named ? (
          <input
            name={`${prefix}.name`}
            aria-label={label}
            placeholder={label}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${boxClass} max-w-xs`}
          />
        ) : (
          <span className="text-sm font-medium text-foreground">{label}</span>
        )}
        <span role="status">{flag && <RangeMark flag={flag} />}</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <label className="flex flex-col gap-1 text-xs text-muted">
          {c.value}
          <input
            name={`${prefix}.value`}
            aria-label={c.fieldOf(c.value, shown)}
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={`${boxClass} ${flag ? "border-danger font-semibold" : ""}`}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          {c.unit}
          <input name={`${prefix}.unit`} aria-label={c.fieldOf(c.unit, shown)} list="cbc-units" className={boxClass} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          {c.low}
          <input
            name={`${prefix}.low`}
            aria-label={c.fieldOf(c.low, shown)}
            inputMode="decimal"
            value={low}
            onChange={(e) => setLow(e.target.value)}
            className={boxClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          {c.high}
          <input
            name={`${prefix}.high`}
            aria-label={c.fieldOf(c.high, shown)}
            inputMode="decimal"
            value={high}
            onChange={(e) => setHigh(e.target.value)}
            className={boxClass}
          />
        </label>
      </div>
    </div>
  );
}

/** The CBC or chemistry boxes (#cbcch t3, t7). Plain named inputs, so whatever fills the form fills the same fields. */
export function CbcValueFields({ panel }: { panel: Panel }) {
  const { t } = useI18n();
  const [extras, setExtras] = useState(0);
  const c = t.bloodTests.cbc;

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-medium text-muted">{panel === "cbc" ? c.heading : c.chemistryHeading}</legend>
      <p className="text-xs text-muted">{c.hint}</p>
      <datalist id="cbc-units">
        {(panel === "cbc" ? CBC_UNITS : CHEMISTRY_UNITS).map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>
      {panelAnalytes(panel).map((a) => (
        <ValueLine key={a} prefix={`cbc.${a}`} label={c.analytes[a]} />
      ))}
      {Array.from({ length: extras }, (_, i) => (
        <ValueLine key={i} prefix={`extra.${i}`} label={c.otherName} named />
      ))}
      {extras < EXTRA_ROW_LIMIT && (
        <div>
          <ActionButton type="button" icon={Plus} compact onClick={() => setExtras(extras + 1)}>
            {c.addOther}
          </ActionButton>
        </div>
      )}
    </fieldset>
  );
}
