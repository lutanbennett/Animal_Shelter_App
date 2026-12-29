import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { toUnitRow, UNIT_COLUMNS, type UnitDbRow, type UnitRow } from "./unit-list";

/**
 * Every unit, archived ones included (they must still print on rows that use them), once per request.
 * Signed out, or on any failure, the list is empty and a unit prints by its stored name. Signed out it is not asked for at
 * all: the database refuses it anyway, about 3,000 times a day on the live site (#sblog t2). getSession() reads the cookie
 * only; it decides whether asking is worthwhile, and the database still decides what is returned.
 */
export const loadUnitList = cache(async (): Promise<UnitRow[]> => {
  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session) return [];
    const { data } = await supabase
      .from("units")
      .select(UNIT_COLUMNS)
      .order("sort_order")
      .order("name")
      .returns<UnitDbRow[]>();
    return (data ?? []).map(toUnitRow);
  } catch {
    return [];
  }
});
