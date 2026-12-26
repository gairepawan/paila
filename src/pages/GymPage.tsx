import React, { useEffect, useMemo, useState } from 'react';
import { Award, Clock, Copy, Download, Dumbbell, Pause, Pencil, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Workout, WorkoutExercise } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import { Badge, EmptyState, Modal, ProgressBar, SectionHeader, StatCard } from '../components/UI';
import { formatShortDate, formatWeekdayShort, lastNDays, toISODate, uid } from '../utils/dates';
import { downloadCSV } from '../utils/csv';
import { useClock } from '../hooks/useClock';

const WORKOUT_TYPES: Workout['type'][] = ['Push', 'Pull', 'Legs', 'Full Body', 'Cardio', 'Core'];

function parseWeightNum(raw: string): number | null {
  const m = raw.match(/[\d.]+/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export const GymPage: React.FC = () => {
  const { state, update, notify } = usePaila();
  const { now, todayKey } = useClock();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Workout | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(toISODate());
  const [type, setType] = useState<Workout['type']>('Push');
  const [durationMinutes, setDurationMinutes] = useState(50);
  const [notes, setNotes] = useState('');
  const [exercises, setExercises] = useState<WorkoutExercise[]>([
    { id: uid('ex'), name: '', sets: 3, reps: '10', weight: '', isPR: false },
  ]);

  // Rest timer (60 / 90 / 120s)
  const [restPreset, setRestPreset] = useState(90);
  const [restLeft, setRestLeft] = useState(90);
  const [restRunning, setRestRunning] = useState(false);

  useEffect(() => {
    if (!restRunning) return;
    const t = window.setInterval(() => {
      setRestLeft((prev) => {
        if (prev <= 1) {
          setRestRunning(false);
          notify('Rest timer done — next set!');
          return restPreset;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [restRunning, restPreset, notify]);

  const selectPreset = (sec: number) => {
    setRestRunning(false);
    setRestPreset(sec);
    setRestLeft(sec);
  };

  const last7 = lastNDays(7, now);
  const weekWorkouts = state.workouts.filter((w) => last7.includes(w.date));
  const totalMinutes = weekWorkouts.reduce((acc, w) => acc + w.durationMinutes, 0);
  const prCount = state.workouts.reduce(
    (sum, w) => sum + w.exercises.filter((e) => e.isPR).length,
    0
  );

  const chartData = last7.map((iso) => ({
    day: formatWeekdayShort(iso),
    minutes: state.workouts
      .filter((w) => w.date === iso)
      .reduce((acc, w) => acc + w.durationMinutes, 0),
  }));

  // Exercise progression trend
  const exerciseNames = useMemo(() => {
    const names = new Set<string>();
    for (const w of state.workouts) {
      for (const e of w.exercises) {
        if (e.name.trim() && parseWeightNum(e.weight) !== null) {
          names.add(e.name.trim());
        }
      }
    }
    return [...names].sort();
  }, [state.workouts]);

  const [selectedExercise, setSelectedExercise] = useState('');
  const activeExercise = selectedExercise && exerciseNames.includes(selectedExercise)
    ? selectedExercise
    : exerciseNames[0] ?? '';

  const progressionData = useMemo(() => {
    if (!activeExercise) return [];
    const pts: { date: string; weight: number }[] = [];
    const asc = [...state.workouts].sort((a, b) => a.date.localeCompare(b.date));
    for (const w of asc) {
      let maxW: number | null = null;
      for (const e of w.exercises) {
        if (e.name.trim().toLowerCase() === activeExercise.toLowerCase()) {
          const val = parseWeightNum(e.weight);
          if (val !== null && (maxW === null || val > maxW)) maxW = val;
        }
      }
      if (maxW !== null) pts.push({ date: formatShortDate(w.date), weight: maxW });
    }
    return pts;
  }, [state.workouts, activeExercise]);

  const openModal = (preset?: Workout['type']) => {
    setEditing(null);
    setTitle(preset ? `${preset} Session` : '');
    setDate(toISODate());
    setType(preset ?? 'Push');
    setDurationMinutes(50);
    setNotes('');
    setExercises([{ id: uid('ex'), name: '', sets: 3, reps: '10', weight: '', isPR: false }]);
    setModalOpen(true);
  };

  const repeatLastWorkout = () => {
    const latest = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!latest) return;
    setEditing(null);
    setTitle(latest.title);
    setDate(todayKey);
    setType(latest.type);
    setDurationMinutes(latest.durationMinutes);
    setNotes(latest.notes);
    setExercises(
      latest.exercises.length > 0
        ? latest.exercises.map((ex) => ({ ...ex, id: uid('ex'), isPR: false }))
        : [{ id: uid('ex'), name: '', sets: 3, reps: '10', weight: '', isPR: false }]
    );
    setModalOpen(true);
  };

  const openEditWorkout = (w: Workout) => {
    setEditing(w);
    setTitle(w.title);
    setDate(w.date);
    setType(w.type);
    setDurationMinutes(w.durationMinutes);
    setNotes(w.notes);
    setExercises(
      w.exercises.length > 0
        ? w.exercises.map((ex) => ({ ...ex }))
        : [{ id: uid('ex'), name: '', sets: 3, reps: '10', weight: '', isPR: false }]
    );
    setModalOpen(true);
  };

  const addExerciseRow = () => {
    setExercises((prev) => [
      ...prev,
      { id: uid('ex'), name: '', sets: 3, reps: '10', weight: '', isPR: false },
    ]);
  };

  const saveWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const cleanExercises = exercises.filter((ex) => ex.name.trim());
    if (editing) {
      update('workouts', (prev) =>
        prev
          .map((w) =>
            w.id === editing.id
              ? { ...w, date, title: title.trim(), type, durationMinutes: Number(durationMinutes) || 0, exercises: cleanExercises, notes }
              : w
          )
          .sort((a, b) => b.date.localeCompare(a.date))
      );
      notify('Workout updated');
    } else {
      const next: Workout = {
        id: uid('wk'),
        date,
        title: title.trim(),
        type,
        durationMinutes: Number(durationMinutes) || 0,
        exercises: cleanExercises,
        notes,
      };
      update('workouts', (prev) => [next, ...prev].sort((a, b) => b.date.localeCompare(a.date)));
      notify('Workout logged');
    }
    setModalOpen(false);
  };

  const removeWorkout = (id: string) => {
    const deleted = state.workouts.find((w) => w.id === id);
    if (!deleted) return;
    update('workouts', (prev) => prev.filter((w) => w.id !== id));
    notify(`Removed "${deleted.title}"`, () => {
      update('workouts', (prev) =>
        prev.some((w) => w.id === deleted.id)
          ? prev
          : [deleted, ...prev].sort((a, b) => b.date.localeCompare(a.date))
      );
    });
  };

  const exportWorkoutsCsv = () => {
    downloadCSV(
      `paila-gym-${todayKey}.csv`,
      ['Date', 'Workout', 'Type', 'Duration (min)', 'Exercise', 'Sets', 'Reps', 'Weight', 'PR'],
      state.workouts.flatMap((w) =>
        w.exercises.length
          ? w.exercises.map((e) => [w.date, w.title, w.type, w.durationMinutes, e.name, e.sets, e.reps, e.weight, Boolean(e.isPR)])
          : [[w.date, w.title, w.type, w.durationMinutes, '', '', '', '', false]]
      )
    );
    notify('Workouts exported as CSV');
  };

  const sortedWorkouts = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date));
  const restMins = Math.floor(restLeft / 60);
  const restSecs = String(restLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeader
        overline="Strength & Consistency"
        title="Gym Tracker"
        subtitle="Show up, lift with intention, and track steady progression."
        action={
          <div className="flex flex-wrap gap-2">
            {sortedWorkouts.length > 0 && (
              <>
                <button type="button" onClick={exportWorkoutsCsv} className="paila-btn-secondary !text-xs">
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
                <button type="button" onClick={repeatLastWorkout} className="paila-btn-secondary !text-xs">
                  <Copy className="w-3.5 h-3.5" /> Repeat Last
                </button>
              </>
            )}
            <button type="button" onClick={() => openModal()} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Log Workout
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="This Week"
          value={`${weekWorkouts.length} / ${state.settings.weeklyWorkoutTarget}`}
          sublabel="sessions completed"
          icon={<Dumbbell className="w-4 h-4" />}
          accent="forest"
        />
        <StatCard
          label="Training Time"
          value={`${totalMinutes} min`}
          sublabel="last 7 days"
          icon={<Clock className="w-4 h-4" />}
          accent="sage"
        />
        <StatCard
          label="Personal Records"
          value={prCount}
          sublabel="PR sets logged"
          icon={<Award className="w-4 h-4" />}
          accent="amber"
        />
      </div>

      {/* Rest Timer + Weekly Goal + Weekly Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="paila-card p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#1E352B]">Weekly Goal</h2>
            <p className="text-xs text-[#5A7263] mt-0.5">
              Target: {state.settings.weeklyWorkoutTarget} sessions per week
            </p>
          </div>
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-[#5A7263]">Progress</span>
              <span className="text-[#2F5541] tabular-nums">
                {Math.min(
                  100,
                  Math.round((weekWorkouts.length / Math.max(1, state.settings.weeklyWorkoutTarget)) * 100)
                )}
                %
              </span>
            </div>
            <ProgressBar
              value={(weekWorkouts.length / Math.max(1, state.settings.weeklyWorkoutTarget)) * 100}
              height={10}
            />
          </div>
          <div className="pt-3 border-t border-[#F0EEE6] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1E352B]">Rest Timer</span>
              <div className="flex gap-1">
                {[60, 90, 120].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => selectPreset(sec)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                      restPreset === sec ? 'bg-[#2F5541] text-[#F8F7F2]' : 'bg-[#F1EFE6] text-[#5A7263]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-2xl font-bold text-[#1E352B] tabular-nums">
                {restMins}:{restSecs}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setRestRunning((v) => !v)}
                  className="paila-btn-primary !py-1.5 !px-3 !text-xs"
                >
                  {restRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {restRunning ? 'Pause' : 'Start'}
                </button>
                <button
                  type="button"
                  onClick={() => selectPreset(restPreset)}
                  className="paila-btn-secondary !py-1.5 !px-2.5 !text-xs"
                  aria-label="Reset rest timer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {WORKOUT_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => openModal(t)}
                className="px-2.5 py-1 rounded-lg bg-[#F1EFE6] hover:bg-[#E7E4D8] text-[11px] font-semibold text-[#1E352B] cursor-pointer"
              >
                + {t}
              </button>
            ))}
          </div>
        </div>

        <div className="paila-card p-5 lg:col-span-2 space-y-5">
          <div>
            <h2 className="text-base font-bold text-[#1E352B] mb-1">Minutes Trained (Last 7 Days)</h2>
            <p className="text-xs text-[#5A7263] mb-3">Consistency beats intensity.</p>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE1" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#5A7263' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: '#F1EFE6' }}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #E3E1D7', fontSize: '12px' }}
                  />
                  <Bar dataKey="minutes" name="Minutes" fill="#5D8059" radius={[8, 8, 2, 2]} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {exerciseNames.length > 0 && (
            <div className="pt-4 border-t border-[#F0EEE6]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#1E352B]">Exercise Progression</h3>
                  <p className="text-[11px] text-[#5A7263]">Top weight logged per session</p>
                </div>
                <select
                  className="paila-input !py-1 !text-xs w-48"
                  value={activeExercise}
                  onChange={(e) => setSelectedExercise(e.target.value)}
                >
                  {exerciseNames.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={progressionData} margin={{ top: 6, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE1" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#5A7263' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#5A7263' }} axisLine={false} tickLine={false} domain={['auto', 'auto']} />
                    <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E3E1D7', fontSize: '12px' }} />
                    <Line type="monotone" dataKey="weight" name="Weight" stroke="#2F5541" strokeWidth={2.5} dot={{ r: 4, fill: '#2F5541' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Workout History */}
      {sortedWorkouts.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="w-6 h-6" />}
          title="No workouts logged yet"
          description="Log your first gym session, run, or core workout to start tracking progress."
          action={
            <button type="button" onClick={() => openModal()} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Log First Workout
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {sortedWorkouts.map((w) => (
            <div key={w.id} className="paila-card p-5">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-[#1E352B]">{w.title}</h3>
                    <Badge tone="sage">{w.type}</Badge>
                    <span className="text-xs text-[#5A7263]">
                      {formatShortDate(w.date)} · {w.durationMinutes} min
                    </span>
                  </div>
                  {w.notes && <p className="text-xs text-[#5A7263] mt-1">{w.notes}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditWorkout(w)}
                    className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#F1EFE6] hover:text-[#1E352B] cursor-pointer"
                    aria-label="Edit workout"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeWorkout(w.id)}
                    className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#FBECE9] hover:text-[#B45646] cursor-pointer"
                    aria-label="Delete workout"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {w.exercises.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {w.exercises.map((ex) => (
                    <div
                      key={ex.id}
                      className="rounded-xl bg-[#F8F7F2] border border-[#ECEAE1] px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#1E352B] truncate flex items-center gap-1">
                          {ex.name}
                          {ex.isPR && <Badge tone="amber">PR</Badge>}
                        </div>
                        <div className="text-[11px] text-[#5A7263] tabular-nums">
                          {ex.sets} × {ex.reps} {ex.weight ? `· ${ex.weight}` : ''}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Workout' : 'Log Workout'} maxWidth="max-w-xl">
        <form onSubmit={saveWorkout} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="paila-label">Workout Title</label>
              <input
                className="paila-input"
                required
                placeholder="e.g., Upper Body Push"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="paila-label">Split / Type</label>
              <select
                className="paila-input"
                value={type}
                onChange={(e) => setType(e.target.value as Workout['type'])}
              >
                {WORKOUT_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="paila-label">Date</label>
                <input
                  type="date"
                  className="paila-input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div>
                <label className="paila-label">Minutes</label>
                <input
                  type="number"
                  min={1}
                  className="paila-input"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                />
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="paila-label !mb-0">Exercises</label>
              <button
                type="button"
                onClick={addExerciseRow}
                className="text-xs font-semibold text-[#2F5541] hover:underline cursor-pointer"
              >
                + Add exercise
              </button>
            </div>
            <div className="space-y-2">
              {exercises.map((ex, idx) => (
                <div key={ex.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    className="paila-input col-span-5 !py-1.5 !text-xs"
                    placeholder="Exercise"
                    value={ex.name}
                    onChange={(e) =>
                      setExercises((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                      )
                    }
                  />
                  <input
                    type="number"
                    min={1}
                    className="paila-input col-span-2 !py-1.5 !text-xs"
                    placeholder="Sets"
                    value={ex.sets}
                    onChange={(e) =>
                      setExercises((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, sets: Number(e.target.value) } : item))
                      )
                    }
                  />
                  <input
                    className="paila-input col-span-2 !py-1.5 !text-xs"
                    placeholder="Reps"
                    value={ex.reps}
                    onChange={(e) =>
                      setExercises((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, reps: e.target.value } : item))
                      )
                    }
                  />
                  <input
                    className="paila-input col-span-2 !py-1.5 !text-xs"
                    placeholder="Weight"
                    value={ex.weight}
                    onChange={(e) =>
                      setExercises((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, weight: e.target.value } : item))
                      )
                    }
                  />
                  <button
                    type="button"
                    title="Mark PR"
                    onClick={() =>
                      setExercises((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, isPR: !item.isPR } : item))
                      )
                    }
                    className={`col-span-1 h-8 rounded-lg flex items-center justify-center border cursor-pointer ${
                      ex.isPR
                        ? 'bg-[#FBF2E4] border-[#E0BC8B] text-[#9A6522]'
                        : 'bg-[#FCFBF7] border-[#E3E1D7] text-[#96A29A]'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="paila-label">Session Notes</label>
            <textarea
              className="paila-input min-h-[60px]"
              placeholder="How did energy, form, and recovery feel?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="paila-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="paila-btn-primary">
              Save Workout
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
