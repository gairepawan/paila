import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Briefcase,
  Check,
  CheckCircle2,
  Droplets,
  Dumbbell,
  Flame,
  Music,
  Plus,
  Sparkles,
  Target,
  BookOpen,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { NavRoute } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import { COPY, getLocalizedGreeting } from '../utils/i18n';
import { useClock } from '../hooks/useClock';
import {
  computeStreak,
  formatClockTime,
  formatFriendlyDate,
  formatShortDate,
  formatWeekdayShort,
  lastNDays,
  setActiveTimeFormat,
  uid,
} from '../utils/dates';
import { Badge, ProgressBar, ProgressRing, categoryTone } from '../components/UI';

export const DashboardPage: React.FC<{
  onNavigate: (route: NavRoute) => void;
  initialCheckInOpen?: boolean;
  onConsumeCheckInShortcut?: () => void;
}> = ({ onNavigate, initialCheckInOpen = false, onConsumeCheckInShortcut }) => {
  const { state, user, language, update, toggleReminder, notify } = usePaila();
  const { now, todayKey: today, timeSource } = useClock();
  const copy = COPY[language];
  const last7 = lastNDays(7, now);

  // 60-second daily check-in state
  const [checkFocus, setCheckFocus] = useState('');
  const [checkWin, setCheckWin] = useState('');
  const [checkGratitude, setCheckGratitude] = useState('');
  const [checkOpen, setCheckOpen] = useState(initialCheckInOpen);

  useEffect(() => {
    if (initialCheckInOpen) {
      setCheckOpen(true);
      onConsumeCheckInShortcut?.();
    }
  }, [initialCheckInOpen, onConsumeCheckInShortcut]);

  // Habits today
  const habitsDoneToday = state.habits.filter((h) => h.completedDates.includes(today)).length;
  const habitsTotal = state.habits.length;
  const habitPct = habitsTotal ? Math.round((habitsDoneToday / habitsTotal) * 100) : 0;

  // Water today
  const todayHealth = state.healthLogs.find((l) => l.date === today);
  const waterToday = todayHealth?.waterGlasses ?? 0;
  const waterPct = Math.round((waterToday / Math.max(1, state.settings.dailyWaterTarget)) * 100);

  // Workouts this week (last 7 days)
  const workoutsWeek = state.workouts.filter((w) => last7.includes(w.date)).length;
  const workoutPct = Math.round((workoutsWeek / Math.max(1, state.settings.weeklyWorkoutTarget)) * 100);

  // Music minutes this week
  const musicMinsWeek = state.practiceSessions
    .filter((s) => last7.includes(s.date))
    .reduce((sum, s) => sum + s.minutes, 0);
  const musicPct = Math.round((musicMinsWeek / Math.max(1, state.settings.weeklyMusicMinutesTarget)) * 100);

  // Reminders due today or overdue
  const activeReminders = state.reminders
    .filter((r) => !r.done)
    .sort((a, b) => (a.dueDate + a.dueTime).localeCompare(b.dueDate + b.dueTime));
  const dueSoonReminders = activeReminders.slice(0, 5);

  // Best current streak (respecting streak-freeze / rest days)
  const topStreak = state.habits.reduce((best, h) => {
    const s = computeStreak(h.completedDates, now, h.frozenDates).current;
    return Math.max(best, s);
  }, 0);

  // Personal correlations from real logged data
  const insights = useMemo(() => {
    const items: string[] = [];
    const workoutDays = new Set(state.workouts.map((w) => w.date));
    const logsWithMood = state.healthLogs.filter((l) => l.mood > 0);
    const moodWorkout = logsWithMood.filter((l) => workoutDays.has(l.date));
    const moodRest = logsWithMood.filter((l) => !workoutDays.has(l.date));
    if (moodWorkout.length >= 1 && moodRest.length >= 1) {
      const avgW = moodWorkout.reduce((s, l) => s + l.mood, 0) / moodWorkout.length;
      const avgR = moodRest.reduce((s, l) => s + l.mood, 0) / moodRest.length;
      const diff = avgW - avgR;
      if (Math.abs(diff) >= 0.2) {
        items.push(
          diff > 0
            ? `Your average mood is ${avgW.toFixed(1)}/5 on workout days vs. ${avgR.toFixed(1)}/5 on rest days.`
            : `Your mood averages ${avgR.toFixed(1)}/5 on rest days and ${avgW.toFixed(1)}/5 on workout days.`
        );
      }
    }
    const sleepLogs = state.healthLogs.filter((l) => l.sleepHours > 0 && l.energy > 0);
    if (sleepLogs.length >= 3) {
      const wellRested = sleepLogs.filter((l) => l.sleepHours >= state.settings.dailySleepTarget);
      const shorter = sleepLogs.filter((l) => l.sleepHours < state.settings.dailySleepTarget);
      if (wellRested.length >= 1 && shorter.length >= 1) {
        const eHigh = wellRested.reduce((s, l) => s + l.energy, 0) / wellRested.length;
        const eLow = shorter.reduce((s, l) => s + l.energy, 0) / shorter.length;
        if (Math.abs(eHigh - eLow) >= 0.2) {
          items.push(
            `When you sleep ${state.settings.dailySleepTarget}h+, your energy averages ${eHigh.toFixed(1)}/5 vs. ${eLow.toFixed(1)}/5 on shorter nights.`
          );
        }
      }
    }
    const last30 = lastNDays(30, now);
    if (state.habits.length > 0) {
      const totalChecks = state.habits.reduce(
        (sum, h) => sum + last30.filter((d) => h.completedDates.includes(d)).length,
        0
      );
      if (totalChecks > 0) {
        items.push(`You completed ${totalChecks} small habit check-ins over the past 30 days.`);
      }
    }
    return items;
  }, [state.workouts, state.healthLogs, state.habits, state.settings.dailySleepTarget, now]);

  const showStarterChecklist =
    Boolean(user) && state.habits.length === 0 && state.goals.length === 0 && state.reminders.length === 0;

  // Active jobs in pipeline
  const activeJobs = state.jobs.filter((j) => j.status !== 'rejected');
  const interviewsCount = state.jobs.filter((j) => j.status === 'interview' || j.status === 'offer').length;

  // Weekly steps chart (habits completed + workouts + music sessions)
  const weeklyChartData = last7.map((iso) => {
    const habitsCount = state.habits.filter((h) => h.completedDates.includes(iso)).length;
    const mins = state.practiceSessions
      .filter((s) => s.date === iso)
      .reduce((acc, s) => acc + s.minutes, 0);
    const gymCount = state.workouts.filter((w) => w.date === iso).length;
    return {
      day: formatWeekdayShort(iso),
      steps: habitsCount + gymCount + (mins > 0 ? 1 : 0),
      habits: habitsCount,
      music: mins,
    };
  });

  const toggleHabitToday = (habitId: string) => {
    update('habits', (prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const has = h.completedDates.includes(today);
        return {
          ...h,
          completedDates: has ? h.completedDates.filter((d) => d !== today) : [...h.completedDates, today],
        };
      })
    );
  };

  const saveQuickCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkFocus.trim() && !checkWin.trim() && !checkGratitude.trim()) return;
    update('journalEntries', (prev) => [
      {
        id: uid('jr'),
        date: today,
        kind: 'daily',
        mood: todayHealth?.mood ?? 4,
        gratitude: checkGratitude.trim(),
        win: checkWin.trim(),
        nextStep: checkFocus.trim(),
        content: '',
        tags: ['check-in'],
      },
      ...prev,
    ]);
    setCheckFocus('');
    setCheckWin('');
    setCheckGratitude('');
    setCheckOpen(false);
    if (user) notify('Daily check-in saved to Journal');
  };

  const addWaterGlass = () => {
    update('healthLogs', (prev) => {
      const exists = prev.find((l) => l.date === today);
      if (exists) {
        return prev.map((l) => (l.date === today ? { ...l, waterGlasses: l.waterGlasses + 1 } : l));
      }
      return [
        ...prev,
        {
          date: today,
          waterGlasses: 1,
          sleepHours: state.settings.dailySleepTarget,
          sleepQuality: 4,
          energy: 4,
          mood: 4,
          steps: 0,
        },
      ];
    });
    if (user) notify('+1 glass of water logged');
  };

  const readingNow = state.books.find((b) => b.status === 'reading');
  const activeGoals = state.goals.filter((g) => g.status === 'active').slice(0, 3);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#2F5541] text-[#F8F7F2] p-6 sm:p-8 shadow-sm">
        <div
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full opacity-15"
          style={{ background: 'radial-gradient(circle, #DCE6C1 0%, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute right-24 -bottom-16 w-48 h-48 rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, #9FC08D 0%, transparent 70%)' }}
        />
        <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#DCE6C1] flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{formatFriendlyDate(now)}</span>
              <span className="opacity-50">·</span>
              <button
                type="button"
                onClick={() => {
                  const nextFmt: '12h' | '24h' = state.settings.timeFormat === '24h' ? '12h' : '24h';
                  setActiveTimeFormat(nextFmt);
                  if (user) {
                    update('settings', (s) => ({ ...s, timeFormat: nextFmt }));
                  }
                }}
                className="inline-flex items-center gap-1.5 tabular-nums hover:text-white transition-colors cursor-pointer"
                title={`${
                  timeSource === 'online' ? 'Synced with online time' : 'Using device clock'
                } · Tap to switch 12h / 24h`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    timeSource === 'online' ? 'bg-[#9FC08D]' : 'bg-[#D9C79E]'
                  }`}
                />
                {formatClockTime(now, undefined, state.settings.timeFormat === '24h' ? '24h' : '12h')}
              </button>
              <span className="opacity-50 hidden sm:inline">·</span>
              <span className="hidden sm:inline">Your Personal Life Companion</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] mt-2">
              {user && state.settings.name && state.settings.name !== 'Friend'
                ? `${getLocalizedGreeting(language, now)}, ${state.settings.name}.`
                : `${getLocalizedGreeting(language, now)}.`}
            </h1>
            <p className="text-sm sm:text-[15px] text-[#E6EDE2] mt-1.5 max-w-xl">
              {copy.taglineShort}
            </p>
            <div className="mt-4 pt-3.5 border-t border-white/15 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-nepali text-sm font-medium text-[#DCE6C1]">
                हरेक पाइला, नयाँ सम्भावना।
              </span>
              <span className="text-white/30">·</span>
              <span className="text-xs italic text-[#D2DDD0]">Every step, a new possibility.</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={addWaterGlass}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-[#F8F7F2] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Droplets className="w-3.5 h-3.5 text-[#DCE6C1]" />
              +1 Water ({waterToday}/{state.settings.dailyWaterTarget})
            </button>
            <button
              type="button"
              onClick={() => onNavigate('gym')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-[#F8F7F2] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Dumbbell className="w-3.5 h-3.5 text-[#DCE6C1]" />
              Log Workout
            </button>
            <button
              type="button"
              onClick={() => onNavigate('journal')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DCE6C1] hover:bg-[#E7EED3] text-[#1E352B] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Daily Reflection
            </button>
          </div>
        </div>
      </div>

      {/* First-run welcome checklist for brand-new blank accounts */}
      {showStarterChecklist && (
        <div className="paila-card p-5 bg-[#FAF9F4] border border-[#DCE6C1] space-y-3 animate-fade-up">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#2F5541]">
                Welcome to Paila
              </div>
              <h2 className="text-base font-bold text-[#1E352B] mt-0.5">
                Start with three small steps
              </h2>
              <p className="text-xs text-[#5A7263] mt-0.5">
                Your workspace is completely blank and private. Add one of each to bring Today to life.
              </p>
            </div>
            <Sparkles className="w-5 h-5 text-[#2F5541] shrink-0" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('habits')}
              className="p-3 rounded-xl bg-white border border-[#E3E1D7] hover:border-[#2F5541] text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[#1E352B]">
                <Flame className="w-4 h-4 text-[#B97C32]" /> 1. Add a Daily Habit
              </div>
              <div className="text-[11px] text-[#6B7E72] mt-1">Walk, stretch, read, or practice.</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="p-3 rounded-xl bg-white border border-[#E3E1D7] hover:border-[#2F5541] text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[#1E352B]">
                <Target className="w-4 h-4 text-[#2F5541]" /> 2. Set One Goal
              </div>
              <div className="text-[11px] text-[#6B7E72] mt-1">Break it into calm milestones.</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reminders')}
              className="p-3 rounded-xl bg-white border border-[#E3E1D7] hover:border-[#2F5541] text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[#1E352B]">
                <Bell className="w-4 h-4 text-[#436C85]" /> 3. Add a Reminder
              </div>
              <div className="text-[11px] text-[#6B7E72] mt-1">Export to Calendar or turn on alerts.</div>
            </button>
          </div>
        </div>
      )}

      {/* Progress Rings Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('habits')}
          className="paila-card-interactive p-4 flex items-center gap-3.5 text-left cursor-pointer"
        >
          <ProgressRing value={habitPct} size={64} strokeWidth={6} color="#2F5541" />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5A7263]">
              Today’s Habits
            </div>
            <div className="text-lg font-bold text-[#1E352B] tabular-nums">
              {habitsDoneToday}/{habitsTotal}
            </div>
            <div className="flex items-center gap-1 text-[11px] text-[#B97C32] font-medium">
              <Flame className="w-3 h-3" /> {topStreak}d best streak
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('gym')}
          className="paila-card-interactive p-4 flex items-center gap-3.5 text-left cursor-pointer"
        >
          <ProgressRing value={workoutPct} size={64} strokeWidth={6} color="#5D8059" />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5A7263]">
              Gym This Week
            </div>
            <div className="text-lg font-bold text-[#1E352B] tabular-nums">
              {workoutsWeek}/{state.settings.weeklyWorkoutTarget}
            </div>
            <div className="text-[11px] text-[#6B7E72]">sessions logged</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('music')}
          className="paila-card-interactive p-4 flex items-center gap-3.5 text-left cursor-pointer"
        >
          <ProgressRing value={musicPct} size={64} strokeWidth={6} color="#B97C32" />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5A7263]">
              Music Practice
            </div>
            <div className="text-lg font-bold text-[#1E352B] tabular-nums">
              {musicMinsWeek}m
            </div>
            <div className="text-[11px] text-[#6B7E72]">
              of {state.settings.weeklyMusicMinutesTarget}m goal
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('health')}
          className="paila-card-interactive p-4 flex items-center gap-3.5 text-left cursor-pointer"
        >
          <ProgressRing value={waterPct} size={64} strokeWidth={6} color="#436C85" />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5A7263]">
              Hydration
            </div>
            <div className="text-lg font-bold text-[#1E352B] tabular-nums">
              {waterToday}/{state.settings.dailyWaterTarget}
            </div>
            <div className="text-[11px] text-[#6B7E72]">
              {todayHealth?.sleepHours ? `${todayHealth.sleepHours}h sleep` : 'glasses today'}
            </div>
          </div>
        </button>
      </div>

      {/* 60-Second Daily Check-In */}
      <div className="paila-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#EDF2E6] text-[#2F5541] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#1E352B]">{copy.checkInTitle}</h2>
              <p className="text-xs text-[#5A7263] truncate">{copy.checkInSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCheckOpen((v) => !v)}
            className="paila-btn-secondary !py-1.5 !px-3 !text-xs shrink-0"
          >
            {checkOpen ? 'Close' : 'Check In'}
          </button>
        </div>
        {checkOpen && (
          <form onSubmit={saveQuickCheckIn} className="mt-4 pt-4 border-t border-[#ECEAE1] grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="paila-label">{copy.morningFocus}</label>
              <input
                className="paila-input"
                placeholder="One calm step..."
                value={checkFocus}
                onChange={(e) => setCheckFocus(e.target.value)}
              />
            </div>
            <div>
              <label className="paila-label">{copy.eveningWin}</label>
              <input
                className="paila-input"
                placeholder="Even a small win..."
                value={checkWin}
                onChange={(e) => setCheckWin(e.target.value)}
              />
            </div>
            <div>
              <label className="paila-label">{copy.eveningGratitude}</label>
              <input
                className="paila-input"
                placeholder="Something simple..."
                value={checkGratitude}
                onChange={(e) => setCheckGratitude(e.target.value)}
              />
            </div>
            <div className="md:col-span-3 flex justify-end">
              <button type="submit" className="paila-btn-primary !py-2 !text-xs">
                {copy.saveCheckIn}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Today's Habits + Weekly Momentum Chart */}
        <div className="lg:col-span-2 space-y-5">
          {/* Today's Habits Quick Checklist */}
          <div className="paila-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[#1E352B]">Daily Steps</h2>
                <p className="text-xs text-[#5A7263]">Check off today’s small habits.</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2F5541] hover:underline cursor-pointer"
              >
                Full grid <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="divide-y divide-[#F0EEE6]">
              {state.habits.length === 0 && (
                <p className="text-sm text-[#6B7E72] py-4">No habits yet. Add your first small daily step in Habits.</p>
              )}
              {state.habits.map((h) => {
                const done = h.completedDates.includes(today);
                const streak = computeStreak(h.completedDates).current;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => toggleHabitToday(h.id)}
                    className="w-full flex items-center justify-between gap-3 py-3 text-left group cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center border transition-all shrink-0 ${
                          done
                            ? 'bg-[#2F5541] border-[#2F5541] text-white'
                            : 'border-[#CFCFC2] bg-[#FCFBF7] group-hover:border-[#2F5541]'
                        }`}
                      >
                        {done && <Check className="w-3.5 h-3.5 stroke-[2.7]" />}
                      </span>
                      <span
                        className={`text-sm font-medium truncate transition-colors ${
                          done ? 'text-[#7A8A80] line-through' : 'text-[#1E352B]'
                        }`}
                      >
                        {h.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge tone={categoryTone(h.category)}>{h.category}</Badge>
                      {streak > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#B97C32] tabular-nums">
                          <Flame className="w-3.5 h-3.5" /> {streak}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weekly Momentum Chart */}
          <div className="paila-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[#1E352B]">7-Day Step Momentum</h2>
                <p className="text-xs text-[#5A7263]">Combined daily habits, workouts, and music practice sessions</p>
              </div>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE1" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#5A7263' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: '#F1EFE6' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E3E1D7',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="steps" name="Daily Steps" fill="#2F5541" radius={[8, 8, 2, 2]} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Active Goals Snapshot */}
          <div className="paila-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#1E352B] flex items-center gap-2">
                <Target className="w-4 h-4 text-[#2F5541]" /> Active Goals
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('goals')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2F5541] hover:underline cursor-pointer"
              >
                Manage goals <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-4">
              {activeGoals.length === 0 && (
                <p className="text-sm text-[#6B7E72]">No active goals yet.</p>
              )}
              {activeGoals.map((g) => (
                <div key={g.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-semibold text-[#1E352B] truncate">{g.title}</span>
                      <Badge tone={categoryTone(g.category)}>{g.category}</Badge>
                    </div>
                    <span className="text-xs font-bold text-[#2F5541] tabular-nums shrink-0">{g.progress}%</span>
                  </div>
                  <ProgressBar value={g.progress} />
                  <div className="text-[11px] text-[#6B7E72]">
                    Target {formatShortDate(g.targetDate)} · {g.milestones.filter((m) => m.done).length}/{g.milestones.length} milestones
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Rail: Reminders, Job Pipeline, Reading & Music Snapshot */}
        <div className="space-y-5">
          {/* Upcoming Reminders */}
          <div className="paila-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-[#1E352B] flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#2F5541]" /> Reminders
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="text-xs font-semibold text-[#2F5541] hover:underline cursor-pointer"
              >
                View all
              </button>
            </div>
            <div className="space-y-2.5">
              {dueSoonReminders.length === 0 && (
                <div className="flex items-center gap-2 text-sm text-[#5A7263] py-3">
                  <CheckCircle2 className="w-4 h-4 text-[#2F5541]" /> All caught up!
                </div>
              )}
              {dueSoonReminders.map((r) => {
                const isOverdue = r.dueDate < today;
                const isToday = r.dueDate === today;
                return (
                  <div
                    key={r.id}
                    className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F9F8F3] border border-[#ECEAE1]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleReminder(r.id)}
                      className="mt-0.5 w-5 h-5 rounded-md border border-[#C7C8BC] bg-white hover:border-[#2F5541] flex items-center justify-center shrink-0 cursor-pointer"
                      aria-label={`Complete ${r.title}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#1E352B] leading-snug">{r.title}</div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span
                          className={`text-[11px] font-medium ${
                            isOverdue ? 'text-[#B45646]' : isToday ? 'text-[#2F5541]' : 'text-[#6B7E72]'
                          }`}
                        >
                          {isOverdue ? 'Overdue' : isToday ? 'Today' : formatShortDate(r.dueDate)}
                          {r.dueTime ? ` · ${r.dueTime}` : ''}
                        </span>
                        <Badge tone={categoryTone(r.category)}>{r.category}</Badge>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Career Pipeline Card */}
          <button
            type="button"
            onClick={() => onNavigate('jobs')}
            className="w-full paila-card-interactive p-5 text-left cursor-pointer"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#EDF2E6] text-[#2F5541] flex items-center justify-center">
                  <Briefcase className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#1E352B]">Career Pipeline</div>
                  <div className="text-[11px] text-[#5A7263]">{state.leads.length} networking leads</div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#5A7263]" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#F8F7F2] p-3">
                <div className="text-xl font-bold text-[#1E352B] tabular-nums">{activeJobs.length}</div>
                <div className="text-[11px] text-[#5A7263]">Active Applications</div>
              </div>
              <div className="rounded-xl bg-[#EDF2E6] p-3">
                <div className="text-xl font-bold text-[#2F5541] tabular-nums">{interviewsCount}</div>
                <div className="text-[11px] text-[#5A7263]">Interviews / Offers</div>
              </div>
            </div>
          </button>

          {/* Music Focus Card */}
          {state.musicPieces[0] && (
            <button
              type="button"
              onClick={() => onNavigate('music')}
              className="w-full paila-card-interactive p-5 text-left cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A6522]">
                  <Music className="w-3.5 h-3.5" /> Current Piece
                </span>
                <span className="text-xs font-bold text-[#1E352B] tabular-nums">
                  {state.musicPieces[0].progress}%
                </span>
              </div>
              <div className="text-sm font-bold text-[#1E352B]">{state.musicPieces[0].title}</div>
              <div className="text-xs text-[#5A7263] mb-3">
                {state.musicPieces[0].artist} · {state.musicPieces[0].currentBpm}/{state.musicPieces[0].targetBpm} BPM
              </div>
              <ProgressBar value={state.musicPieces[0].progress} color="#B97C32" />
            </button>
          )}

          {/* Currently Reading */}
          {readingNow && (
            <button
              type="button"
              onClick={() => onNavigate('reading')}
              className="w-full paila-card-interactive p-5 text-left cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#436C85]">
                  <BookOpen className="w-3.5 h-3.5" /> Currently Reading
                </span>
                <span className="text-xs font-bold text-[#1E352B] tabular-nums">
                  {readingNow.totalPages
                    ? Math.round((readingNow.currentPage / readingNow.totalPages) * 100)
                    : 0}%
                </span>
              </div>
              <div className="text-sm font-bold text-[#1E352B]">{readingNow.title}</div>
              <div className="text-xs text-[#5A7263] mb-3">
                {readingNow.author} · p. {readingNow.currentPage} of {readingNow.totalPages}
              </div>
              <ProgressBar
                value={readingNow.totalPages ? (readingNow.currentPage / readingNow.totalPages) * 100 : 0}
                color="#436C85"
              />
            </button>
          )}

          {/* Personal Insights Card */}
          <div className="paila-card p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F5541]">
                <Sparkles className="w-3.5 h-3.5" /> Personal Insights
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7A8A80]">
                Live
              </span>
            </div>
            {insights.length === 0 ? (
              <p className="text-xs text-[#6B7E72] leading-relaxed">
                Keep logging workouts, sleep, mood, and habits—patterns from your own days will appear here automatically.
              </p>
            ) : (
              <ul className="space-y-2">
                {insights.map((line, i) => (
                  <li key={i} className="text-xs text-[#1E352B] leading-relaxed flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2F5541] shrink-0 mt-1.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
