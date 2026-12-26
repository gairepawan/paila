import React, { useState } from 'react';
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
  Menu,
  Music,
  PiggyBank,
  Settings,
  ShieldCheck,
  Target,
  X,
} from 'lucide-react';
import { NavRoute } from './types/paila';
import { isAdminEmail, isAdminUser } from './firebase';
import { PailaProvider, usePaila } from './store/usePailaStore';
import { PailaWordmark } from './components/PailaLogo';
import { AuthModal } from './components/AuthModal';
import { toISODate } from './utils/dates';
import { DashboardPage } from './pages/DashboardPage';
import { GoalsPage } from './pages/GoalsPage';
import { HabitsPage } from './pages/HabitsPage';
import { GymPage } from './pages/GymPage';
import { JobsPage } from './pages/JobsPage';
import { MusicPage } from './pages/MusicPage';
import { LearningPage } from './pages/LearningPage';
import { HealthPage } from './pages/HealthPage';
import { FinancePage } from './pages/FinancePage';
import { ReadingPage } from './pages/ReadingPage';
import { JournalPage } from './pages/JournalPage';
import { RemindersPage } from './pages/RemindersPage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminPage } from './pages/AdminPage';

interface NavItem {
  id: NavRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Daily',
    items: [
      { id: 'dashboard', label: 'Today', icon: Home },
      { id: 'reminders', label: 'Reminders', icon: Bell },
    ],
  },
  {
    title: 'Core Life',
    items: [
      { id: 'goals', label: 'Personal Goals', icon: Target },
      { id: 'habits', label: 'Habits & Streaks', icon: Flame },
      { id: 'gym', label: 'Gym Tracker', icon: Dumbbell },
      { id: 'jobs', label: 'Jobs & Leads', icon: Briefcase },
      { id: 'music', label: 'Music Lessons', icon: Music },
    ],
  },
  {
    title: 'Growth & Balance',
    items: [
      { id: 'learning', label: 'Learning & Certs', icon: GraduationCap },
      { id: 'health', label: 'Health & Sleep', icon: HeartPulse },
      { id: 'finance', label: 'Finance & Savings', icon: PiggyBank },
      { id: 'reading', label: 'Reading & Books', icon: BookOpen },
      { id: 'journal', label: 'Journal & Review', icon: BookText },
    ],
  },
];

const AppShell: React.FC = () => {
  const {
    state,
    user,
    syncStatus,
    authModalOpen,
    authModalMode,
    openAuthModal,
    closeAuthModal,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    signOutUser,
    toasts,
  } = usePaila();
  const [route, setRoute] = useState<NavRoute>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const today = toISODate();
  const pendingReminders = state.reminders.filter((r) => !r.done && r.dueDate <= today).length;

  const navigate = (next: NavRoute) => {
    setRoute(next);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderPage = () => {
    switch (route) {
      case 'dashboard': return <DashboardPage onNavigate={navigate} />;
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

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 pt-5 pb-4">
        <button type="button" onClick={() => navigate('dashboard')} className="cursor-pointer text-left">
          <PailaWordmark />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-5" aria-label="Primary Navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#7A8A80]">
              {group.title}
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
                      <span className="truncate">{item.label}</span>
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
              Sign out
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => openAuthModal('signin')}
              className="paila-btn-primary !py-2 !px-2 !text-xs"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="paila-btn-secondary !py-2 !px-2 !text-xs"
            >
              Sign Up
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
              Admin Portal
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
          Settings & Backup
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
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-[#F8F7F2]/90 backdrop-blur-md border-b border-[#E3E1D7]">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="p-2 -ml-2 rounded-xl text-[#1E352B] hover:bg-[#F1EFE6] cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <PailaWordmark compact />
          <button
            type="button"
            onClick={() => navigate('reminders')}
            className="relative p-2 -mr-2 rounded-xl text-[#1E352B] hover:bg-[#F1EFE6] cursor-pointer"
            aria-label="Reminders"
          >
            <Bell className="w-5 h-5" />
            {pendingReminders > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#B45646]" />
            )}
          </button>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {!user && (
            <div className="mb-5 px-4 py-2.5 rounded-xl bg-[#EDF2E6] border border-[#DCE4D2] text-[#2F5541] text-xs flex flex-wrap items-center justify-between gap-2">
              <span>Previewing Paila with sample entries. Sign in or create a free account to start your own blank journey.</span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="font-bold underline cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="px-2.5 py-1 rounded-lg bg-[#2F5541] text-[#F8F7F2] font-semibold cursor-pointer"
                >
                  Create Account
                </button>
              </div>
            </div>
          )}
          {renderPage()}
        </main>
      </div>

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={closeAuthModal}
        onSignIn={signInWithEmail}
        onSignUp={signUpWithEmail}
        onResetPassword={resetPassword}
      />

      {/* Subtle Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="px-4 py-2.5 rounded-xl bg-[#1E352B] text-[#F8F7F2] text-xs font-semibold shadow-lg animate-fade-up"
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
};

export function App() {
  return (
    <PailaProvider>
      <AppShell />
    </PailaProvider>
  );
}

export default App;
