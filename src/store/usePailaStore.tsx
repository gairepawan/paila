import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  User,
} from 'firebase/auth';
import { deleteDoc, doc, onSnapshot, setDoc, Unsubscribe } from 'firebase/firestore';
import { auth, db, handleFirestoreError, isAdminEmail, isAdminUser, OperationType } from '../firebase';
import { Announcement, AppLanguage, AppTheme, PailaState, Reminder, UserSettings } from '../types/paila';
import { AuthMode } from '../components/AuthModal';
import {
  advanceRecurrenceDate,
  getSyncedNow,
  isValidTimezone,
  setActiveTimeFormat,
  setActiveTimezone,
  uid,
} from '../utils/dates';
import { createEmptyState, createSeedState } from './seedData';

const UI_THEME_KEY = 'paila_ui_theme_v1';
const UI_LANG_KEY = 'paila_ui_lang_v1';

export interface ToastMessage {
  id: number;
  text: string;
  onUndo?: () => void;
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

type SyncStatus = 'signed_out' | 'loading' | 'synced' | 'saving' | 'error';

interface PailaContextValue {
  state: PailaState;
  user: User | null;
  authLoading: boolean;
  authModalOpen: boolean;
  authModalMode: AuthMode;
  syncStatus: SyncStatus;
  theme: AppTheme;
  language: AppLanguage;
  announcement: Announcement | null;
  setTheme: (next: AppTheme) => void;
  setLanguage: (next: AppLanguage) => void;
  setState: React.Dispatch<React.SetStateAction<PailaState>>;
  update: <K extends keyof PailaState>(
    key: K,
    value: PailaState[K] | ((prev: PailaState[K]) => PailaState[K])
  ) => void;
  toggleReminder: (id: string) => void;
  addLinkedReminder: (rem: Omit<Reminder, 'id' | 'done'>) => void;
  saveAnnouncement: (draft: { message: string; tone: Announcement['tone']; active: boolean }) => Promise<boolean>;
  sendNtfyNotification: (topic: string, title: string, body: string) => Promise<{ ok: boolean; error?: string }>;
  openAuthModal: (mode?: AuthMode) => void;
  closeAuthModal: () => void;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<AuthResult>;
  resetPassword: (email: string) => Promise<AuthResult>;
  sendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<AuthResult>;
  deleteAccount: (currentPassword: string) => Promise<AuthResult>;
  exportBackup: () => void;
  importBackup: (json: string) => { ok: boolean; error?: string };
  resetToDemo: () => void;
  clearAllData: () => void;
  notify: (text: string, onUndo?: () => void) => void;
  dismissToast: (id: number) => void;
  toasts: ToastMessage[];
}

const PailaContext = createContext<PailaContextValue | null>(null);

function sanitizeSettings(raw: Partial<UserSettings> | undefined, fallbackName?: string): UserSettings {
  const empty = createEmptyState().settings;
  const pickNum = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  };
  const phone = typeof raw?.phoneNumber === 'string'
    ? raw.phoneNumber.trim().replace(/[^0-9+\-() ]/g, '').slice(0, 24)
    : '';
  const ntfyTopic = typeof raw?.ntfyTopic === 'string'
    ? raw.ntfyTopic.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
    : '';
  const theme: AppTheme = raw?.theme === 'dark' ? 'dark' : 'light';
  const language: AppLanguage = raw?.language === 'ne' ? 'ne' : 'en';
  const rawTz = typeof raw?.timezone === 'string' ? raw.timezone.trim().slice(0, 64) : '';
  const timezone = rawTz && isValidTimezone(rawTz) ? rawTz : '';
  const categoryBudgets: Record<string, number> = {};
  if (raw?.categoryBudgets && typeof raw.categoryBudgets === 'object') {
    let count = 0;
    for (const [k, v] of Object.entries(raw.categoryBudgets)) {
      if (count >= 20) break;
      const key = k.trim().slice(0, 32);
      const n = Number(v);
      if (key && Number.isFinite(n) && n > 0 && n <= 1_000_000) {
        categoryBudgets[key] = Math.round(n * 100) / 100;
        count++;
      }
    }
  }
  return {
    name: typeof raw?.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, 80)
      : (fallbackName || empty.name).slice(0, 80),
    dailyWaterTarget: pickNum(raw?.dailyWaterTarget, empty.dailyWaterTarget, 1, 50),
    dailySleepTarget: pickNum(raw?.dailySleepTarget, empty.dailySleepTarget, 1, 24),
    weeklyWorkoutTarget: pickNum(raw?.weeklyWorkoutTarget, empty.weeklyWorkoutTarget, 1, 30),
    weeklyMusicMinutesTarget: pickNum(raw?.weeklyMusicMinutesTarget, empty.weeklyMusicMinutesTarget, 1, 3000),
    currencySymbol: typeof raw?.currencySymbol === 'string' && raw.currencySymbol.trim()
      ? raw.currencySymbol.trim().slice(0, 5)
      : empty.currencySymbol,
    phoneNumber: phone,
    defaultSmsAlerts: Boolean(raw?.defaultSmsAlerts),
    ntfyTopic,
    theme,
    language,
    ...(timezone ? { timezone } : {}),
    ...(raw?.timeFormat === '24h' ? { timeFormat: '24h' as const } : {}),
    ...(Object.keys(categoryBudgets).length ? { categoryBudgets } : {}),
  };
}

function mergeState(partial: Partial<PailaState>, fallbackName?: string): PailaState {
  const cap = <T,>(val: unknown, max: number): T[] => (Array.isArray(val) ? (val.slice(0, max) as T[]) : []);
  return {
    version: 1,
    settings: sanitizeSettings(partial.settings, fallbackName),
    goals: cap(partial.goals, 200),
    habits: cap(partial.habits, 100),
    workouts: cap(partial.workouts, 1000),
    jobs: cap(partial.jobs, 500),
    leads: cap(partial.leads, 500),
    musicPieces: cap(partial.musicPieces, 200),
    practiceSessions: cap(partial.practiceSessions, 1000),
    learningTracks: cap(partial.learningTracks, 100),
    healthLogs: cap(partial.healthLogs, 1000),
    savingsGoals: cap(partial.savingsGoals, 100),
    transactions: cap(partial.transactions, 2000),
    books: cap(partial.books, 500),
    journalEntries: cap(partial.journalEntries, 1000),
    reminders: cap(partial.reminders, 500),
  };
}

function readLocalTheme(): AppTheme {
  try {
    const saved = localStorage.getItem(UI_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage issues
  }
  return 'light';
}

function readLocalLang(): AppLanguage {
  try {
    const saved = localStorage.getItem(UI_LANG_KEY);
    if (saved === 'ne' || saved === 'en') return saved;
  } catch {
    // Ignore storage issues
  }
  return 'en';
}

function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 6 characters).';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in needs to be enabled in the Firebase Console (Authentication → Sign-in method → Email/Password).';
    default:
      return 'Something went wrong. Please try again.';
  }
}

export const PailaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setStateInternal] = useState<PailaState>(() => createSeedState());
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthMode>('signin');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('signed_out');
  const [theme, setThemeState] = useState<AppTheme>(readLocalTheme);
  const [language, setLanguageState] = useState<AppLanguage>(readLocalLang);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const stateRef = useRef<PailaState>(state);
  stateRef.current = state;
  const isSigningUpRef = useRef(false);
  const isDeletingRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  // Sync theme class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(UI_THEME_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(UI_LANG_KEY, language);
    } catch {
      // Ignore
    }
  }, [language]);

  useEffect(() => {
    setActiveTimezone(state.settings.timezone);
  }, [state.settings.timezone]);

  useEffect(() => {
    setActiveTimeFormat(state.settings.timeFormat);
  }, [state.settings.timeFormat]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((text: string, onUndo?: () => void) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text, onUndo }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, onUndo ? 5500 : 3000);
  }, []);

  const persistWorkspace = useCallback(async (uidStr: string, next: PailaState) => {
    const path = `pailaWorkspaces/${uidStr}`;
    setSyncStatus('saving');
    try {
      await setDoc(doc(db, 'pailaWorkspaces', uidStr), {
        ...next,
        settings: sanitizeSettings(next.settings),
        ownerId: uidStr,
        version: 1,
        updatedAt: getSyncedNow().toISOString(),
      });
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }, []);

  // Debounce rapid consecutive edits (e.g., tapping +1 Water multiple times) into 1 Firestore write
  const schedulePersist = useCallback(
    (uidStr: string, next: PailaState) => {
      setSyncStatus('saving');
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void persistWorkspace(uidStr, next).catch(() => {
          notify('Could not save change — please try again');
        });
      }, 350);
    },
    [persistWorkspace, notify]
  );

  // Scoped listener inside onAuthStateChanged — never reads while unauthenticated
  useEffect(() => {
    let unsubDoc: Unsubscribe | null = null;
    let unsubAnn: Unsubscribe | null = null;
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      unsubDoc?.();
      unsubAnn?.();
      unsubDoc = null;
      unsubAnn = null;
      setUser(u);
      setAuthLoading(false);

      if (!u) {
        setSyncStatus('signed_out');
        setAnnouncement(null);
        setStateInternal(createSeedState());
        return;
      }

      setSyncStatus('loading');
      const docRef = doc(db, 'pailaWorkspaces', u.uid);
      unsubDoc = onSnapshot(
        docRef,
        (snap) => {
          const firstName = u.displayName?.split(' ')[0];
          if (snap.exists()) {
            const raw = snap.data() as Partial<PailaState>;
            const merged = mergeState(raw, firstName);
            setStateInternal(merged);
            if (raw.settings?.theme === 'dark' || raw.settings?.theme === 'light') {
              setThemeState(raw.settings.theme);
            }
            if (raw.settings?.language === 'ne' || raw.settings?.language === 'en') {
              setLanguageState(raw.settings.language);
            }
            setSyncStatus('synced');
          } else if (!isSigningUpRef.current && !isDeletingRef.current) {
            const blank = createEmptyState();
            if (firstName) blank.settings.name = firstName.slice(0, 80);
            setStateInternal(blank);
            void persistWorkspace(u.uid, blank);
          }
        },
        (err) => {
          setSyncStatus('error');
          handleFirestoreError(err, OperationType.GET, `pailaWorkspaces/${u.uid}`);
        }
      );

      // Subscribe to admin announcement banner (authenticated read-only)
      unsubAnn = onSnapshot(
        doc(db, 'pailaConfig', 'announcement'),
        (snap) => {
          if (snap.exists()) {
            setAnnouncement(snap.data() as Announcement);
          } else {
            setAnnouncement(null);
          }
        },
        () => {
          setAnnouncement(null);
        }
      );
    });

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      unsubDoc?.();
      unsubAnn?.();
      unsubAuth();
    };
  }, [persistWorkspace]);

  const openAuthModal = useCallback((mode: AuthMode = 'signin') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        setAuthModalOpen(false);
        notify(`Welcome back, ${cred.user.displayName?.split(' ')[0] || cred.user.email}`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: friendlyAuthError(err) };
      }
    },
    [notify]
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<AuthResult> => {
      isSigningUpRef.current = true;
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (name) {
          await updateProfile(cred.user, { displayName: name });
        }
        if (isAdminEmail(cred.user) && !cred.user.emailVerified) {
          void sendEmailVerification(cred.user).catch(() => {});
        }
        const blank = createEmptyState();
        if (name) blank.settings.name = name.split(' ')[0].slice(0, 80);
        blank.settings.theme = theme;
        blank.settings.language = language;
        setStateInternal(blank);
        await persistWorkspace(cred.user.uid, blank);
        setAuthModalOpen(false);
        notify(`Welcome to Paila, ${name.split(' ')[0] || 'Friend'}!`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: friendlyAuthError(err) };
      } finally {
        isSigningUpRef.current = false;
      }
    },
    [notify, persistWorkspace, theme, language]
  );

  const resetPassword = useCallback(async (email: string): Promise<AuthResult> => {
    try {
      await sendPasswordResetEmail(auth, email);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: friendlyAuthError(err) };
    }
  }, []);

  const sendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      notify('Verification email sent — check your inbox');
    } catch {
      notify('Could not send verification email right now. Try again shortly.');
    }
  }, [notify]);

  const refreshAuthUser = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setUser(
      auth.currentUser
        ? Object.assign(Object.create(Object.getPrototypeOf(auth.currentUser)), auth.currentUser)
        : null
    );
    return Boolean(auth.currentUser.emailVerified);
  }, []);

  const signOutUser = useCallback(async () => {
    if (saveTimerRef.current && auth.currentUser) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      await persistWorkspace(auth.currentUser.uid, stateRef.current).catch(() => {});
    }
    await signOut(auth);
    notify('Signed out');
  }, [notify, persistWorkspace]);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<AuthResult> => {
      const current = auth.currentUser;
      if (!current || !current.email) return { ok: false, error: 'You must be signed in.' };
      if (newPassword.length < 6) return { ok: false, error: 'New password must be at least 6 characters.' };
      try {
        const cred = EmailAuthProvider.credential(current.email, currentPassword);
        await reauthenticateWithCredential(current, cred);
        await updatePassword(current, newPassword);
        notify('Password updated successfully');
        return { ok: true };
      } catch (err) {
        return { ok: false, error: friendlyAuthError(err) };
      }
    },
    [notify]
  );

  const deleteAccount = useCallback(
    async (currentPassword: string): Promise<AuthResult> => {
      const current = auth.currentUser;
      if (!current || !current.email) return { ok: false, error: 'You must be signed in.' };
      isDeletingRef.current = true;
      try {
        const cred = EmailAuthProvider.credential(current.email, currentPassword);
        await reauthenticateWithCredential(current, cred);
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        await deleteDoc(doc(db, 'pailaWorkspaces', current.uid));
        await deleteUser(current);
        notify('Your account and workspace have been permanently deleted');
        return { ok: true };
      } catch (err) {
        return { ok: false, error: friendlyAuthError(err) };
      } finally {
        isDeletingRef.current = false;
      }
    },
    [notify]
  );

  const applyAndSave = useCallback(
    (updater: (prev: PailaState) => PailaState, immediate = false) => {
      const activeUser = auth.currentUser;
      if (!activeUser) {
        openAuthModal('signin');
        notify('Sign in to save your changes');
        return;
      }
      const next = updater(stateRef.current);
      stateRef.current = next;
      setStateInternal(next);
      if (immediate) {
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        void persistWorkspace(activeUser.uid, next).catch(() => {
          notify('Could not save change — please try again');
        });
      } else {
        schedulePersist(activeUser.uid, next);
      }
    },
    [openAuthModal, persistWorkspace, schedulePersist, notify]
  );

  const setState: React.Dispatch<React.SetStateAction<PailaState>> = useCallback(
    (action) => {
      applyAndSave((prev) =>
        typeof action === 'function' ? (action as (p: PailaState) => PailaState)(prev) : action
      );
    },
    [applyAndSave]
  );

  const update = useCallback(
    <K extends keyof PailaState>(
      key: K,
      value: PailaState[K] | ((prev: PailaState[K]) => PailaState[K])
    ) => {
      applyAndSave((prev) => ({
        ...prev,
        [key]: typeof value === 'function' ? (value as (p: PailaState[K]) => PailaState[K])(prev[key]) : value,
      }));
    },
    [applyAndSave]
  );

  const setTheme = useCallback(
    (next: AppTheme) => {
      setThemeState(next);
      if (auth.currentUser) {
        applyAndSave((prev) => ({ ...prev, settings: { ...prev.settings, theme: next } }));
      }
    },
    [applyAndSave]
  );

  const setLanguage = useCallback(
    (next: AppLanguage) => {
      setLanguageState(next);
      if (auth.currentUser) {
        applyAndSave((prev) => ({ ...prev, settings: { ...prev.settings, language: next } }));
      }
    },
    [applyAndSave]
  );

  // Toggle reminder completion and automatically schedule next occurrence for recurring items
  const toggleReminder = useCallback(
    (id: string) => {
      const target = stateRef.current.reminders.find((r) => r.id === id);
      if (!target) return;
      const markingDone = !target.done;
      const nextDate = markingDone ? advanceRecurrenceDate(target.dueDate, target.recurrence) : null;

      applyAndSave((prev) => {
        const updated = prev.reminders.map((r) => (r.id === id ? { ...r, done: markingDone } : r));
        if (nextDate) {
          const cloned: Reminder = {
            ...target,
            id: uid('rem'),
            dueDate: nextDate,
            done: false,
          };
          return { ...prev, reminders: [cloned, ...updated] };
        }
        return { ...prev, reminders: updated };
      });

      if (auth.currentUser) {
        if (nextDate) notify(`Done! Next ${target.recurrence} reminder set for ${nextDate}`);
        else notify(markingDone ? 'Reminder completed' : 'Reminder reopened');
      }
    },
    [applyAndSave, notify]
  );

  const addLinkedReminder = useCallback(
    (rem: Omit<Reminder, 'id' | 'done'>) => {
      applyAndSave((prev) => ({
        ...prev,
        reminders: [{ ...rem, id: uid('rem'), done: false }, ...prev.reminders],
      }));
      if (auth.currentUser) notify('Synced reminder added');
    },
    [applyAndSave, notify]
  );

  const saveAnnouncement = useCallback(
    async (draft: { message: string; tone: Announcement['tone']; active: boolean }): Promise<boolean> => {
      if (!isAdminUser(auth.currentUser)) return false;
      const payload: Announcement = {
        message: draft.message.trim().slice(0, 280),
        tone: draft.tone,
        active: draft.active && draft.message.trim().length > 0,
        updatedAt: getSyncedNow().toISOString(),
        updatedBy: 'admin',
      };
      try {
        await setDoc(doc(db, 'pailaConfig', 'announcement'), payload);
        notify(payload.active ? 'Announcement published to all users' : 'Announcement hidden');
        return true;
      } catch (err) {
        notify('Could not update announcement');
        try {
          handleFirestoreError(err, OperationType.WRITE, 'pailaConfig/announcement');
        } catch {
          // Logged
        }
        return false;
      }
    },
    [notify]
  );

  const sendNtfyNotification = useCallback(
    async (topic: string, title: string, body: string): Promise<{ ok: boolean; error?: string }> => {
      const cleaned = topic.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      if (!cleaned) return { ok: false, error: 'Enter an ntfy topic name first.' };
      try {
        const res = await fetch(`https://ntfy.sh/${encodeURIComponent(cleaned)}`, {
          method: 'POST',
          headers: { Title: title, Tags: 'seedling' },
          body,
        });
        if (!res.ok) return { ok: false, error: `ntfy returned HTTP ${res.status}` };
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while reaching ntfy.sh' };
      }
    },
    []
  );

  const exportBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(stateRef.current, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paila-backup-${getSyncedNow().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup exported as JSON');
  }, [notify]);

  const importBackup = useCallback(
    (json: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(json) as Partial<PailaState>;
        if (!parsed || typeof parsed !== 'object') {
          return { ok: false, error: 'Invalid JSON file format.' };
        }
        const merged = mergeState(parsed);
        applyAndSave(() => merged, true);
        notify('Backup restored to your account');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not parse JSON backup file.' };
      }
    },
    [applyAndSave, notify]
  );

  const resetToDemo = useCallback(() => {
    const starter = createSeedState();
    const firstName = auth.currentUser?.displayName?.split(' ')[0];
    if (firstName) starter.settings.name = firstName;
    starter.settings.theme = theme;
    starter.settings.language = language;
    applyAndSave(() => starter, true);
    notify('Sample data restored');
  }, [applyAndSave, notify, theme, language]);

  const clearAllData = useCallback(() => {
    const empty = createEmptyState();
    const firstName = auth.currentUser?.displayName?.split(' ')[0];
    if (firstName) empty.settings.name = firstName;
    empty.settings.theme = theme;
    empty.settings.language = language;
    applyAndSave(() => empty, true);
    notify('All data cleared — fresh start');
  }, [applyAndSave, notify, theme, language]);

  return (
    <PailaContext.Provider
      value={{
        state,
        user,
        authLoading,
        authModalOpen,
        authModalMode,
        syncStatus,
        theme,
        language,
        announcement,
        setTheme,
        setLanguage,
        setState,
        update,
        toggleReminder,
        addLinkedReminder,
        saveAnnouncement,
        sendNtfyNotification,
        openAuthModal,
        closeAuthModal,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        sendVerificationEmail,
        refreshAuthUser,
        signOutUser,
        changePassword,
        deleteAccount,
        exportBackup,
        importBackup,
        resetToDemo,
        clearAllData,
        notify,
        dismissToast,
        toasts,
      }}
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
