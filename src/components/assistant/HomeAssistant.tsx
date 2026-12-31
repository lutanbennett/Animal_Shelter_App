"use client";

import { useRef, useState } from "react";
import { fetchAssistantContext } from "@/app/assistant/actions";
import type { AssistantContext } from "@/lib/assistant/data";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { AssistantConversation } from "./AssistantConversation";

/**
 * Home's assistant box. The lists it matches sentences against (every resident, enclosure, clinic, carer) are fetched when the
 * box is first used, as the header's slide-over does, not on every visit (#pgown t8). The conversation stays mounted, so
 * what is typed while they arrive is kept, and a sentence sent before then waits for them.
 */
export function HomeAssistant({ canAttach }: { canAttach: boolean }) {
  const { t } = useI18n();
  const [context, setContext] = useState<AssistantContext | null>(null);
  const [error, setError] = useState<string | null>(null);
  const asked = useRef(false);

  function load() {
    if (asked.current) return;
    asked.current = true;
    setError(null);
    fetchAssistantContext()
      .then((loaded) => {
        setContext(loaded);
        setError(loaded.error);
      })
      .catch((e: unknown) => {
        console.error(e);
        asked.current = false;
        setError(t.common.somethingWentWrong("assistant"));
      });
  }

  return (
    <div onFocusCapture={load} onPointerDownCapture={load} className="flex flex-col gap-2">
      {error ? (
        <p className="text-sm text-danger">
          {t.assistant.couldntLoad}: {error}
        </p>
      ) : null}
      <AssistantConversation context={context ?? { ...NOT_LOADED, canAttach }} ready={context !== null} showExamples={false} />
    </div>
  );
}

const NOT_LOADED: AssistantContext = {
  residents: [],
  zones: [],
  enclosures: [],
  clinics: [],
  carers: [],
  immunizationTypes: [],
  doctors: {},
  canAddDoctor: false,
  medications: [],
  rounds: [],
  canAsk: true,
  canWrite: false,
  canListEnclosures: false,
  navPages: [],
  toolCards: {},
  canAttach: false,
  error: null,
};
