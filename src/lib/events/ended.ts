/**
 * Over: its last day (or its date, if one day) is before the shelter's today. The public Events page files
 * it under Past events by this test, and the staff pages ask the same one, so they cannot disagree (#evpst).
 */
export function hasEventEnded(ev: { event_date: string; end_date: string | null }, today: string): boolean {
  return (ev.end_date ?? ev.event_date) < today;
}
