import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { PailaState } from '../types/paila';
import { createEmptyState, createSeedState } from './seedData';

const STORAGE_KEY = 'paila_companion_state_v1';

interface ToastMessage {
  id: number;
  text: string;
}

interface PailaContextValue {
  state: PailaState;
  setState: React.Dispatch<React.SetStateAction<PailaState>>;
  update: <K extends keyof PailaState>(key: K, value: PailaState[K] | ((prev: PailaState[K]) => PailaState[K])) => void;
  exportBackup: () => void;
  importBackup: (json: string) => { ok: boolean; error?: string };
  resetToDemo: () => void;
  clearAllData: () => void;
  notify: (text: string) => void;
  toasts: ToastMessage[];
}

const PailaContext = createContext<PailaContextValue | null>(null);

function loadInitialState(): PailaState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<PailaState>;
    const seed = createSeedState();
    return {
      ...seed,
      ...parsed,
      settings: { ...seed.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return createSeedState();
  }
}

export const PailaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PailaState>(loadInitialState);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [state]);

  const notify = useCallback((text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  const update = useCallback(
    <K extends keyof PailaState>(key: K, value: PailaState[K] | ((prev: PailaState[K]) => PailaState[K])) => {
      setState((prev) => ({
        ...prev,
        [key]: typeof value === 'function' ? (value as (p: PailaState[K]) => PailaState[K])(prev[key]) : value,
      }));
    },
    []
  );

  const exportBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paila-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup exported as JSON');
  }, [state, notify]);

  const importBackup = useCallback(
    (json: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(json) as Partial<PailaState>;
        if (!parsed || typeof parsed !== 'object') {
          return { ok: false, error: 'Invalid JSON file format.' };
        }
        const empty = createEmptyState();
        const merged: PailaState = {
          version: 1,
          settings: { ...empty.settings, ...(parsed.settings ?? {}) },
          goals: Array.isArray(parsed.goals) ? parsed.goals : [],
          habits: Array.isArray(parsed.habits) ? parsed.habits : [],
          workouts: Array.isArray(parsed.workouts) ? parsed.workouts : [],
          jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
          leads: Array.isArray(parsed.leads) ? parsed.leads : [],
          musicPieces: Array.isArray(parsed.musicPieces) ? parsed.musicPieces : [],
          practiceSessions: Array.isArray(parsed.practiceSessions) ? parsed.practiceSessions : [],
          learningTracks: Array.isArray(parsed.learningTracks) ? parsed.learningTracks : [],
          healthLogs: Array.isArray(parsed.healthLogs) ? parsed.healthLogs : [],
          savingsGoals: Array.isArray(parsed.savingsGoals) ? parsed.savingsGoals : [],
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
          books: Array.isArray(parsed.books) ? parsed.books : [],
          journalEntries: Array.isArray(parsed.journalEntries) ? parsed.journalEntries : [],
          reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
        };
        setState(merged);
        notify('Backup restored successfully');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not parse JSON backup file.' };
      }
    },
    [notify]
  );

  const resetToDemo = useCallback(() => {
    setState(createSeedState());
    notify('Sample data restored');
  }, [notify]);

  const clearAllData = useCallback(() => {
    setState(createEmptyState());
    notify('All data cleared — fresh start');
  }, [notify]);

  return (
    <PailaContext.Provider
      value={{ state, setState, update, exportBackup, importBackup, resetToDemo, clearAllData, notify, toasts }}
    >
      {children}
    </PailaContext.Provider>
  );
};

export function usePaila(): PailaContextValue {
  const ctx = useContext(PailaContext);
  if (!ctx) throw new Error('usePaila must be used inside PailaProvider');
  return ctx;
}
