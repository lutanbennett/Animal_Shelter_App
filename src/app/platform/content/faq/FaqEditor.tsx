"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/ConfirmProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { faqLines, newFaqId, type FaqItem } from "@/lib/site/faq-content";
import { saveProductContent } from "../actions";

const field = "min-h-9 w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground";
const btn = "min-h-11 rounded border border-border bg-surface px-3 py-1 text-sm font-medium text-foreground hover:text-primary disabled:opacity-50 md:min-h-9";
const primary = "min-h-11 rounded bg-primary px-4 py-1 text-sm font-medium !text-white hover:opacity-90 disabled:opacity-50 md:min-h-9";

/**
 * The FAQ's questions (#fqcon). The whole list is one draft and Save writes it, with the order, in one atomic call to the same
 * action the content screen uses (so the same product-admin + aal2 check applies in the database, 0441). Removing a question takes
 * it off the page and parks it below, where it can be put back; nothing is deleted. Controls that act are drawn only at aal2.
 */
export function FaqEditor({ initialLive, initialRemoved, canWrite, stepUpPath }: { initialLive: FaqItem[]; initialRemoved: FaqItem[]; canWrite: boolean; stepUpPath: string }) {
  const { t } = useI18n();
  const f = t.admin.productAdmin.content.faqEditor;
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();
  const saveCall = useWriteCall();
  const [live, setLive] = useState(initialLive);
  const [removed, setRemoved] = useState(initialRemoved);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);

  const touch = () => {
    setMsg(null);
    setDirty(true);
  };
  const set = (id: string, patch: Partial<FaqItem>) => {
    touch();
    setLive((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  };
  const move = (idx: number, by: number) => {
    touch();
    setLive((l) => {
      const n = [...l];
      const to = idx + by;
      if (to < 0 || to >= n.length) return l;
      [n[idx], n[to]] = [n[to], n[idx]];
      return n;
    });
  };
  async function take(i: FaqItem) {
    if (!(await confirm({ body: f.removeConfirm(i.q) }))) return;
    touch();
    setLive((l) => l.filter((x) => x.id !== i.id));
    setRemoved((r) => [...r, i]);
  }
  const restore = (i: FaqItem) => {
    touch();
    setRemoved((r) => r.filter((x) => x.id !== i.id));
    setLive((l) => [...l, i]);
  };
  const add = () => {
    touch();
    setLive((l) => [...l, { id: newFaqId(), q: "", a: "", qTh: "", aTh: "", source: "" }]);
  };

  function save() {
    setMsg(null);
    const lines = faqLines(live, removed);
    startTransition(async () => {
      const result = await saveCall((id) => saveProductContent(lines, id));
      if (!result.ok) return setMsg({ ok: false, text: result.error ?? t.common.somethingWentWrong });
      setDirty(false);
      setMsg({ ok: true, text: f.saved });
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {!canWrite && (
        <p className="max-w-prose rounded-lg border border-border bg-surface p-3 text-sm text-foreground">
          {t.admin.productAdmin.content.needsTwoStep}{" "}
          <Link href={stepUpPath} className="font-medium underline">
            {t.admin.productAdmin.content.verify}
          </Link>
        </p>
      )}
      {canWrite && (
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-3">
          <button type="button" className={primary} disabled={pending || !dirty} onClick={save}>
            {pending ? t.admin.productAdmin.content.saving : t.admin.productAdmin.content.save}
          </button>
          <button type="button" className={btn} disabled={pending} onClick={add}>
            {f.add}
          </button>
          {msg && <span className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`} aria-live="polite">{msg.text}</span>}
        </div>
      )}
      <ol className="flex flex-col gap-4">
        {live.map((i, idx) => (
          <li key={i.id} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4" data-faq-id={i.id}>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm text-foreground">
                {f.questionEn}
                <input className={field} value={i.q} disabled={!canWrite} onChange={(e) => set(i.id, { q: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1 text-sm text-foreground">
                {f.questionTh}
                <input className={field} value={i.qTh} disabled={!canWrite} onChange={(e) => set(i.id, { qTh: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1 text-sm text-foreground">
                {f.answerEn}
                <textarea className={field} rows={4} value={i.a} disabled={!canWrite} onChange={(e) => set(i.id, { a: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1 text-sm text-foreground">
                {f.answerTh}
                <textarea className={field} rows={4} value={i.aTh} disabled={!canWrite} onChange={(e) => set(i.id, { aTh: e.target.value })} />
              </label>
            </div>
            {i.qTh.trim() === "" || i.aTh.trim() === "" ? <p className="text-sm text-muted">{f.thaiMissing}</p> : null}
            <label className="flex flex-col gap-1 text-sm text-foreground">
              {f.source}
              <input className={field} value={i.source} disabled={!canWrite} onChange={(e) => set(i.id, { source: e.target.value })} />
            </label>
            {canWrite && (
              <div className="flex flex-wrap gap-2">
                <button type="button" className={btn} disabled={pending || idx === 0} onClick={() => move(idx, -1)}>
                  {f.up}
                </button>
                <button type="button" className={btn} disabled={pending || idx === live.length - 1} onClick={() => move(idx, 1)}>
                  {f.down}
                </button>
                <button type="button" className={btn} disabled={pending} onClick={() => take(i)}>
                  {f.remove}
                </button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {removed.length > 0 && (
        <section className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4" data-section="faq-removed">
          <h2 className="text-base font-semibold text-foreground">{f.removedTitle}</h2>
          <p className="max-w-prose text-sm text-muted">{f.removedHint}</p>
          {removed.map((i) => (
            <div key={i.id} className="flex flex-wrap items-center gap-3 text-sm text-foreground">
              <span>{i.q || i.id}</span>
              {canWrite && (
                <button type="button" className={btn} disabled={pending} onClick={() => restore(i)}>
                  {f.restore}
                </button>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
