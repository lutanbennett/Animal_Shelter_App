"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Copy, FolderInput, type LucideIcon } from "lucide-react";
import { useConfirm } from "@/components/ConfirmProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import type { HubKey } from "@/lib/permissions/routes";
import { boxesOf, deleteReplica, EMPTY_LAYOUT, moveItem, replicateItem, rowsFromLayout, type NavLayout } from "@/lib/menu/nav-layout";
import { saveNavLayout } from "./actions";

type Item = { path: string; label: string; at: number };
/** After every page the registry places, where hubPageTiles puts a moved page or a copy. */
const LATE = 10000;

/**
 * The hubs as boxes. Drag a page by its handle into another box to move it; Replicate puts the same page in one more box;
 * Delete is drawn only on a replica, never on an original, so every page is always in exactly one box of its own.
 * Everything here is held in the browser until Save; Reset to default clears it.
 */
export function NavLayoutEditor({
  items,
  fixed,
  defaults,
  layout: initial,
  hubs,
}: {
  items: Item[];
  fixed: (Item & { hub: HubKey })[];
  defaults: Record<string, HubKey>;
  layout: NavLayout;
  hubs: { key: HubKey; title: string }[];
}) {
  const { t } = useI18n();
  const n = t.account.navLayout;
  const save = useWriteCall();
  const confirm = useConfirm();
  const router = useRouter();
  const [layout, setLayout] = useState<NavLayout>(initial);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // On a phone each box starts closed and its heading opens it; from md up every box is always open.
  const [open, setOpen] = useState<HubKey[]>([]);
  const [dragging, setDragging] = useState<string | null>(null);

  const commit = (next: NavLayout) => {
    setLayout(next);
    setMessage(null);
  };
  const persist = (next: NavLayout) =>
    start(async () => {
      setError(null);
      const r = await save((id) => saveNavLayout(id, rowsFromLayout(next)));
      if (r.ok) {
        setMessage(n.saved);
        router.refresh();
      } else setError(("error" in r && r.error) || n.failed);
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {hubs.map((hub) => {
          // In the heading's own order; two cards with one name are drawn once there, so once here.
          const here = [
            ...items
              .filter((i) => boxesOf(layout, defaults, i.path).includes(hub.key))
              .map((i) => ({
                ...i,
                fixed: false,
                at: (layout.replicas[i.path] ?? []).includes(hub.key) ? LATE + 1 : layout.moved[i.path] === hub.key ? LATE : i.at,
              })),
            ...fixed.filter((f) => f.hub === hub.key).map((f) => ({ ...f, fixed: true })),
          ]
            .sort((a, b) => a.at - b.at)
            .filter((i, n, all) => all.findIndex((o) => o.label === i.label) === n);
          if (!here.length) return null;
          return (
            <section
              key={hub.key}
              aria-label={hub.title}
              data-hub={hub.key}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragging) commit(moveItem(layout, defaults, dragging, hub.key));
                setDragging(null);
              }}
              className="flex flex-col md:min-h-32 gap-2 rounded-lg border border-border bg-surface p-3"
            >
              <h2 className="text-base font-semibold text-foreground">
                <button
                  type="button"
                  aria-expanded={open.includes(hub.key)}
                  onClick={() => setOpen((o) => (o.includes(hub.key) ? o.filter((k) => k !== hub.key) : [...o, hub.key]))}
                  className="flex min-h-11 w-full items-center justify-between gap-2 text-left md:hidden"
                >
                  {hub.title}
                  <ChevronDown aria-hidden="true" className={`h-5 w-5 shrink-0 ${open.includes(hub.key) ? "rotate-180" : ""}`} />
                </button>
                <span className="hidden md:inline">{hub.title}</span>
              </h2>
              <ul className={`flex-col gap-2 ${open.includes(hub.key) ? "flex" : "hidden md:flex"}`}>
                {here.map((item) => {
                  if (item.fixed) {
                    return (
                      <li key={item.path} data-path={item.path} className="flex flex-wrap items-center gap-2 rounded border border-border px-2 py-1 text-sm">
                        <span className="flex-1 text-foreground">{item.label}</span>
                        <span className="text-muted">{n.fixed}</span>
                      </li>
                    );
                  }
                  const isReplica = (layout.replicas[item.path] ?? []).includes(hub.key);
                  const others = hubs.filter((h) => !boxesOf(layout, defaults, item.path).includes(h.key));
                  return (
                    <li
                      key={item.path}
                      data-path={item.path}
                      data-replica={isReplica ? "yes" : "no"}
                      draggable={!isReplica}
                      onDragStart={() => setDragging(item.path)}
                      className="flex flex-wrap items-center gap-2 rounded border border-border bg-background px-2 py-1 text-sm"
                    >
                      <span className="flex-1 text-foreground">
                        {item.label}
                        {isReplica ? <span className="ml-1 text-muted">({n.replica})</span> : null}
                      </span>
                      {!isReplica && others.length > 0 ? (
                        <IconPicker
                          icon={FolderInput}
                          label={`${n.moveTo}: ${item.label}`}
                          heading={n.moveTo}
                          cancel={t.common.cancel}
                          hubs={others}
                          onPick={(to) => commit(moveItem(layout, defaults, item.path, to))}
                        />
                      ) : null}
                      {others.length > 0 ? (
                        <IconPicker
                          icon={Copy}
                          label={`${n.replicate}: ${item.label}`}
                          heading={n.replicate}
                          cancel={t.common.cancel}
                          hubs={others}
                          onPick={(to) => commit(replicateItem(layout, defaults, item.path, to))}
                        />
                      ) : null}
                      {isReplica ? (
                        <button
                          type="button"
                          onClick={() => commit(deleteReplica(layout, item.path, hub.key))}
                          className="rounded border border-border px-2 py-0.5 text-danger hover:bg-surface-hover"
                        >
                          {n.delete}
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() => persist(layout)}
          className="rounded bg-primary px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {n.save}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={async () => {
            if (!(await confirm({ destructive: false, body: n.resetConfirm, confirmLabel: n.reset }))) return;
            commit(EMPTY_LAYOUT);
            persist(EMPTY_LAYOUT);
          }}
          className="rounded border border-border px-3 py-2 text-sm text-foreground hover:bg-surface-hover disabled:opacity-60"
        >
          {n.reset}
        </button>
        {message ? <span role="status" className="text-sm text-muted">{message}</span> : null}
        {error ? <span role="alert" className="text-sm text-danger">{error}</span> : null}
      </div>
    </div>
  );
}

/** An icon that opens a pop-up listing the boxes a page can go to, empty ones included. */
function IconPicker({ icon: Icon, label, heading, cancel, hubs, onPick }: { icon: LucideIcon; label: string; heading: string; cancel: string; hubs: { key: HubKey; title: string }[]; onPick: (to: HubKey) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const choice = "flex min-h-11 w-full items-center justify-center rounded border border-border px-3 text-sm text-foreground hover:bg-surface-hover";
  return (
    <>
      <button
        type="button"
        title={heading}
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-border bg-surface text-foreground hover:bg-surface-hover"
      >
        <Icon aria-hidden="true" className="h-5 w-5" />
      </button>
      <dialog
        ref={dialog}
        aria-label={label}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        className="m-auto w-72 max-w-[90vw] rounded-lg border border-border bg-surface p-0 text-foreground backdrop:bg-black/50"
      >
        <div className="flex flex-col gap-2 p-4">
          <h2 className="text-center text-base font-semibold">{label}</h2>
          {hubs.map((h) => (
            <button
              key={h.key}
              type="button"
              className={choice}
              onClick={() => {
                dialog.current?.close();
                onPick(h.key);
              }}
            >
              {h.title}
            </button>
          ))}
          <button type="button" className={`${choice} text-muted`} onClick={() => dialog.current?.close()}>
            {cancel}
          </button>
        </div>
      </dialog>
    </>
  );
}
