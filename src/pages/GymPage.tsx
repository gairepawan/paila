import React, { useState } from 'react';
import { Award, Clock, Dumbbell, Pencil, Plus, Trash2 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip, CartesianGrid } from 'recharts';
import { Workout, WorkoutExercise } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import { Badge, EmptyState, Modal, ProgressBar, SectionHeader, StatCard } from '../components/UI';
import { formatShortDate, formatWeekdayShort, lastNDays, toISODate, uid } from '../utils/dates';
import { useClock } from '../hooks/useClock';

const WORKOUT_TYPES: Workout['type'][] = ['Push', 'Pull', 'Legs', 'Full Body', 'Cardio', 'Core'];

export const GymPage: React.FC = () => {
  const { state, update, notify } = usePaila();
  const { now } = useClock();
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
    update('workouts', (prev) => prev.filter((w) => w.id !== id));
    notify('Workout removed');
  };

  const sortedWorkouts = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeader
        overline="Strength & Consistency"
        title="Gym Tracker"
        subtitle="Show up, lift with intention, and track steady progression."
        action={
          <button type="button" onClick={() => openModal()} className="paila-btn-primary">
            <Plus className="w-4 h-4" /> Log Workout
          </button>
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

      {/* Weekly Target Bar + Chart */}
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

        <div className="paila-card p-5 lg:col-span-2">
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
