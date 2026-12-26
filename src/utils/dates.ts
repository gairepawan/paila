let clockOffsetMs = 0;
let timeSource: 'online' | 'device' = 'device';
let lastSyncedAt: number | null = null;

export interface TimeSyncResult {
  ok: boolean;
  offsetMs: number;
  source: 'online' | 'device';
  syncedAt: number | null;
}

export function getSyncedNow(): Date {
  return new Date(Date.now() + clockOffsetMs);
}

export function getTimeSyncState(): Omit<TimeSyncResult, 'ok'> {
  return {
    offsetMs: clockOffsetMs,
    source: timeSource,
    syncedAt: lastSyncedAt,
  };
}

export async function syncOnlineTime(): Promise<TimeSyncResult> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return { ok: false, offsetMs: clockOffsetMs, source: timeSource, syncedAt: lastSyncedAt };
  }

  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const url = `${normalizedBase}time.txt?_t=${Date.now()}`;

  try {
    const t0 = Date.now();
    const res = await fetch(url, {
      method: 'HEAD',
      cache: 'no-store',
    });
    const t1 = Date.now();
    const dateHeader = res.headers.get('date');
    if (!dateHeader) {
      return { ok: false, offsetMs: clockOffsetMs, source: timeSource, syncedAt: lastSyncedAt };
    }
    const serverMs = Date.parse(dateHeader);
    if (!Number.isFinite(serverMs)) {
      return { ok: false, offsetMs: clockOffsetMs, source: timeSource, syncedAt: lastSyncedAt };
    }

    // HTTP Date has 1-second resolution; add 500ms and compare against midpoint RTT.
    const nextOffset = Math.round(serverMs + 500 - (t0 + t1) / 2);
    // Guard against obviously broken headers (> 1 year skew)
    if (Math.abs(nextOffset) > 365 * 86400 * 1000) {
      return { ok: false, offsetMs: clockOffsetMs, source: timeSource, syncedAt: lastSyncedAt };
    }

    clockOffsetMs = nextOffset;
    timeSource = 'online';
    lastSyncedAt = t1;
    return { ok: true, offsetMs: clockOffsetMs, source: timeSource, syncedAt: lastSyncedAt };
  } catch {
    return { ok: false, offsetMs: clockOffsetMs, source: timeSource, syncedAt: lastSyncedAt };
  }
}

export function toISODate(date: Date = getSyncedNow()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetDate(days: number, base: Date = getSyncedNow()): string {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function lastNDays(n: number, base: Date = getSyncedNow()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    out.push(offsetDate(-i, base));
  }
  return out;
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatWeekdayShort(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, { weekday: 'short' });
}

export function formatFriendlyDate(date: Date = getSyncedNow()): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatClockTime(date: Date = getSyncedNow()): string {
  return date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getGreeting(date: Date = getSyncedNow()): string {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36).slice(-4)}`;
}

export function computeStreak(completedDates: string[], base: Date = getSyncedNow()): { current: number; best: number } {
  if (!completedDates.length) return { current: 0, best: 0 };
  const set = new Set(completedDates);

  // Current streak: check today, or if not done today, yesterday
  let current = 0;
  let cursor = new Date(base.getTime());
  if (!set.has(toISODate(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (set.has(toISODate(cursor))) {
    current++;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Best streak
  const sorted = [...set].sort();
  let best = 0;
  let run = 0;
  let prevTime: number | null = null;
  for (const iso of sorted) {
    const [y, m, d] = iso.split('-').map(Number);
    const t = new Date(y, m - 1, d).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prevTime = t;
  }

  return { current, best };
}

export function advanceRecurrenceDate(
  isoDate: string,
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly'
): string | null {
  if (recurrence === 'none') return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = !y || !m || !d ? getSyncedNow() : new Date(y, m - 1, d);
  if (recurrence === 'daily') dt.setDate(dt.getDate() + 1);
  else if (recurrence === 'weekly') dt.setDate(dt.getDate() + 7);
  else if (recurrence === 'monthly') dt.setMonth(dt.getMonth() + 1);
  return toISODate(dt);
}
