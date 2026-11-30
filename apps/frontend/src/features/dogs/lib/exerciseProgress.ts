import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";

/** Sessions averaged at each end of the history. */
export const PROGRESS_WINDOW = 3;

const rate = (events: ScheduledEvent[]) =>
  events.reduce((sum, event) => sum + (event.successfulAttempts ?? 0), 0) /
  events.reduce((sum, event) => sum + event.totalAttempts!, 0);

/**
 * US-010: success of the first vs the last measured sessions (all successful
 * attempts over all attempts, like every rate in the app) and the sessions
 * that beat every earlier one. `measured` is oldest first.
 */
export function exerciseProgress(measured: ScheduledEvent[]) {
  const records = new Set<string>();
  let best = -1;
  measured.forEach((event, index) => {
    const value = event.successfulAttempts! / event.totalAttempts!;
    if (value <= best) return;
    // The first session is the baseline, not a record.
    if (index > 0) records.add(event.id);
    best = value;
  });
  // With only the window's worth of sessions both ends would be the same.
  if (measured.length <= PROGRESS_WINDOW) {
    return { start: null, now: null, records };
  }
  return {
    start: rate(measured.slice(0, PROGRESS_WINDOW)),
    now: rate(measured.slice(-PROGRESS_WINDOW)),
    records,
  };
}
