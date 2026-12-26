import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, onSnapshot, setDoc, Unsubscribe } from 'firebase/firestore';
import { auth, db, handleFirestoreError, isAdminEmail, OperationType } from '../firebase';
import { PailaState, UserSettings } from '../types/paila';
import { AuthMode } from '../components/AuthModal';
import { createEmptyState, createSeedState } from './seedData';

interface ToastMessage {
  id: number;
  text: string;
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
  setState: React.Dispatch<React.SetStateAction<PailaState>>;
  update: <K extends keyof PailaState>(
    key: K,
    value: PailaState[K] | ((prev: PailaState[K]) => PailaState[K])
  ) => void;
  openAuthModal: (mode?: AuthMode) => void;
  closeAuthModal: () => void;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<AuthResult>;
  resetPassword: (email: string) => Promise<AuthResult>;
  sendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  exportBackup: () => void;
  importBackup: (json: string) => { ok: boolean; error?: string };
  resetToDemo: () => void;
  clearAllData: () => void;
  notify: (text: string) => void;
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
  };
}

function mergeState(partial: Partial<PailaState>, fallbackName?: string): PailaState {
  return {
    version: 1,
    settings: sanitizeSettings(partial.settings, fallbackName),
    goals: Array.isArray(partial.goals) ? partial.goals : [],
    habits: Array.isArray(partial.habits) ? partial.habits : [],
    workouts: Array.isArray(partial.workouts) ? partial.workouts : [],
    jobs: Array.isArray(partial.jobs) ? partial.jobs : [],
    leads: Array.isArray(partial.leads) ? partial.leads : [],
    musicPieces: Array.isArray(partial.musicPieces) ? partial.musicPieces : [],
    practiceSessions: Array.isArray(partial.practiceSessions) ? partial.practiceSessions : [],
    learningTracks: Array.isArray(partial.learningTracks) ? partial.learningTracks : [],
    healthLogs: Array.isArray(partial.healthLogs) ? partial.healthLogs : [],
    savingsGoals: Array.isArray(partial.savingsGoals) ? partial.savingsGoals : [],
    transactions: Array.isArray(partial.transactions) ? partial.transactions : [],
    books: Array.isArray(partial.books) ? partial.books : [],
    journalEntries: Array.isArray(partial.journalEntries) ? partial.journalEntries : [],
    reminders: Array.isArray(partial.reminders) ? partial.reminders : [],
  };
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
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const stateRef = useRef<PailaState>(state);
  stateRef.current = state;
  const isSigningUpRef = useRef(false);

  const notify = useCallback((text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const persistWorkspace = useCallback(async (uid: string, next: PailaState) => {
    const path = `pailaWorkspaces/${uid}`;
    setSyncStatus('saving');
    try {
      await setDoc(doc(db, 'pailaWorkspaces', uid), {
        ...next,
        settings: sanitizeSettings(next.settings),
        ownerId: uid,
        version: 1,
        updatedAt: new Date().toISOString(),
      });
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }, []);

  // Scoped listener inside onAuthStateChanged — never reads while unauthenticated
  useEffect(() => {
    let unsubDoc: Unsubscribe | null = null;
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      unsubDoc?.();
      unsubDoc = null;
      setUser(u);
      setAuthLoading(false);

      if (!u) {
        setSyncStatus('signed_out');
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
            setStateInternal(mergeState(raw, firstName));
            setSyncStatus('synced');
          } else if (!isSigningUpRef.current) {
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
    });

    return () => {
      unsubDoc?.();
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
    [notify, persistWorkspace]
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
    setUser(auth.currentUser ? Object.assign(Object.create(Object.getPrototypeOf(auth.currentUser)), auth.currentUser) : null);
    return Boolean(auth.currentUser.emailVerified);
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    notify('Signed out');
  }, [notify]);

  const applyAndSave = useCallback(
    async (updater: (prev: PailaState) => PailaState) => {
      const activeUser = auth.currentUser;
      if (!activeUser) {
        openAuthModal('signin');
        notify('Sign in to save your changes');
        return;
      }
      const next = updater(stateRef.current);
      setStateInternal(next);
      try {
        await persistWorkspace(activeUser.uid, next);
      } catch {
        notify('Could not save change — please try again');
      }
    },
    [openAuthModal, persistWorkspace, notify]
  );

  const setState: React.Dispatch<React.SetStateAction<PailaState>> = useCallback(
    (action) => {
      void applyAndSave((prev) =>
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
      void applyAndSave((prev) => ({
        ...prev,
        [key]: typeof value === 'function' ? (value as (p: PailaState[K]) => PailaState[K])(prev[key]) : value,
      }));
    },
    [applyAndSave]
  );

  const exportBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(stateRef.current, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paila-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
        void applyAndSave(() => merged);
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
    void applyAndSave(() => starter);
    notify('Sample data restored');
  }, [applyAndSave, notify]);

  const clearAllData = useCallback(() => {
    const empty = createEmptyState();
    const firstName = auth.currentUser?.displayName?.split(' ')[0];
    if (firstName) empty.settings.name = firstName;
    void applyAndSave(() => empty);
    notify('All data cleared — fresh start');
  }, [applyAndSave, notify]);

  return (
    <PailaContext.Provider
      value={{
        state,
        user,
        authLoading,
        authModalOpen,
        authModalMode,
        syncStatus,
        setState,
        update,
        openAuthModal,
        closeAuthModal,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        sendVerificationEmail,
        refreshAuthUser,
        signOutUser,
        exportBackup,
        importBackup,
        resetToDemo,
        clearAllData,
        notify,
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
