/** Medicine strength and the mg/kg dose proposal (#rxcap t5, 0559). Pure and client-safe. */

export const STRENGTH_UNITS = ["mcg", "mg", "g", "IU"] as const;
export type StrengthUnit = (typeof STRENGTH_UNITS)[number];

/** Micrograms in one of each mass unit. IU is not a mass, so it only ever matches IU. */
const MICROGRAMS: Record<Exclude<StrengthUnit, "IU">, number> = { mcg: 1, mg: 1000, g: 1_000_000 };

export function isStrengthUnit(value: string | null | undefined): value is StrengthUnit {
  return STRENGTH_UNITS.includes(value as StrengthUnit);
}

/** The pair as typed. Both or neither (0559's check); "invalid" = a number not above zero or with no unit. */
export function parseStrength(
  value: string | null | undefined,
  unit: string | null | undefined,
): { strength_value: number | null; strength_unit: StrengthUnit | null } | "invalid" {
  const typed = (value ?? "").trim();
  if (!typed) return { strength_value: null, strength_unit: null };
  const n = Number(typed);
  if (!Number.isFinite(n) || n <= 0 || !isStrengthUnit(unit)) return "invalid";
  return { strength_value: n, strength_unit: unit };
}

/**
 * (dose per kg × weight) ÷ strength of one dose unit, in the same mass unit. Null when anything is missing or the
 * units cannot be compared. Two decimals, or two significant figures for a dose too small for that.
 */
export function proposeDose(input: {
  perKg: number;
  perKgUnit: StrengthUnit;
  weightKg: number | null;
  strengthValue: number | null;
  strengthUnit: string | null;
}): number | null {
  const { perKg, perKgUnit, weightKg, strengthValue, strengthUnit } = input;
  if (!(perKg > 0) || weightKg == null || !(weightKg > 0)) return null;
  if (strengthValue == null || !(strengthValue > 0) || !isStrengthUnit(strengthUnit)) return null;
  if ((perKgUnit === "IU") !== (strengthUnit === "IU")) return null;
  const factor = perKgUnit === "IU" || strengthUnit === "IU" ? 1 : MICROGRAMS[perKgUnit] / MICROGRAMS[strengthUnit];
  const raw = (perKg * weightKg * factor) / strengthValue;
  const rounded = Math.round(raw * 100) / 100;
  return rounded >= 0.1 ? rounded : Number(raw.toPrecision(2));
}
