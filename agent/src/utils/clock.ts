/**
 * Simulated Clock
 * Starts Friday 9 October 2026 09:00 Europe/London (BST / UTC+1)
 * One minute per pipeline stage.
 */

export const SIMULATED_START_TIMESTAMP = '2026-10-09T09:00:00+01:00';
export const SIMULATED_START_MS = new Date(SIMULATED_START_TIMESTAMP).getTime();

export function getStageTimestamp(stageIndex: number, subOffsetSeconds: number = 0): string {
  const date = new Date(SIMULATED_START_MS + (stageIndex * 60 + subOffsetSeconds) * 1000);
  return date.toISOString();
}

export function formatSimulatedTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    return d.toLocaleString('en-GB', {
      timeZone: 'Europe/London',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }) + ' Europe/London';
  } catch {
    return isoString;
  }
}
