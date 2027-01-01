const VISITS = /^\/residents\/[0-9a-f-]{36}\/clinic-visits$/i;

/**
 * Where a save goes when its form was opened as a pop-up over the clinic visits tab (#pgfx2 t11): back there, with a new
 * `saved` value the pop-up watches for and closes on. Only that one address is ever accepted.
 */
export function popupReturn(formData: FormData, fallback: string): string {
  const back = formData.get("returnTo");
  return typeof back === "string" && VISITS.test(back) ? `${back}?saved=${Date.now()}` : fallback;
}
