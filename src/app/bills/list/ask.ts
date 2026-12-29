import "server-only";
import { allRows } from "@/lib/bills/export";
import type { SearchKind } from "@/lib/bills/list-search";
import { parseSentence, type Named, type Parsed } from "@/lib/search/sentence";
import { todayIso } from "@/lib/format";
import type { requirePermission } from "@/lib/permissions/require";

type Supabase = Awaited<ReturnType<typeof requirePermission>>["supabase"];

/** #onebx t3: reads the sentence against this shelter's own category, supplier and animal names, under the asker's cards. */
export async function readSentence(supabase: Supabase, kinds: SearchKind[], text: string): Promise<Parsed> {
  const [suppliers, animals] = await Promise.all([
    allRows<{ id: string; name: string }>((from, to) => supabase.from("suppliers").select("id, name").order("id").range(from, to)),
    supabase.rpc("bill_animal_picker"),
  ]);
  if (animals.error) throw new Error(animals.error.message);
  const words = (...values: (string | null | undefined)[]) => values.filter((v): v is string => !!v);
  const named: Named[] = [
    ...kinds.map((k) => ({ kind: "category", id: k.id, names: words(k.label, ...Object.values(k.labels?.label ?? {})) })),
    ...suppliers.map((s) => ({ kind: "supplier", id: s.id, names: [s.name] })),
    ...((animals.data ?? []) as { id: string; name: string; thai_name: string | null }[]).map((a) => ({ kind: "animal", id: a.id, names: words(a.name, a.thai_name) })),
  ];
  return parseSentence(text, { today: todayIso(), named });
}
