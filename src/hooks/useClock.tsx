import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getSyncedNow, getTimeSyncState, syncOnlineTime, toISODate } from '../utils/dates';

interface ClockContextValue {
  now: Date;
  todayKey: string;
  timeSource: 'online' | 'device';
  lastSyncedAt: number | null;
  offsetMs: number;
  syncing: boolean;
  refreshTime: () => Promise<boolean>;
}

const ClockContext = createContext<ClockContextValue | null>(null);

const RESYNC_INTERVAL_MS = 15 * 60 * 1000;

export const ClockProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = getTimeSyncState();
  const [now, setNow] = useState<Date>(() => getSyncedNow());
  const [timeSource, setTimeSource] = useState<'online' | 'device'>(initial.source);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(initial.syncedAt);
  const [offsetMs, setOffsetMs] = useState<number>(initial.offsetMs);
  const [syncing, setSyncing] = useState(false);
  const tickTimerRef = useRef<number | null>(null);

  const scheduleNextMinuteTick = useCallback(() => {
    if (tickTimerRef.current !== null) {
      window.clearTimeout(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    const current = getSyncedNow();
    const delay = 60_000 - (current.getTime() % 60_000) + 50;
    tickTimerRef.current = window.setTimeout(() => {
      setNow(getSyncedNow());
      scheduleNextMinuteTick();
    }, delay);
  }, []);

  const refreshTime = useCallback(async (): Promise<boolean> => {
    setSyncing(true);
    const result = await syncOnlineTime();
    setTimeSource(result.source);
    setLastSyncedAt(result.syncedAt);
    setOffsetMs(result.offsetMs);
    setNow(getSyncedNow());
    setSyncing(false);
    scheduleNextMinuteTick();
    return result.ok;
  }, [scheduleNextMinuteTick]);

  useEffect(() => {
    scheduleNextMinuteTick();
    void refreshTime();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNow(getSyncedNow());
        void refreshTime();
      }
    };
    const onFocusOrOnline = () => {
      setNow(getSyncedNow());
      void refreshTime();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocusOrOnline);
    window.addEventListener('online', onFocusOrOnline);

    const resyncInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshTime();
      }
    }, RESYNC_INTERVAL_MS);

    return () => {
      if (tickTimerRef.current !== null) window.clearTimeout(tickTimerRef.current);
      window.clearInterval(resyncInterval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocusOrOnline);
      window.removeEventListener('online', onFocusOrOnline);
    };
  }, [refreshTime, scheduleNextMinuteTick]);

  const todayKey = useMemo(() => toISODate(now), [now]);

  const value = useMemo<ClockContextValue>(
    () => ({ now, todayKey, timeSource, lastSyncedAt, offsetMs, syncing, refreshTime }),
    [now, todayKey, timeSource, lastSyncedAt, offsetMs, syncing, refreshTime]
  );

  return <ClockContext.Provider value={value}>{children}</ClockContext.Provider>;
};

export function useClock(): ClockContextValue {
  const ctx = useContext(ClockContext);
  if (!ctx) {
    throw new Error('useClock must be used within a ClockProvider');
  }
  return ctx;
}
