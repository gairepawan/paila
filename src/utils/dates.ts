let clockOffsetMs = 0;
let timeSource: 'online' | 'device' = 'device';
let lastSyncedAt: number | null = null;
let activeTimezone = '';
let activeTimeFormat: '12h' | '24h' = '12h';

export function setActiveTimeFormat(fmt?: '12h' | '24h'): void {
  const next: '12h' | '24h' = fmt === '24h' ? '24h' : '12h';
  if (next !== activeTimeFormat) {
    activeTimeFormat = next;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('paila-timezone-change'));
    }
  }
}

export function getActiveTimeFormat(): '12h' | '24h' {
  return activeTimeFormat;
}

export const COMMON_TIMEZONES: { value: string; label: string }[] = [
  { value: '', label: 'Auto (Device Time Zone)' },
  { value: 'America/New_York', label: 'Eastern Time (New York)' },
  { value: 'America/Chicago', label: 'Central Time (Chicago)' },
  { value: 'America/Denver', label: 'Mountain Time (Denver)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (Los Angeles)' },
  { value: 'America/Anchorage', label: 'Alaska Time (Anchorage)' },
  { value: 'Pacific/Honolulu', label: 'Hawaii Time (Honolulu)' },
  { value: 'America/Toronto', label: 'Toronto' },
  { value: 'Europe/London', label: 'London (UK)' },
  { value: 'Europe/Paris', label: 'Central Europe (Paris)' },
  { value: 'Asia/Dubai', label: 'Dubai' },
  { value: 'Asia/Kathmandu', label: 'Nepal Time (Kathmandu)' },
  { value: 'Asia/Kolkata', label: 'India Time (Kolkata)' },
  { value: 'Asia/Singapore', label: 'Singapore' },
  { value: 'Asia/Tokyo', label: 'Tokyo' },
  { value: 'Australia/Sydney', label: 'Sydney' },
  { value: 'UTC', label: 'UTC' },
];

export function isValidTimezone(tz: string): boolean {
  if (!tz) return true;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function setActiveTimezone(tz?: string): void {
  const cleaned = (tz ?? '').trim();
  const next = cleaned && isValidTimezone(cleaned) ? cleaned : '';
  if (next !== activeTimezone) {
    activeTimezone = next;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('paila-timezone-change'));
    }
  }
}

export function getActiveTimezone(): string {
  return activeTimezone;
}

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

    const nextOffset = Math.round(serverMs + 500 - (t0 + t1) / 2);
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

export function getDatePartsInTimezone(
  date: Date = getSyncedNow(),
  tz: string = activeTimezone
): { year: number; month: number; day: number; hour: number } {
  if (!tz) {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour: date.getHours(),
    };
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    return {
      year: get('year'),
      month: get('month'),
      day: get('day'),
      hour: get('hour') % 24,
    };
  } catch {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour: date.getHours(),
    };
  }
}

export function getHourInTimezone(date: Date = getSyncedNow(), tz: string = activeTimezone): number {
  return getDatePartsInTimezone(date, tz).hour;
}

export function toISODate(date: Date = getSyncedNow(), tz: string = activeTimezone): string {
  const { year, month, day } = getDatePartsInTimezone(date, tz);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function offsetDate(days: number, base: Date = getSyncedNow()): string {
  const { year, month, day } = getDatePartsInTimezone(base, activeTimezone);
  const dt = new Date(year, month - 1, day);
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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

export function formatFriendlyDate(date: Date = getSyncedNow(), tz: string = activeTimezone): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    ...(tz ? { timeZone: tz } : {}),
  });
}

export function formatClockTime(
  date: Date = getSyncedNow(),
  tz: string = activeTimezone,
  format: '12h' | '24h' = activeTimeFormat
): string {
  return date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: format === '12h',
    ...(tz ? { timeZone: tz } : {}),
  });
}

export function getGreeting(date: Date = getSyncedNow()): string {
  const h = getHourInTimezone(date);
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36).slice(-4)}`;
}

export function computeStreak(
  completedDates: string[],
  base: Date = getSyncedNow(),
  frozenDates: string[] = []
): { current: number; best: number } {
  if (!completedDates.length) return { current: 0, best: 0 };
  const doneSet = new Set(completedDates);
  const freezeSet = new Set(frozenDates);

  // Current streak: walk backward from today (or yesterday if neither done nor frozen today)
  let current = 0;
  const todayParts = getDatePartsInTimezone(base, activeTimezone);
  const cursor = new Date(todayParts.year, todayParts.month - 1, todayParts.day);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  if (!doneSet.has(fmt(cursor)) && !freezeSet.has(fmt(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (doneSet.has(fmt(cursor)) || freezeSet.has(fmt(cursor))) {
    if (doneSet.has(fmt(cursor))) current++;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Best streak: frozen days bridge gaps without adding to count
  const combined = [...new Set([...completedDates, ...frozenDates])].sort();
  let best = 0;
  let run = 0;
  let prevTime: number | null = null;
  for (const iso of combined) {
    const [y, m, d] = iso.split('-').map(Number);
    const t = new Date(y, m - 1, d).getTime();
    const isConsecutive = prevTime !== null && Math.round((t - prevTime) / 86400000) === 1;
    if (!isConsecutive) run = 0;
    if (doneSet.has(iso)) run++;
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
  const baseParts = getDatePartsInTimezone(getSyncedNow(), activeTimezone);
  const dt = !y || !m || !d ? new Date(baseParts.year, baseParts.month - 1, baseParts.day) : new Date(y, m - 1, d);
  if (recurrence === 'daily') dt.setDate(dt.getDate() + 1);
  else if (recurrence === 'weekly') dt.setDate(dt.getDate() + 7);
  else if (recurrence === 'monthly') dt.setMonth(dt.getMonth() + 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
