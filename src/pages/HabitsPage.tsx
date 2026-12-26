import React, { useMemo, useState } from 'react';
import { Check, Flame, Plus, Repeat, Snowflake, Trash2, Trophy } from 'lucide-react';
import { GoalCategory } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import { Badge, EmptyState, Modal, SectionHeader, StatCard, categoryTone } from '../components/UI';
import { computeStreak, formatShortDate, formatWeekdayShort, lastNDays, uid } from '../utils/dates';
import { useClock } from '../hooks/useClock';

const CATEGORIES: GoalCategory[] = ['Health', 'Learning', 'Music', 'Career', 'Finance', 'Personal'];

export const HabitsPage: React.FC = () => {
  const { state, update, notify } = usePaila();
  const { now, todayKey: today } = useClock();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>('Health');
  const [targetPerWeek, setTargetPerWeek] = useState(5);

  const days = lastNDays(7, now);
  const last90 = useMemo(() => lastNDays(90, now), [now]);

  const toggleDate = (habitId: string, iso: string) => {
    update('habits', (prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(iso);
        const nextDone = exists ? h.completedDates.filter((d) => d !== iso) : [...h.completedDates, iso];
        const nextFrozen = exists ? h.frozenDates : (h.frozenDates ?? []).filter((d) => d !== iso);
        return { ...h, completedDates: nextDone, frozenDates: nextFrozen };
      })
    );
  };

  const toggleFreeze = (habitId: string, iso: string) => {
    update('habits', (prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const current = h.frozenDates ?? [];
        const exists = current.includes(iso);
        const nextFrozen = exists ? current.filter((d) => d !== iso) : [...current, iso];
        const nextDone = exists ? h.completedDates : h.completedDates.filter((d) => d !== iso);
        return { ...h, completedDates: nextDone, frozenDates: nextFrozen };
      })
    );
    notify('Streak freeze / rest day toggled');
  };

  const deleteHabit = (habitId: string) => {
    const target = state.habits.find((h) => h.id === habitId);
    if (!target) return;
    update('habits', (prev) => prev.filter((x) => x.id !== habitId));
    notify(`Deleted "${target.title}"`, () => {
      update('habits', (prev) => (prev.some((x) => x.id === target.id) ? prev : [...prev, target]));
    });
  };

  const addHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    update('habits', (prev) => [
      ...prev,
      {
        id: uid('hab'),
        title: title.trim(),
        category,
        targetPerWeek: Math.max(1, Math.min(7, Number(targetPerWeek) || 5)),
        completedDates: [],
        frozenDates: [],
        createdAt: today,
      },
    ]);
    setTitle('');
    setModalOpen(false);
    notify('Habit added');
  };

  const todayDone = state.habits.filter((h) => h.completedDates.includes(today)).length;
  const bestStreak = state.habits.reduce(
    (m, h) => Math.max(m, computeStreak(h.completedDates, now, h.frozenDates).best),
    0
  );
  const totalChecksWeek = state.habits.reduce(
    (sum, h) => sum + days.filter((d) => h.completedDates.includes(d)).length,
    0
  );
  const totalTargetsWeek = state.habits.reduce((sum, h) => sum + h.targetPerWeek, 0);
  const weekRate = totalTargetsWeek ? Math.min(100, Math.round((totalChecksWeek / totalTargetsWeek) * 100)) : 0;

  // 90-day consistency heatmap across all habits
  const heatmap = useMemo(() => {
    const maxCount = Math.max(1, state.habits.length);
    return last90.map((iso) => {
      const doneCount = state.habits.filter((h) => h.completedDates.includes(iso)).length;
      const ratio = doneCount / maxCount;
      const level = doneCount === 0 ? 0 : ratio < 0.34 ? 1 : ratio < 0.67 ? 2 : ratio < 1 ? 3 : 4;
      return { iso, doneCount, level };
    });
  }, [last90, state.habits]);

  const heatCellClass = (level: number) => {
    switch (level) {
      case 1: return 'bg-[#DCE6C1]/70';
      case 2: return 'bg-[#9FC08D]';
      case 3: return 'bg-[#5A8565]';
      case 4: return 'bg-[#2F5541]';
      default: return 'bg-[#ECEAE1]';
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeader
        overline="Daily Rhythm"
        title="Habits & Streaks"
        subtitle="Small, repeatable actions that quietly reshape your days. Use the snowflake to take a rest day without breaking your streak."
        action={
          <button type="button" onClick={() => setModalOpen(true)} className="paila-btn-primary">
            <Plus className="w-4 h-4" /> New Habit
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Completed Today"
          value={`${todayDone} / ${state.habits.length}`}
          sublabel="daily steps checked"
          icon={<Check className="w-4 h-4" />}
          accent="forest"
        />
        <StatCard
          label="7-Day Consistency"
          value={`${weekRate}%`}
          sublabel={`${totalChecksWeek} of ${totalTargetsWeek} weekly checks`}
          icon={<Repeat className="w-4 h-4" />}
          accent="sage"
        />
        <StatCard
          label="All-Time Best Streak"
          value={`${bestStreak} days`}
          sublabel="keep the chain alive"
          icon={<Trophy className="w-4 h-4" />}
          accent="amber"
        />
      </div>

      {state.habits.length === 0 ? (
        <EmptyState
          icon={<Flame className="w-6 h-6" />}
          title="No habits tracked yet"
          description="Start with 2 or 3 small, effortless daily habits."
          action={
            <button type="button" onClick={() => setModalOpen(true)} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Add Habit
            </button>
          }
        />
      ) : (
        <>
          <div className="paila-card overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse">
              <thead>
                <tr className="border-b border-[#ECEAE1] text-[11px] uppercase tracking-[0.08em] text-[#5A7263]">
                  <th className="py-3.5 px-5 text-left">Habit</th>
                  {days.map((d) => (
                    <th key={d} className="py-3.5 px-2 text-center w-14">
                      <div className={d === today ? 'text-[#2F5541] font-bold' : ''}>{formatWeekdayShort(d)}</div>
                      <div className={`text-[10px] mt-0.5 tabular-nums ${d === today ? 'text-[#2F5541]' : 'text-[#8A978F]'}`}>
                        {d.slice(-2)}
                      </div>
                    </th>
                  ))}
                  <th className="py-3.5 px-3 text-center">Streak</th>
                  <th className="py-3.5 px-4 text-right w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE6]">
                {state.habits.map((h) => {
                  const { current, best } = computeStreak(h.completedDates, now, h.frozenDates);
                  const weekDone = days.filter((d) => h.completedDates.includes(d)).length;
                  const todayFrozen = Boolean(h.frozenDates?.includes(today));
                  return (
                    <tr key={h.id} className="hover:bg-[#FAF9F5]">
                      <td className="py-3.5 px-5">
                        <div className="text-sm font-semibold text-[#1E352B]">{h.title}</div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <Badge tone={categoryTone(h.category)}>{h.category}</Badge>
                          <span className="text-[11px] text-[#6B7E72] tabular-nums">
                            {weekDone}/{h.targetPerWeek} this wk
                          </span>
                          {todayFrozen && <Badge tone="water">Rest day</Badge>}
                        </div>
                      </td>
                      {days.map((d) => {
                        const checked = h.completedDates.includes(d);
                        const frozen = Boolean(h.frozenDates?.includes(d));
                        return (
                          <td key={d} className="py-3 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => toggleDate(h.id, d)}
                              aria-label={`${h.title} on ${d}`}
                              title={frozen ? 'Rest day (streak preserved) — click to mark done' : 'Click to toggle'}
                              className={`w-8 h-8 mx-auto rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                                checked
                                  ? 'bg-[#2F5541] border-[#2F5541] text-white shadow-xs'
                                  : frozen
                                  ? 'bg-[#E6EFF4] border-[#89AFC4] text-[#436C85]'
                                  : d === today
                                  ? 'border-[#9FB19F] bg-[#F4F7F0] hover:border-[#2F5541]'
                                  : 'border-[#E3E1D7] bg-[#FCFBF7] hover:border-[#9FB19F]'
                              }`}
                            >
                              {checked ? (
                                <Check className="w-4 h-4 stroke-[2.6]" />
                              ) : frozen ? (
                                <Snowflake className="w-3.5 h-3.5" />
                              ) : null}
                            </button>
                          </td>
                        );
                      })}
                      <td className="py-3.5 px-3 text-center">
                        <div className="inline-flex items-center gap-1 text-sm font-bold text-[#B97C32] tabular-nums">
                          <Flame className="w-3.5 h-3.5" /> {current}
                        </div>
                        <div className="text-[10px] text-[#8A978F] tabular-nums">best {best}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleFreeze(h.id, today)}
                            className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                              todayFrozen
                                ? 'bg-[#E6EFF4] text-[#436C85]'
                                : 'text-[#8A978F] hover:text-[#436C85] hover:bg-[#E6EFF4]/60'
                            }`}
                            title={todayFrozen ? 'Remove today’s rest day' : 'Freeze streak today (rest day)'}
                            aria-label="Toggle streak freeze for today"
                          >
                            <Snowflake className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteHabit(h.id)}
                            className="p-1.5 rounded-lg text-[#8A978F] hover:text-[#B45646] cursor-pointer"
                            aria-label="Delete habit"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 90-Day Consistency Heatmap */}
          <div className="paila-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#1E352B]">90-Day Consistency Heatmap</h2>
                <p className="text-[11px] text-[#5A7263]">
                  Every completed daily step lights up a square from {formatShortDate(last90[0])} to Today.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-[#6B7E72]">
                <span>Less</span>
                {[0, 1, 2, 3, 4].map((lv) => (
                  <span key={lv} className={`w-3 h-3 rounded-[3px] ${heatCellClass(lv)}`} />
                ))}
                <span>More</span>
              </div>
            </div>
            <div className="grid grid-cols-15 sm:grid-cols-18 md:grid-cols-30 gap-1.5">
              {heatmap.map((cell) => (
                <div
                  key={cell.iso}
                  title={`${formatShortDate(cell.iso)}: ${cell.doneCount}/${state.habits.length} habits`}
                  className={`aspect-square rounded-[4px] ${heatCellClass(cell.level)} transition-colors`}
                />
              ))}
            </div>
          </div>
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Daily Habit">
        <form onSubmit={addHabit} className="space-y-4">
          <div>
            <label className="paila-label">Habit Name</label>
            <input
              className="paila-input"
              required
              placeholder="e.g., Practice SQL queries for 20 min"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Category</label>
              <select className="paila-input" value={category} onChange={(e) => setCategory(e.target.value as GoalCategory)}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="paila-label">Days / Week Target</label>
              <input
                type="number"
                min={1}
                max={7}
                className="paila-input"
                value={targetPerWeek}
                onChange={(e) => setTargetPerWeek(Number(e.target.value))}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">Create Habit</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
