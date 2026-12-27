import Link from "@/components/Link";
import { PublicPhoto } from "@/components/PublicPhoto";
import { PublicVideo } from "@/components/PublicVideo";
import type { PublicMediaItem } from "@/lib/adoption-updates/public-media";

/**
 * The ONE media sub-page pattern (#lifst t3), used by the ready-for-adoption profile and the journey page.
 * The parent draws MediaLink only when there is media behind it; MediaGrid is the sub-page's body. Videos keep
 * preload="none" (PublicVideo), so the sub-page downloads none until one is played.
 */
export function MediaLink({ residentId, label }: { residentId: string; label: string }) {
  return (
    <Link
      href={`/adopt/media/${residentId}`}
      className="inline-flex min-h-11 w-fit items-center font-bold text-site-action-hover underline underline-offset-4 hover:text-site-action"
    >
      {label}
    </Link>
  );
}

export function MediaGrid({
  items,
  photoAlt,
  videoAlt,
}: {
  items: PublicMediaItem[];
  photoAlt: string;
  videoAlt: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((m) =>
        m.video ? (
          <PublicVideo key={m.fileId} fileId={m.fileId} label={videoAlt} className="aspect-[4/3] w-full rounded-xl" />
        ) : (
          <div key={m.fileId} className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-surface">
            <PublicPhoto fileId={m.fileId} alt={photoAlt} sizes="(min-width: 640px) 360px, 100vw" className="object-cover" />
          </div>
        ),
      )}
    </div>
  );
}
