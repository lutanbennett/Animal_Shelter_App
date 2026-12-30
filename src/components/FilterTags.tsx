import Link from "@/components/Link";

/** What is narrowing a list, as small tags that can each be removed; it stays in sight while the bars are folded (#onebx t10). */
export function FilterTags({
  label,
  tags,
  note = null,
  warning = null,
}: {
  label: string;
  tags: { key: string; label: string; href: string; removeLabel: string }[];
  /** What the person typed, when the tags came from a sentence. */
  note?: string | null;
  /** What of it was not understood. */
  warning?: string | null;
}) {
  if (!tags.length && !note && !warning) return null;
  return (
    <div className="flex flex-col gap-2" role="status">
      {note && <p className="break-words text-sm text-muted">{note}</p>}
      {tags.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2" aria-label={label}>
          <li className="text-sm text-muted">{label}</li>
          {tags.map((tag) => (
            <li key={tag.key}>
              <Link href={tag.href} aria-label={tag.removeLabel} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary px-3 text-sm text-foreground hover:bg-surface-hover">
                {tag.label}
                <span aria-hidden="true">✕</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {warning && <p className="break-words text-sm text-danger">{warning}</p>}
    </div>
  );
}
