import type { Metadata } from "next";
import { linkFiles } from "@/lib/shelter-export-store";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

/**
 * What a shelter sees when it opens the link it was sent (0495). Opening the page takes nothing: a mail scanner that follows
 * links must not use the one download up, so each file is taken by pressing its button (a POST).
 */
export default async function ShelterExportLinkPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { t } = await getT();
  const p = t.admin.productAdmin.exportPage;
  const files = await linkFiles(token);
  return (
    <main className="mx-auto flex max-w-prose flex-col gap-4 p-6">
      {files.length === 0 ? (
        <>
          <h1 className="text-xl font-semibold">{p.goneTitle}</h1>
          <p>{p.gone}</p>
        </>
      ) : (
        <>
          <h1 className="text-xl font-semibold">{p.title(files[0].shelter_name)}</h1>
          <p>{p.intro(files[0].expires_at.slice(0, 10))}</p>
          <ul className="flex flex-col gap-4">
            {files.map((f) => (
              <li key={f.file} className="flex flex-col gap-1">
                <p>{f.file.endsWith(".zip") ? p.sheets : p.database}</p>
                <p className="break-all text-xs text-muted">{f.file}</p>
                {f.used ? (
                  <p className="text-sm text-muted">{p.used}</p>
                ) : (
                  <form method="post" action={`/platform/export/${token}/get`}>
                    <input type="hidden" name="file" value={f.file} />
                    <button type="submit" className="rounded-md border border-border px-4 py-2 font-medium">
                      {p.download}
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
