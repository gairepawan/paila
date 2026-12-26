import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  BookText,
  Briefcase,
  Download,
  Droplets,
  Dumbbell,
  Flame,
  Globe,
  GraduationCap,
  HeartPulse,
  Home,
  Moon,
  Music,
  PiggyBank,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Target,
} from 'lucide-react';
import { NavRoute } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import { isAdminEmail } from '../firebase';
import { COPY, NAV_LABELS } from '../utils/i18n';
import { toISODate } from '../utils/dates';

interface CommandItem {
  id: string;
  label: string;
  group: string;
  icon: React.FC<{ className?: string }>;
  action: () => void;
}

export const CommandPalette: React.FC<{
  open: boolean;
  onClose: () => void;
  onNavigate: (route: NavRoute) => void;
}> = ({ open, onClose, onNavigate }) => {
  const { user, theme, setTheme, language, setLanguage, update, exportBackup, notify } = usePaila();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const items = useMemo<CommandItem[]>(() => {
    const labels = NAV_LABELS[language];
    const go = (route: NavRoute) => () => {
      onNavigate(route);
      onClose();
    };

    const nav: CommandItem[] = [
      { id: 'dashboard', label: labels.dashboard, group: 'Pages', icon: Home, action: go('dashboard') },
      { id: 'reminders', label: labels.reminders, group: 'Pages', icon: Bell, action: go('reminders') },
      { id: 'goals', label: labels.goals, group: 'Pages', icon: Target, action: go('goals') },
      { id: 'habits', label: labels.habits, group: 'Pages', icon: Flame, action: go('habits') },
      { id: 'gym', label: labels.gym, group: 'Pages', icon: Dumbbell, action: go('gym') },
      { id: 'jobs', label: labels.jobs, group: 'Pages', icon: Briefcase, action: go('jobs') },
      { id: 'music', label: labels.music, group: 'Pages', icon: Music, action: go('music') },
      { id: 'learning', label: labels.learning, group: 'Pages', icon: GraduationCap, action: go('learning') },
      { id: 'health', label: labels.health, group: 'Pages', icon: HeartPulse, action: go('health') },
      { id: 'finance', label: labels.finance, group: 'Pages', icon: PiggyBank, action: go('finance') },
      { id: 'reading', label: labels.reading, group: 'Pages', icon: BookOpen, action: go('reading') },
      { id: 'journal', label: labels.journal, group: 'Pages', icon: BookText, action: go('journal') },
      { id: 'settings', label: labels.settings, group: 'Pages', icon: Settings, action: go('settings') },
    ];
    if (isAdminEmail(user)) {
      nav.push({ id: 'admin', label: labels.admin, group: 'Pages', icon: ShieldCheck, action: go('admin') });
    }

    const actions: CommandItem[] = [
      {
        id: 'act-water',
        label: '+1 Glass of Water (Today)',
        group: 'Quick Actions',
        icon: Droplets,
        action: () => {
          const today = toISODate();
          update('healthLogs', (prev) => {
            const exists = prev.find((l) => l.date === today);
            if (exists) return prev.map((l) => (l.date === today ? { ...l, waterGlasses: l.waterGlasses + 1 } : l));
            return [...prev, { date: today, waterGlasses: 1, sleepHours: 7.5, sleepQuality: 4, energy: 4, mood: 4, steps: 0 }];
          });
          if (user) notify('+1 glass of water logged');
          onClose();
        },
      },
      {
        id: 'act-theme',
        label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        group: 'Quick Actions',
        icon: theme === 'dark' ? Sun : Moon,
        action: () => {
          setTheme(theme === 'dark' ? 'light' : 'dark');
          onClose();
        },
      },
      {
        id: 'act-lang',
        label: language === 'en' ? 'Switch language to नेपाली (Nepali)' : 'Switch language to English',
        group: 'Quick Actions',
        icon: Globe,
        action: () => {
          setLanguage(language === 'en' ? 'ne' : 'en');
          onClose();
        },
      },
      {
        id: 'act-export',
        label: 'Export JSON Backup',
        group: 'Quick Actions',
        icon: Download,
        action: () => {
          exportBackup();
          onClose();
        },
      },
    ];

    return [...actions, ...nav];
  }, [language, theme, user, onNavigate, onClose, setTheme, setLanguage, update, exportBackup, notify]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q));
  }, [items, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-[#1E352B]/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-[#E3E1D7] shadow-2xl overflow-hidden animate-fade-up"
        role="dialog"
        aria-modal="true"
        aria-label="Quick search and actions"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#ECEAE1]">
          <Search className="w-4 h-4 text-[#7A8A80] shrink-0" />
          <input
            ref={inputRef}
            className="flex-1 bg-transparent text-sm text-[#1E352B] placeholder:text-[#7A8A80] outline-none"
            placeholder={COPY[language].searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <kbd className="hidden sm:inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F1EFE6] text-[#5A7263]">
            ESC
          </kbd>
        </div>
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#6B7E72]">No matches found.</div>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-[#F1EFE6] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium text-[#1E352B]">
                    <Icon className="w-4 h-4 text-[#2F5541]" />
                    {item.label}
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7A8A80]">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
