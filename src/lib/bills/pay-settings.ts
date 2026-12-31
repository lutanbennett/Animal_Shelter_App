import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toPayees, type Payee } from "@/lib/bills/payer";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/**
 * The people a bill form offers under "Who paid" (#whopd t2). bill_payees() still returns everyone (the bills list and Repay people
 * name people through it), and this marks a person whose "Can pay for things" setting is off as not current, which the select
 * already treats as "shown only on a bill that names them". A sign-in with no row reads as off. It chooses who is LISTED; it grants nothing.
 * Two people who share a name carry their email, so the select can tell them apart.
 */
export async function loadPayees(supabase: SupabaseClient): Promise<{ payees: Payee[]; error: string | null }> {
  const [rpc, logins, contacts] = await Promise.all([
    supabase.rpc("bill_payees"),
    supabase.from("login_pay_settings").select("user_id, can_pay_for_things").returns<{ user_id: string; can_pay_for_things: boolean }[]>(),
    supabase.from("contacts").select("id, email, can_pay_for_things").returns<{ id: string; email: string | null; can_pay_for_things: boolean }[]>(),
  ]);
  const error = await dbErrorTextOrNull("bills.pay-settings", rpc.error ?? logins.error ?? contacts.error);
  const on = new Set<string>();
  for (const l of logins.data ?? []) if (l.can_pay_for_things) on.add(`user:${l.user_id}`);
  const email = new Map<string, string>();
  for (const c of contacts.data ?? []) {
    if (c.can_pay_for_things) on.add(`contact:${c.id}`);
    if (c.email) email.set(`contact:${c.id}`, c.email);
  }
  const { data: users } = await supabase.from("app_users").select("id, email").returns<{ id: string; email: string | null }[]>();
  for (const u of users ?? []) if (u.email) email.set(`user:${u.id}`, u.email);
  const payees = toPayees(rpc.data).map((p) => {
    const key = `${p.kind}:${p.id}`;
    return { ...p, current: p.current && on.has(key), email: email.get(key) };
  });
  return { payees, error };
}
