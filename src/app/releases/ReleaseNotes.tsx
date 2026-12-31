"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { loadReleaseNotes } from "./actions";
import type { ViewNote } from "./notes";

/**
 * The body of one release's <details>. The newest arrives with its notes; the
 * others are read the first time they are opened, by a press or by
 * OpenReleaseFromHash, and kept.
 */
export function ReleaseNotes({ version, showAll, roleName, initial }: { version: string; showAll: boolean; roleName: string | null; initial: ViewNote[] | null }) {
  const { t } = useI18n();
  const [notes, setNotes] = useState(initial);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const have = notes != null;

  useEffect(() => {
    const details = box.current?.closest("details");
    if (have || !details) return;
    let asking = false;
    const load = () => {
      if (!details.open || asking) return;
      asking = true;
      setFailed(false);
      const fail = () => {
        asking = false; // closing and opening it tries again
        setFailed(true);
      };
      loadReleaseNotes(version, showAll).then((found) => (found ? setNotes(found) : fail()), fail);
    };
    load(); // already open: opened before this ran, or kept open from the other view
    details.addEventListener("toggle", load);
    return () => details.removeEventListener("toggle", load);
  }, [have, version, showAll]);

  return (
    <div ref={box}>
      {notes ? (
        <ul className="flex list-disc flex-col gap-1 pr-4 pb-4 pl-11 text-sm text-foreground">
          {notes.map((note, i) => (
            <Note key={i} note={note} roleName={roleName} />
          ))}
        </ul>
      ) : (
        <p role="status" className={`pr-4 pb-4 pl-11 text-sm ${failed ? "text-danger" : "text-muted"}`}>
          {failed ? t.common.somethingWentWrong("releases") : t.common.loading}
        </p>
      )}
    </div>
  );
}

/** `roleName` is the reader's role, when the page knows it: a note outside it is greyed and says so. */
export function Note({ note, roleName }: { note: ViewNote; roleName: string | null }) {
  const { t } = useI18n();
  if (note.mine || !roleName) return <li>{note.text}</li>;
  return (
    <li className="opacity-60">
      {note.text}{" "}
      <span className="text-xs font-medium text-muted">{t.releases.notForRole(roleName)}</span>
    </li>
  );
}
