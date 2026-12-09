/**
 * The shelter setup steps (#onbwz), as data plus one pure function. docs/decisions/2026-12-08-onboarding-wizard.md
 *
 * Progress is DERIVED from what is already in the database (src/lib/onboarding/facts.ts) and stored nowhere, as the product
 * console's own checklist does. Every step's control depends on ITS OWN prerequisite and on what this login may open,
 * never on the step's place in the list (the fault setup-steps-offer-their-own-control.test.mjs was written for).
 *
 * Pure and client-safe. No role is named anywhere here.
 */
import { canOpen, routeFor } from "@/lib/permissions/routes";
import type { Permissions } from "@/lib/permissions/can";
import { canImportSheet } from "./import/access";
import type { ImportSheet } from "./import/sheets";

export const STEP_KEYS = [
  "cards",
  "people",
  "drive",
  "calendar",
  "zones",
  "enclosures",
  "map",
  "residents",
  "contacts",
  "placements",
  "units",
  "medications",
  "immunizations",
  "procedures",
  "bloodTests",
  "diets",
  "stocktaking",
  "website",
  "shop",
  "signIn",
] as const;
export type StepKey = (typeof STEP_KEYS)[number];

export type StepGroup = "team" | "connections" | "facility" | "animals" | "medical" | "daily" | "public";

type StepDef = {
  group: StepGroup;
  href: string;
  /** Needed before the shelter can work. The rest are listed with when they matter, and never count as unfinished. */
  required: boolean;
  /** Steps that must be done before this one can be done at all. */
  needs?: readonly StepKey[];
  /**
   * The pages with no route entry are an Admin rule, as their own server checks are (who-does-what's writes, Security,
   * Stocktaking, Google connect). Every other step asks its page's registry entry.
   */
  adminRule?: true;
  /** The spreadsheet that can fill this step in (#bulku); offered only to a login canImportSheet lets in. */
  importSheet?: ImportSheet;
  /** The page that types one record at a time, for a step whose own href is its spreadsheet page. */
  alsoHref?: string;
};

export const STEPS: Record<StepKey, StepDef> = {
  cards: { group: "team", href: "/admin/who-does-what", required: true, adminRule: true },
  people: { group: "team", href: "/admin/security", required: true, adminRule: true, needs: ["cards"] },
  drive: { group: "connections", href: "/admin", required: true, adminRule: true },
  calendar: { group: "connections", href: "/admin", required: false, adminRule: true },
  zones: { group: "facility", href: "/admin/zones", required: true, importSheet: "zones" },
  enclosures: { group: "facility", href: "/admin/enclosures", required: true, needs: ["zones"], importSheet: "enclosures" },
  map: { group: "facility", href: "/admin/facility-map", required: false, needs: ["zones"] },
  residents: { group: "animals", href: "/admin/setup/import/residents", required: false, importSheet: "residents", alsoHref: "/residents/new" },
  contacts: { group: "animals", href: "/admin/setup/import/contacts", required: false, importSheet: "contacts", alsoHref: "/contacts" },
  placements: { group: "animals", href: "/admin/setup/import/placements", required: false, needs: ["enclosures", "residents"], importSheet: "placements" },
  units: { group: "medical", href: "/admin/units", required: false },
  medications: { group: "medical", href: "/admin/medications", required: false },
  immunizations: { group: "medical", href: "/admin/immunization-types", required: false },
  procedures: { group: "medical", href: "/admin/procedure-types", required: false },
  bloodTests: { group: "medical", href: "/admin/blood-test-types", required: false },
  diets: { group: "medical", href: "/admin/diets", required: false },
  stocktaking: { group: "daily", href: "/admin/stocktaking", required: false, adminRule: true },
  website: { group: "public", href: "/admin/website", required: false },
  shop: { group: "public", href: "/admin/shop", required: false },
  signIn: { group: "public", href: "/admin/sign-in-buttons", required: false },
};

/** What the database says. "default" is a working setting nobody has had to choose: worth a look, not a task. */
export type StepState = "done" | "todo" | "default";
export type Facts = Record<StepKey, StepState>;

export type Step = {
  key: StepKey;
  group: StepGroup;
  href: string;
  required: boolean;
  state: StepState;
  /** The unmet prerequisites; while there are any, the control points at the first of them instead. */
  waitingFor: StepKey[];
  /** The spreadsheet page for this step when it is not the step's own href and this login may use it. */
  importHref: string | null;
  alsoHref: string | null;
};

export function mayOpenStep(perms: Permissions | null | undefined, key: StepKey): boolean {
  const def = STEPS[key];
  if (def.adminRule) return !!perms?.isAdmin;
  const route = routeFor(def.href);
  return !!route && canOpen(perms, route);
}

/** The steps this login can do something about, each with its own state and prerequisite. */
export function setupSteps(facts: Facts, perms: Permissions | null | undefined): Step[] {
  return STEP_KEYS.filter((key) => mayOpenStep(perms, key)).map((key) => {
    const def = STEPS[key];
    return {
      key,
      group: def.group,
      href: def.href,
      required: def.required,
      state: facts[key],
      waitingFor: (def.needs ?? []).filter((n) => facts[n] !== "done"),
      importHref: def.importSheet && def.href !== `/admin/setup/import/${def.importSheet}` && canImportSheet(perms, def.importSheet) ? `/admin/setup/import/${def.importSheet}` : null,
      alsoHref: def.alsoHref ?? null,
    };
  });
}

/** The first required step still to do and not waiting on another; what the list marks as next. */
export function nextStep(steps: readonly Step[]): StepKey | null {
  return steps.find((s) => s.required && s.state !== "done" && s.waitingFor.length === 0)?.key ?? null;
}
