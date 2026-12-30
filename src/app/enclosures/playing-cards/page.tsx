import { FacilitySetupLink } from "@/app/facility-setup/HubLink";
import Link from "@/components/Link";
import { getT } from "@/lib/i18n/get-t";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { sexLabel } from "@/lib/i18n/enum-labels";
import { stripTagMarkup } from "@/lib/note-tags/text";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import type { ResidentCard } from "@/lib/residents/card";
import { getTagOrigin } from "@/lib/tags/origin";
import { birthYears, bothLanguages, offerablePhotos, type PhotoRow, type PlayingCard } from "@/lib/tags/playing-card";
import { SheetBuilder } from "./SheetBuilder";

const PAGE = 1000; // the Data API's row cap

/** Every row of a query, a page at a time: a shelter's photos pass the cap long before its residents do. */
async function all<T>(query: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < PAGE) return rows;
  }
}

/**
 * The print sheet for the residents' playing cards (#tapcd). The words come from public_resident_cards, the same view the chip
 * opens for a visitor, so the sheet can print nothing a visitor could not read by tapping it.
 */
export default async function PlayingCardsPage() {
  const [en, th] = await Promise.all([getDictionary("en"), getDictionary("th")]);
  const { supabase, perms } = await requirePermission("facility.signage_print", "read");
  const [{ t }, tagOrigin, residents, photos] = await Promise.all([
    getT(),
    getTagOrigin(),
    all<ResidentCard>((from, to) => supabase.from("public_resident_cards").select("*").order("name").order("id").range(from, to)),
    // Not a read of attachments: its row policies would be asked about every file in the shelter first (0664).
    all<PhotoRow & { owner_id: string }>((from, to) => supabase.rpc("playing_card_photos").range(from, to)),
  ]);

  const byResident = new Map<string, PhotoRow[]>();
  for (const a of photos) {
    const list = byResident.get(a.owner_id);
    if (list) list.push(a);
    else byResident.set(a.owner_id, [a]);
  }

  const cards: PlayingCard[] = residents
    .filter((r) => r.status === "Resident")
    .map((r) => {
      const description = bothLanguages(r.temperament_notes, r.translations?.temperament_notes);
      return {
        id: r.id,
        code: r.resident_code,
        name: r.name,
        thaiName: r.thai_name?.trim() || null,
        sex: { en: r.sex ? sexLabel(en, r.sex) : null, th: r.sex ? sexLabel(th, r.sex) : null },
        year: birthYears(r.estimated_age_years, r.age_estimated_on),
        description: {
          en: description.en && stripTagMarkup(description.en),
          th: description.th && stripTagMarkup(description.th),
        },
        photos: offerablePhotos(byResident.get(r.id) ?? [], r.profile_photo_drive_file_id),
      };
    });

  return (
    <main className="flex flex-1 flex-col gap-4 p-6">
      {can(perms, "facility.enclosures", "read") && (
        <Link href="/enclosures" className="text-sm text-muted">
          ← {t.enclosures.pageTitle}
        </Link>
      )}
      <div className="flex"><FacilitySetupLink perms={perms} t={t} /></div>
      <h1 className="text-2xl font-semibold text-foreground">{t.playingCards.title}</h1>
      <p className="max-w-prose text-sm text-muted">{t.playingCards.intro}</p>
      {can(perms, "facility.enclosures", "read") && (
        <Link href="/enclosures/tags" className="inline-flex min-h-11 w-fit items-center text-sm font-medium underline">
          {t.enclosures.tagsTitle}
        </Link>
      )}
      <SheetBuilder residents={cards} tagOrigin={tagOrigin} labels={{ en: en.playingCards.face, th: th.playingCards.face }} />
    </main>
  );
}
