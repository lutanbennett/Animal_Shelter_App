import type { ResidentOption } from "@/components/ResidentPicker";

/**
 * How the assistant's paperclip hands picked files to the Add a file sheet (#updct t4). The assistant's code only passes them on:
 * the form that stores and files them is the header's own, so nothing of the assistant's reaches Drive (check-drive-ai-boundary).
 */
export type AttachRequest = {
  files: File[];
  /** What was in the typing box: the form reads the animal, date, clinic and amount from it (#updct t5). */
  words: string;
  /** Who can be chosen as the animal the files are about. */
  residents: ResidentOption[];
  /** The form is leaving for another page: the slide-over closes itself. */
  onLeave?: () => void;
};

const EVENT = "lca:attach-files";

export function requestAttach(request: AttachRequest) {
  window.dispatchEvent(new CustomEvent<AttachRequest>(EVENT, { detail: request }));
}

/** Returns the unsubscribe. */
export function onAttachRequest(handler: (request: AttachRequest) => void) {
  const listen = (e: Event) => handler((e as CustomEvent<AttachRequest>).detail);
  window.addEventListener(EVENT, listen);
  return () => window.removeEventListener(EVENT, listen);
}
