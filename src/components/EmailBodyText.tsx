/**
 * The plain text an emailed message carried, shown read-only and folded away (#nodoc t54, option A). React escapes it, so it is only ever text.
 * The caller decides whether to draw it, by the card its row's other actions ask; this component takes no part in access.
 */
export function EmailBodyText({ label, text }: { label: string; text: string | null | undefined }) {
  if (!text) return null;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted">{label}</summary>
      <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded border border-border p-2 font-sans text-sm text-foreground">{text}</pre>
    </details>
  );
}
