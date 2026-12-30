/**
 * #stpie t2: one shelter's storage, for its console card and the Shelter status page. No hooks and no "use client": both a client component
 * and a server page draw it. A shelter on the platform's storage shows used against its allocation, amber at 80% and red at 95% (the same
 * thresholds as the System status tile). One with its own Google storage shows only what is used: the console does not know that limit.
 */
const GB = 1024 ** 3;
export const formatBytes = (bytes: number) =>
  bytes >= GB
    ? `${(bytes / GB).toLocaleString("en", { maximumFractionDigits: bytes >= 100 * GB ? 0 : 1 })} GB`
    : bytes >= 1024 ** 2
      ? `${Math.round(bytes / 1024 ** 2)} MB`
      : `${Math.ceil(bytes / 1024)} KB`;

export type StorageFigures = { on_platform: boolean; allocation_bytes: number; used_bytes: number } | undefined;
export type StorageWords = {
  none: string;
  ownUsed: (used: string) => string;
  ofAllocation: (used: string, allocation: string, percent: number) => string;
};

export function StoragePie({ store, driveStatus, w }: { store: StorageFigures; driveStatus: string; w: StorageWords }) {
  if (!store?.on_platform) {
    // A dead connection is still the shelter's own storage, with a figure from before it broke; the card says it is broken separately.
    const own = store && (driveStatus === "connected" || driveStatus === "dead");
    return <p className={`text-sm ${own ? "text-foreground" : "text-muted"}`}>{own ? w.ownUsed(formatBytes(store.used_bytes)) : w.none}</p>;
  }
  const percent = store.allocation_bytes > 0 ? Math.round((store.used_bytes / store.allocation_bytes) * 100) : 0;
  const tone = percent >= 95 ? "text-danger" : percent >= 80 ? "text-warning" : "text-success";
  const text = w.ofAllocation(formatBytes(store.used_bytes), formatBytes(store.allocation_bytes), percent);
  // A circle of radius r drawn with a stroke 2r wide fills the disc, so a dash of p% is a p% slice.
  const r = 8;
  const around = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-2">
      <svg aria-hidden="true" viewBox="0 0 32 32" className={`h-10 w-10 shrink-0 -rotate-90 ${tone}`}>
        <circle cx="16" cy="16" r="16" className="fill-border" />
        <circle cx="16" cy="16" r={r} fill="none" stroke="currentColor" strokeWidth={r * 2} strokeDasharray={`${(Math.min(percent, 100) / 100) * around} ${around}`} />
      </svg>
      <p className={`text-sm ${percent >= 80 ? tone : "text-foreground"}`}>{text}</p>
    </div>
  );
}
