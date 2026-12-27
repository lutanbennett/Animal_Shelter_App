"use client";

import { useState, useTransition } from "react";
import Link from "@/components/Link";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { downloadCsv, toCsv } from "@/lib/csv";
import { importSheet, previewSheet, type ImportDone, type ImportPreview } from "./actions";

const cell = "border-b border-border px-2 py-1 text-left align-top";

/**
 * Choose a file, read what would happen, then press the import. Drawn only on a page that already asked canImportSheet; both actions
 * ask it again. The import is offered only when EVERY row is good, so a file with a bad row changes nothing.
 */
export function ImportSheet({ sheet, nextHref }: { sheet: string; nextHref: string }) {
  const { t } = useI18n();
  const m = t.admin.setup.import;
  const write = useWriteCall();
  const [pending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [done, setDone] = useState<ImportDone | null>(null);
  const [inputKey, setInputKey] = useState(0);

  const body = () => {
    const f = new FormData();
    if (file) f.set("file", file);
    return f;
  };
  const reset = () => {
    setFile(null);
    setPreview(null);
    setDone(null);
    setError(null);
    setInputKey((k) => k + 1);
  };
  const check = () =>
    startTransition(async () => {
      setError(null);
      setPreview(null);
      const result = await previewSheet(sheet, body());
      if (!result.ok) return setError(result.error);
      setPreview(result.preview);
    });
  const run = () =>
    startTransition(async () => {
      setError(null);
      const data = body();
      const result = await write((id) => importSheet(sheet, data, id));
      if (!result.ok) return setError(result.error);
      setDone(result.done);
      setPreview(null);
    });
  const downloadRejects = (p: ImportPreview) =>
    downloadCsv(m.rejectsFile, toCsv([[m.colLine, ...p.header, m.colReason], ...p.rejects.map((r) => [String(r.line), ...p.header.map((_, i) => r.cells[i] ?? ""), r.reason])]));

  if (done) {
    return (
      <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
        <p className="text-sm font-medium text-foreground" role="status">
          {m.done(done.added)}
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href={nextHref} className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
            {m.backToSetup}
          </Link>
          <button type="button" onClick={reset} className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
            {m.again}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {m.chooseFile}
        <input
          key={inputKey}
          type="file"
          accept=".csv,text/csv"
          className="text-sm text-foreground"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setPreview(null);
            setError(null);
          }}
        />
      </label>
      <div>
        <ActionButton icon={ACTION_ICONS.save} variant="primary" disabled={pending || !file} onClick={check}>
          {pending && !preview ? m.checking : m.check}
        </ActionButton>
      </div>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {preview && (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">{m.previewHeading}</h2>
          <p className="text-sm text-foreground">{m.goodCount(preview.good.length, preview.total)}</p>
          {preview.rejects.length > 0 && (
            <>
              <p className="text-sm font-medium text-danger">{m.rejectCount(preview.rejects.length)}</p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[30rem] border-collapse text-xs">
                  <thead>
                    <tr className="text-muted">
                      <th className={cell + " font-medium"}>{m.colLine}</th>
                      <th className={cell + " font-medium"}>{m.colReason}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rejects.map((r) => (
                      <tr key={r.line}>
                        <td className={cell}>{r.line}</td>
                        <td className={cell}>{r.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <ActionButton icon={ACTION_ICONS.save} onClick={() => downloadRejects(preview)}>
                  {m.downloadRejects}
                </ActionButton>
              </div>
            </>
          )}
          {preview.good.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] border-collapse text-xs">
                <thead>
                  <tr className="text-muted">
                    {preview.header.map((h) => (
                      <th key={h} className={cell + " font-medium"}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.good.map((cells, i) => (
                    <tr key={i}>
                      {cells.map((c, j) => (
                        <td key={j} className={cell}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {preview.rejects.length > 0 ? (
            <p className="text-sm text-muted">{m.nothingAppliedUntilFixed}</p>
          ) : (
            <div>
              <ActionButton icon={ACTION_ICONS.add} variant="primary" disabled={pending} onClick={run}>
                {pending ? m.importing : m.importN(preview.good.length)}
              </ActionButton>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
