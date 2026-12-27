"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { FormOptions } from "./BillForm";

export type OtherBill = { id: string; label: string };
const Ctx = createContext<{ options: FormOptions; others: OtherBill[] } | null>(null);

/** The bill form's choices and the list's bills, sent ONCE for the page. They used to ride as props on every bill's Change button, so 100 bills sent them 100 times (#bslow t1: 2.1 MB of HTML). */
export function BillOptionsProvider({ options, others, children }: { options: FormOptions; others: OtherBill[]; children: ReactNode }) {
  return <Ctx.Provider value={{ options, others }}>{children}</Ctx.Provider>;
}

export function useBillOptions() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBillOptions needs a BillOptionsProvider");
  return v;
}
