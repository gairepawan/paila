import React, { useState } from 'react';
import { Bell, Check, Clock, Plus, Repeat, Trash2 } from 'lucide-react';
import { GoalCategory, Priority, Reminder } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import { Badge, EmptyState, Modal, SectionHeader, categoryTone, priorityTone } from '../components/UI';
import { formatShortDate, offsetDate, toISODate, uid } from '../utils/dates';

const CATEGORIES: (GoalCategory | 'Reminder')[] = [
  'Reminder',
  'Career',
  'Health',
  'Music',
  'Learning',
  'Finance',
  'Personal',
];

export const RemindersPage: React.FC = () => {
  const { state, update, notify } = usePaila();
  const [tab, setTab] = useState<'today' | 'upcoming' | 'overdue' | 'completed'>('today');
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Reminder['category']>('Personal');
  const [dueDate, setDueDate] = useState(toISODate());
  const [dueTime, setDueTime] = useState('09:00');
  const [priority, setPriority] = useState<Priority>('medium');
  const [recurrence, setRecurrence] = useState<Reminder['recurrence']>('none');
  const [notes, setNotes] = useState('');

  const today = toISODate();

  const buckets = {
    overdue: state.reminders.filter((r) => !r.done && r.dueDate < today),
    today: state.reminders.filter((r) => !r.done && r.dueDate === today),
    upcoming: state.reminders.filter((r) => !r.done && r.dueDate > today),
    completed: state.reminders.filter((r) => r.done),
  };

  const list = [...buckets[tab]].sort((a, b) => (a.dueDate + a.dueTime).localeCompare(b.dueDate + b.dueTime));

  const saveReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    update('reminders', (prev) => [
      {
        id: uid('rem'),
        title: title.trim(),
        category,
        dueDate,
        dueTime,
        priority,
        recurrence,
        done: false,
        notes,
      },
      ...prev,
    ]);
    setTitle('');
    setNotes('');
    setModalOpen(false);
    notify('Reminder added');
  };

  const toggleDone = (id: string) => {
    update('reminders', (prev) => prev.map((r) => (r.id === id ? { ...r, done: !r.done } : r)));
  };

  const snoozeOneDay = (id: string) => {
    update('reminders', (prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const base = new Date(r.dueDate + 'T00:00:00');
        base.setDate(base.getDate() + 1);
        const y = base.getFullYear();
        const m = String(base.getMonth() + 1).padStart(2, '0');
        const d = String(base.getDate()).padStart(2, '0');
        return { ...r, dueDate: `${y}-${m}-${d}` };
      })
    );
    notify('Snoozed +1 day');
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <SectionHeader
        overline="Gentle Nudges"
        title="Reminders"
        subtitle="Stay on top of follow-ups, lessons, workouts, and quiet daily promises."
        action={
          <button
            type="button"
            onClick={() => {
              setDueDate(tab === 'upcoming' ? offsetDate(1) : toISODate());
              setModalOpen(true);
            }}
            className="paila-btn-primary"
          >
            <Plus className="w-4 h-4" /> New Reminder
          </button>
        }
      />

      <div className="flex gap-2 flex-wrap">
        {(
          [
            ['overdue', 'Overdue', buckets.overdue.length],
            ['today', 'Today', buckets.today.length],
            ['upcoming', 'Upcoming', buckets.upcoming.length],
            ['completed', 'Completed', buckets.completed.length],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              tab === key
                ? 'bg-[#2F5541] text-[#F8F7F2]'
                : 'bg-[#F1EFE6] text-[#5A7263] hover:bg-[#E7E4D8]'
            }`}
          >
            {label}
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                tab === key
                  ? 'bg-white/20 text-white'
                  : key === 'overdue' && count > 0
                  ? 'bg-[#FBECE9] text-[#A24637]'
                  : 'bg-[#E7E4D8] text-[#4E6055]'
              }`}
            >
              {count}
            </span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-6 h-6" />}
          title={`No ${tab} reminders`}
          description="You’re clear here. Add a reminder whenever something shouldn’t slip through."
          action={
            <button type="button" onClick={() => setModalOpen(true)} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Add Reminder
            </button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {list.map((r) => (
            <div key={r.id} className="paila-card p-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleDone(r.id)}
                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                    r.done
                      ? 'bg-[#2F5541] border-[#2F5541] text-white'
                      : 'border-[#C7C8BC] bg-[#FCFBF7] hover:border-[#2F5541]'
                  }`}
                  aria-label="Toggle reminder"
                >
                  {r.done && <Check className="w-3.5 h-3.5 stroke-[2.7]" />}
                </button>
                <div className="min-w-0">
                  <div className={`text-sm font-semibold ${r.done ? 'line-through text-[#7A8A80]' : 'text-[#1E352B]'}`}>
                    {r.title}
                  </div>
                  {r.notes && <div className="text-xs text-[#5A7263] mt-0.5">{r.notes}</div>}
                  <div className="flex items-center gap-2 flex-wrap mt-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5A7263]">
                      <Clock className="w-3 h-3" /> {formatShortDate(r.dueDate)}
                      {r.dueTime ? ` · ${r.dueTime}` : ''}
                    </span>
                    <Badge tone={categoryTone(r.category)}>{r.category}</Badge>
                    <Badge tone={priorityTone(r.priority)}>{r.priority}</Badge>
                    {r.recurrence !== 'none' && (
                      <Badge tone="neutral">
                        <Repeat className="w-3 h-3" /> {r.recurrence}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {!r.done && (
                  <button
                    type="button"
                    onClick={() => snoozeOneDay(r.id)}
                    className="paila-btn-secondary !py-1 !px-2.5 !text-[11px]"
                  >
                    +1 day
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => update('reminders', (prev) => prev.filter((x) => x.id !== r.id))}
                  className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#FBECE9] hover:text-[#B45646] cursor-pointer"
                  aria-label="Delete reminder"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Reminder">
        <form onSubmit={saveReminder} className="space-y-3.5">
          <div>
            <label className="paila-label">Title</label>
            <input className="paila-input" required placeholder="e.g., Send follow-up email" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Date</label>
              <input type="date" className="paila-input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Time</label>
              <input type="time" className="paila-input" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Category</label>
              <select className="paila-input" value={category} onChange={(e) => setCategory(e.target.value as Reminder['category'])}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="paila-label">Priority</label>
              <select className="paila-input" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
          <div>
            <label className="paila-label">Recurrence</label>
            <select className="paila-input" value={recurrence} onChange={(e) => setRecurrence(e.target.value as Reminder['recurrence'])}>
              <option value="none">One-time</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div>
            <label className="paila-label">Notes</label>
            <textarea className="paila-input min-h-[60px]" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">Save Reminder</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
