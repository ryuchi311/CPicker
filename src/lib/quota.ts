/**
 * Per-user quota estimation. Every user spends quota on their OWN Google Cloud
 * project (default 10,000 units/day, reset at midnight Pacific Time).
 * Counts are tracked per tab session and per Pacific-Time day.
 */

export const DAILY_QUOTA_DEFAULT = 10_000;
const STORAGE_KEY = 'ycp.quota';
const PT = 'America/Los_Angeles';

export function pacificDate(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: PT, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/** Milliseconds until the next midnight in Pacific Time. */
export function msUntilPacificMidnight(d = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: PT,
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const elapsed = (get('hour') * 3600 + get('minute') * 60 + get('second')) * 1000 + d.getMilliseconds();
  return 86_400_000 - elapsed;
}

export interface QuotaState {
  date: string;
  units: number;
}

export function loadQuota(): QuotaState {
  const today = pacificDate();
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const q = JSON.parse(raw) as QuotaState;
      if (q.date === today && Number.isFinite(q.units)) return q;
    }
  } catch {
    /* ignore */
  }
  return { date: today, units: 0 };
}

export function saveQuota(q: QuotaState): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(q));
  } catch {
    /* ignore */
  }
}

/** Threshold above which we ask for confirmation before fetching. */
export const LARGE_FETCH_UNITS = 500;
