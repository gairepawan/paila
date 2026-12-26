import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  BookText,
  Briefcase,
  Dumbbell,
  Flame,
  GraduationCap,
  HeartPulse,
  Home,
  Megaphone,
  Menu,
  Moon,
  Music,
  PiggyBank,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { NavRoute } from './types/paila';
import { isAdminEmail, isAdminUser } from './firebase';
import { PailaProvider, usePaila } from './store/usePailaStore';
import { PailaWordmark } from './components/PailaLogo';
import { AuthModal } from './components/AuthModal';
import { CommandPalette } from './components/CommandPalette';
import { COPY, GROUP_LABELS, NAV_LABELS } from './utils/i18n';
import { ClockProvider, useClock } from './hooks/useClock';

// Lazy-loaded route chunks for much faster initial mobile load
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const GoalsPage = lazy(() => import('./pages/GoalsPage').then((m) => ({ default: m.GoalsPage })));
const HabitsPage = lazy(() => import('./pages/HabitsPage').then((m) => ({ default: m.HabitsPage })));
const GymPage = lazy(() => import('./pages/GymPage').then((m) => ({ default: m.GymPage })));
const JobsPage = lazy(() => import('./pages/JobsPage').then((m) => ({ default: m.JobsPage })));
const MusicPage = lazy(() => import('./pages/MusicPage').then((m) => ({ default: m.MusicPage })));
const LearningPage = lazy(() => import('./pages/LearningPage').then((m) => ({ default: m.LearningPage })));
const HealthPage = lazy(() => import('./pages/HealthPage').then((m) => ({ default: m.HealthPage })));
const FinancePage = lazy(() => import('./pages/FinancePage').then((m) => ({ default: m.FinancePage })));
const ReadingPage = lazy(() => import('./pages/ReadingPage').then((m) => ({ default: m.ReadingPage })));
const JournalPage = lazy(() => import('./pages/JournalPage').then((m) => ({ default: m.JournalPage })));
const RemindersPage = lazy(() => import('./pages/RemindersPage').then((m) => ({ default: m.RemindersPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

interface NavItem {
  id: NavRoute;
  icon: React.FC<{ className?: string }>;
}

const NAV_GROUPS: { key: 'daily' | 'core' | 'growth'; items: NavItem[] }[] = [
  {
    key: 'daily',
    items: [
      { id: 'dashboard', icon: Home },
      { id: 'reminders', icon: Bell },
    ],
  },
  {
    key: 'core',
    items: [
      { id: 'goals', icon: Target },
      { id: 'habits', icon: Flame },
      { id: 'gym', icon: Dumbbell },
      { id: 'jobs', icon: Briefcase },
      { id: 'music', icon: Music },
    ],
  },
  {
    key: 'growth',
    items: [
      { id: 'learning', icon: GraduationCap },
      { id: 'health', icon: HeartPulse },
      { id: 'finance', icon: PiggyBank },
      { id: 'reading', icon: BookOpen },
      { id: 'journal', icon: BookText },
    ],
  },
];

const PageFallback: React.FC = () => (
  <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#5A7263]">
    <div className="w-7 h-7 rounded-full border-2 border-[#DCE6C1] border-t-[#2F5541] animate-spin" />
    <span className="text-xs font-medium">Loading...</span>
  </div>
);

const AppShell: React.FC = () => {
  const {
    state,
    user,
    syncStatus,
    theme,
    setTheme,
    language,
    setLanguage,
    announcement,
    authModalOpen,
    authModalMode,
    openAuthModal,
    closeAuthModal,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    signOutUser,
    toasts,
    dismissToast,
  } = usePaila();
  const [route, setRoute] = useState<NavRoute>(() => {
    const param = new URLSearchParams(window.location.search).get('route') as NavRoute | null;
    const valid: NavRoute[] = [
      'dashboard', 'goals', 'habits', 'gym', 'jobs', 'music',
      'learning', 'health', 'finance', 'reading', 'journal', 'reminders', 'settings', 'admin',
    ];
    return param && valid.includes(param) ? param : 'dashboard';
  });
  const [openCheckInFromShortcut, setOpenCheckInFromShortcut] = useState(() =>
    new URLSearchParams(window.location.search).get('checkin') === '1'
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [dismissedAnnAt, setDismissedAnnAt] = useState<string | null>(null);

  const labels = NAV_LABELS[language];
  const groupLabels = GROUP_LABELS[language];
  const copy = COPY[language];

  const { todayKey: today } = useClock();
  const pendingReminders = state.reminders.filter((r) => !r.done && r.dueDate <= today).length;

  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navigate = (next: NavRoute) => {
    setRoute(next);
    if (next !== 'dashboard') setOpenCheckInFromShortcut(false);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderPage = () => {
    switch (route) {
      case 'dashboard':
        return (
          <DashboardPage
            onNavigate={navigate}
            initialCheckInOpen={openCheckInFromShortcut}
            onConsumeCheckInShortcut={() => setOpenCheckInFromShortcut(false)}
          />
        );
      case 'goals': return <GoalsPage />;
      case 'habits': return <HabitsPage />;
      case 'gym': return <GymPage />;
      case 'jobs': return <JobsPage />;
      case 'music': return <MusicPage />;
      case 'learning': return <LearningPage />;
      case 'health': return <HealthPage />;
      case 'finance': return <FinancePage />;
      case 'reading': return <ReadingPage />;
      case 'journal': return <JournalPage />;
      case 'reminders': return <RemindersPage />;
      case 'settings': return <SettingsPage />;
      case 'admin': return <AdminPage />;
    }
  };

  const showAnnouncement = Boolean(
    announcement?.active && announcement.message && dismissedAnnAt !== announcement.updatedAt
  );

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 pt-5 pb-3 flex items-center justify-between gap-2">
        <button type="button" onClick={() => navigate('dashboard')} className="cursor-pointer text-left">
          <PailaWordmark />
        </button>
      </div>

      {/* Quick search + Theme/Language compact bar */}
      <div className="px-3 mb-3 space-y-2">
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            setPaletteOpen(true);
          }}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/70 border border-[#E3E1D7] text-xs text-[#5A7263] hover:border-[#9FB19F] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{copy.searchPlaceholder}</span>
          </span>
          <kbd className="hidden sm:inline text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#E7E4D8] text-[#4E6055]">
            ⌘K
          </kbd>
        </button>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-[#E7E4D8]/60 hover:bg-[#E7E4D8] text-[11px] font-semibold text-[#1E352B] cursor-pointer"
            aria-label="Toggle dark mode"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'ne' : 'en')}
            className="flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-[#E7E4D8]/60 hover:bg-[#E7E4D8] text-[11px] font-semibold text-[#1E352B] cursor-pointer"
            aria-label="Switch language"
          >
            <span className={language === 'ne' ? 'font-nepali' : ''}>
              {language === 'en' ? 'नेपाली' : 'English'}
            </span>
          </button>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-5" aria-label="Primary Navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.key}>
            <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#7A8A80]">
              {groupLabels[group.key]}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2F5541] text-[#F8F7F2] shadow-xs'
                        : 'text-[#394D41] hover:bg-[#E7E4D8]/80 hover:text-[#1E352B]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#DCE6C1]' : 'text-[#5A7263]'}`} />
                      <span className="truncate">{labels[item.id]}</span>
                    </span>
                    {item.id === 'reminders' && pendingReminders > 0 && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                          active ? 'bg-[#DCE6C1] text-[#1E352B]' : 'bg-[#FBECE9] text-[#A24637]'
                        }`}
                      >
                        {pendingReminders}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#E3E1D7] space-y-2">
        {user ? (
          <div className="px-2.5 py-2 rounded-xl bg-white/70 border border-[#E3E1D7] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#1E352B] truncate">
                {user.displayName || user.email}
              </div>
              <div className="text-[10px] text-[#5A7263]">
                {syncStatus === 'saving'
                  ? 'Saving...'
                  : syncStatus === 'error'
                  ? 'Sync issue'
                  : 'Synced across devices'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="text-[11px] font-semibold text-[#5A7263] hover:text-[#1E352B] shrink-0 cursor-pointer"
            >
              {copy.signOut}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => openAuthModal('signin')}
              className="paila-btn-primary !py-2 !px-2 !text-xs"
            >
              {copy.signIn}
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="paila-btn-secondary !py-2 !px-2 !text-xs"
            >
              {copy.signUp}
            </button>
          </div>
        )}

        {isAdminEmail(user) && (
          <button
            type="button"
            onClick={() => navigate('admin')}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer ${
              route === 'admin'
                ? 'bg-[#2F5541] text-[#F8F7F2]'
                : 'text-[#394D41] hover:bg-[#E7E4D8]/80'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <ShieldCheck className={`w-4 h-4 ${route === 'admin' ? 'text-[#DCE6C1]' : 'text-[#5A7263]'}`} />
              {labels.admin}
            </span>
            {!isAdminUser(user) && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#FBF2E4] text-[#9A6522]">
                Verify
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => navigate('settings')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer ${
            route === 'settings'
              ? 'bg-[#2F5541] text-[#F8F7F2]'
              : 'text-[#394D41] hover:bg-[#E7E4D8]/80'
          }`}
        >
          <Settings className={`w-4 h-4 ${route === 'settings' ? 'text-[#DCE6C1]' : 'text-[#5A7263]'}`} />
          {labels.settings}
        </button>
        <div className="px-3 pt-1 pb-1">
          <div className="font-nepali text-[11px] font-medium text-[#5A7263]">
            हरेक पाइला, नयाँ सम्भावना।
          </div>
          <div className="text-[10px] italic text-[#7A8A80]">Every step, a new possibility.</div>
        </div>
      </div>
    </div>
  );

  const mobileTabs: { id: NavRoute | 'more'; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'dashboard', label: labels.dashboard, icon: Home },
    { id: 'habits', label: language === 'ne' ? 'बानी' : 'Habits', icon: Flame },
    { id: 'reminders', label: language === 'ne' ? 'सम्झना' : 'Alerts', icon: Bell },
    { id: 'gym', label: language === 'ne' ? 'जिम' : 'Gym', icon: Dumbbell },
    { id: 'more', label: copy.more, icon: Menu },
  ];

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#1E352B] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 bg-[#F1EFE6] border-r border-[#E3E1D7] z-20">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1E352B]/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-[#F1EFE6] h-full shadow-2xl border-r border-[#E3E1D7]">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-4 p-1.5 rounded-lg text-[#5A7263] hover:bg-[#E7E4D8] cursor-pointer"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col lg:pl-64">
        {/* Mobile Top Header */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] bg-[#F8F7F2]/90 backdrop-blur-md border-b border-[#E3E1D7]">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="p-2 -ml-2 rounded-xl text-[#1E352B] hover:bg-[#F1EFE6] cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <PailaWordmark compact />
          <div className="flex items-center gap-0.5 -mr-1.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="p-2 rounded-xl text-[#1E352B] hover:bg-[#F1EFE6] cursor-pointer"
              aria-label="Search and quick actions"
            >
              <Search className="w-4.5 h-4.5" />
            </button>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2 rounded-xl text-[#1E352B] hover:bg-[#F1EFE6] cursor-pointer"
              aria-label="Toggle dark mode"
            >
              {theme === 'dark' ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-24 lg:pb-10">
          {showAnnouncement && announcement && (
            <div
              className={`mb-4 px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                announcement.tone === 'amber'
                  ? 'bg-[#FBF2E4] border-[#EFE0C7] text-[#9A6522]'
                  : announcement.tone === 'sage'
                  ? 'bg-[#EDF2E6] border-[#DCE4D2] text-[#2F5541]'
                  : 'bg-[#EBF2F6] border-[#CBDCE6] text-[#355B72]'
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                <Megaphone className="w-3.5 h-3.5 shrink-0" />
                {announcement.message}
              </span>
              <button
                type="button"
                onClick={() => setDismissedAnnAt(announcement.updatedAt)}
                className="p-1 rounded hover:bg-black/5 shrink-0 cursor-pointer"
                aria-label="Dismiss announcement"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {!user && (
            <div className="mb-5 px-4 py-2.5 rounded-xl bg-[#EDF2E6] border border-[#DCE4D2] text-[#2F5541] text-xs flex flex-wrap items-center justify-between gap-2">
              <span>{copy.previewBanner}</span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="font-bold underline cursor-pointer"
                >
                  {copy.signIn}
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="px-2.5 py-1 rounded-lg bg-[#2F5541] text-[#F8F7F2] font-semibold cursor-pointer"
                >
                  {copy.createAccount}
                </button>
              </div>
            </div>
          )}

          <Suspense fallback={<PageFallback />}>{renderPage()}</Suspense>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#F8F7F2]/95 backdrop-blur-md border-t border-[#E3E1D7] px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5 gap-1">
          {mobileTabs.map((t) => {
            const Icon = t.icon;
            const active = t.id !== 'more' && route === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => (t.id === 'more' ? setDrawerOpen(true) : navigate(t.id))}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-colors cursor-pointer ${
                  active ? 'text-[#2F5541] bg-[#EDF2E6]' : 'text-[#5A7263]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold truncate max-w-full px-1">{t.label}</span>
                {t.id === 'reminders' && pendingReminders > 0 && (
                  <span className="absolute top-1 right-3 w-2 h-2 rounded-full bg-[#B45646]" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={navigate} />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={closeAuthModal}
        onSignIn={signInWithEmail}
        onSignUp={signUpWithEmail}
        onResetPassword={resetPassword}
      />

      {/* Subtle Toast Stack */}
      <div className="fixed bottom-20 lg:bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#1E352B] text-[#F8F7F2] text-xs font-semibold shadow-lg animate-fade-up"
          >
            <span>{t.text}</span>
            {t.onUndo && (
              <button
                type="button"
                onClick={() => {
                  t.onUndo?.();
                  dismissToast(t.id);
                }}
                className="px-2 py-0.5 rounded-md bg-[#DCE6C1] text-[#1E352B] font-bold hover:bg-white transition-colors cursor-pointer"
              >
                Undo
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export function App() {
  return (
    <ClockProvider>
      <PailaProvider>
        <AppShell />
      </PailaProvider>
    </ClockProvider>
  );
}

export default App;
