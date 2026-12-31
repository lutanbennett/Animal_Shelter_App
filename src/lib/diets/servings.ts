/**
 * Diets are written as ONE serving (0250). A diet's servings by size are the total servings for the whole day, not for each
 * meal (one serving at each of two meals is 2), so
 * per day = amount per serving x the diet's servings for the dog's size x the dog's portion factor.
 * The same expansion the kitchen batch sheet and the stock forecast use: keep every step exact and
 * round only what is displayed (a zone's batch is summed from unrounded per-dog amounts).
 */

export type DietServings = { small: number; medium: number; large: number };

/** What a new diet starts with, matching the column defaults in 0250. */
export const DEFAULT_SERVINGS: DietServings = { small: 1, medium: 1.5, large: 2 };

/** The servings a dog of this size gets in a day; an unset size reads as Medium, as the forecast does. */
export function servingsFor(servings: DietServings, size: string | null | undefined): number {
  if (size === "Small") return servings.small;
  if (size === "Large") return servings.large;
  return servings.medium;
}

/** One ingredient's amount for a dog for the whole day, unrounded. */
export function dayAmount(qtyPerServing: number, servings: DietServings, size: string | null | undefined, portionFactor: number | null | undefined = null): number {
  return qtyPerServing * servingsFor(servings, size) * (portionFactor ?? 1);
}

/** The day's amount split across the meals; with no meals on record the day is one round. */
export function perMealAmount(dayQty: number, mealsPerDay: number | null | undefined): number {
  return dayQty / (mealsPerDay && mealsPerDay > 0 ? mealsPerDay : 1);
}

/** A float sum of exact amounts can land a hair above the true value (0.1 x 70 = 7.000000000000001). */
const EPSILON = 1e-9;

const roundUp = (value: number, step: number) => String(Math.ceil(value * step - EPSILON) / step);

const isGrams = (unit: string) => unit.trim().toLowerCase() === "g";

/**
 * For display only, on the feeding lists: what one dog, or one enclosure, is given. Rounded UP to one
 * decimal place; grams are always whole (#fdrnd, Lutan).
 */
export function roundUpSmall(value: number, unit: string): string {
  return roundUp(value, isGrams(unit) ? 1 : 10);
}

/**
 * For display only, a whole zone's batch: rounded up to a whole number. A total under 1 can be only one
 * or two dogs, so it keeps one decimal like a single dog's.
 */
export function roundUpTotal(value: number, unit: string): string {
  return value < 1 - EPSILON ? roundUpSmall(value, unit) : roundUp(value, 1);
}

/** For display only: up to three decimals, no trailing zeros ("0.375", "37.5", "2"). */
export function formatAmount(value: number): string {
  return String(Number(value.toFixed(3)));
}
