import React, { useState } from 'react';
import { Bell, Calendar, Check, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { Goal, GoalCategory, Priority } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import {
  Badge,
  EmptyState,
  Modal,
  ProgressBar,
  SectionHeader,
  categoryTone,
  priorityTone,
} from '../components/UI';
import { formatShortDate, offsetDate, toISODate, uid } from '../utils/dates';

const CATEGORIES: GoalCategory[] = ['Career', 'Health', 'Music', 'Learning', 'Finance', 'Personal'];

export const GoalsPage: React.FC = () => {
  const { state, update, addLinkedReminder, notify } = usePaila();
  const [filterCat, setFilterCat] = useState<'All' | GoalCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [newMilestoneText, setNewMilestoneText] = useState<Record<string, string>>({});

  // Form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>('Career');
  const [targetDate, setTargetDate] = useState(offsetDate(60));
  const [priority, setPriority] = useState<Priority>('medium');
  const [status, setStatus] = useState<Goal['status']>('active');
  const [notes, setNotes] = useState('');
  const [milestonesText, setMilestonesText] = useState('');

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setCategory('Personal');
    setTargetDate(offsetDate(60));
    setPriority('medium');
    setStatus('active');
    setNotes('');
    setMilestonesText('');
    setModalOpen(true);
  };

  const openEdit = (g: Goal) => {
    setEditing(g);
    setTitle(g.title);
    setCategory(g.category);
    setTargetDate(g.targetDate);
    setPriority(g.priority);
    setStatus(g.status);
    setNotes(g.notes);
    setMilestonesText(g.milestones.map((m) => m.title).join('\n'));
    setModalOpen(true);
  };

  const saveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const lines = milestonesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editing) {
      const existingByTitle = new Map(editing.milestones.map((m) => [m.title, m.done]));
      const milestones = lines.map((line) => ({
        id: uid('ms'),
        title: line,
        done: existingByTitle.get(line) ?? false,
      }));
      const progress = milestones.length
        ? Math.round((milestones.filter((m) => m.done).length / milestones.length) * 100)
        : editing.progress;
      update('goals', (prev) =>
        prev.map((g) =>
          g.id === editing.id
            ? { ...g, title: title.trim(), category, targetDate, priority, status, notes, milestones, progress }
            : g
        )
      );
      notify('Goal updated');
    } else {
      const milestones = lines.map((line) => ({ id: uid('ms'), title: line, done: false }));
      const next: Goal = {
        id: uid('goal'),
        title: title.trim(),
        category,
        targetDate,
        priority,
        status,
        notes,
        milestones,
        progress: 0,
        createdAt: toISODate(),
      };
      update('goals', (prev) => [next, ...prev]);
      notify('Goal added');
    }
    setModalOpen(false);
  };

  const deleteGoal = (id: string) => {
    const deleted = state.goals.find((g) => g.id === id);
    if (!deleted) return;
    update('goals', (prev) => prev.filter((g) => g.id !== id));
    notify(`Removed "${deleted.title}"`, () => {
      update('goals', (prev) => (prev.some((g) => g.id === deleted.id) ? prev : [deleted, ...prev]));
    });
  };

  const toggleMilestone = (goalId: string, msId: string) => {
    update('goals', (prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        const milestones = g.milestones.map((m) => (m.id === msId ? { ...m, done: !m.done } : m));
        const progress = milestones.length
          ? Math.round((milestones.filter((m) => m.done).length / milestones.length) * 100)
          : g.progress;
        return {
          ...g,
          milestones,
          progress,
          status: progress === 100 ? 'completed' : g.status === 'completed' ? 'active' : g.status,
        };
      })
    );
  };

  const addMilestoneInline = (goalId: string) => {
    const text = (newMilestoneText[goalId] ?? '').trim();
    if (!text) return;
    update('goals', (prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        const milestones = [...g.milestones, { id: uid('ms'), title: text, done: false }];
        const progress = Math.round((milestones.filter((m) => m.done).length / milestones.length) * 100);
        return { ...g, milestones, progress };
      })
    );
    setNewMilestoneText((p) => ({ ...p, [goalId]: '' }));
  };

  const filtered = state.goals.filter((g) => filterCat === 'All' || g.category === filterCat);

  return (
    <div className="animate-fade-up">
      <SectionHeader
        overline="Direction & Purpose"
        title="Personal Goals"
        subtitle="Break meaningful goals into quiet, achievable milestones."
        action={
          <button type="button" onClick={openNew} className="paila-btn-primary">
            <Plus className="w-4 h-4" /> New Goal
          </button>
        }
      />

      {/* Category Filters */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-5">
        {(['All', ...CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              filterCat === cat
                ? 'bg-[#2F5541] text-[#F8F7F2]'
                : 'bg-[#F1EFE6] text-[#5A7263] hover:bg-[#E7E4D8]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Target className="w-6 h-6" />}
          title="No goals in this view"
          description="Set one clear direction and break it down into small steps."
          action={
            <button type="button" onClick={openNew} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Add your first goal
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((goal) => (
            <div key={goal.id} className="paila-card p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge tone={categoryTone(goal.category)}>{goal.category}</Badge>
                    <Badge tone={priorityTone(goal.priority)}>{goal.priority} priority</Badge>
                    {goal.status === 'completed' && <Badge tone="forest">Completed</Badge>}
                    {goal.status === 'paused' && <Badge tone="neutral">Paused</Badge>}
                  </div>
                  <h3 className="text-base font-bold text-[#1E352B] leading-snug">{goal.title}</h3>
                  {goal.notes && <p className="text-xs text-[#5A7263] leading-relaxed">{goal.notes}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    title="Create synced reminder"
                    onClick={() =>
                      addLinkedReminder({
                        title: `Goal check-in: ${goal.title}`,
                        category: goal.category,
                        dueDate: goal.targetDate || toISODate(),
                        dueTime: '09:00',
                        priority: goal.priority,
                        recurrence: 'none',
                        notes: goal.notes,
                        smsAlert: Boolean(state.settings.defaultSmsAlerts),
                      })
                    }
                    className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#EDF2E6] hover:text-[#2F5541] cursor-pointer"
                    aria-label="Create reminder for goal"
                  >
                    <Bell className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(goal)}
                    className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#F1EFE6] hover:text-[#1E352B] cursor-pointer"
                    aria-label="Edit goal"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteGoal(goal.id)}
                    className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#FBECE9] hover:text-[#B45646] cursor-pointer"
                    aria-label="Delete goal"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 text-[#5A7263]">
                    <Calendar className="w-3.5 h-3.5" /> Target {formatShortDate(goal.targetDate)}
                  </span>
                  <span className="font-bold text-[#2F5541] tabular-nums">{goal.progress}%</span>
                </div>
                <ProgressBar value={goal.progress} />
              </div>

              {/* Milestones */}
              <div className="space-y-2 pt-2 border-t border-[#F0EEE6]">
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5A7263]">
                  Milestones ({goal.milestones.filter((m) => m.done).length}/{goal.milestones.length})
                </div>
                <div className="space-y-1.5">
                  {goal.milestones.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMilestone(goal.id, m.id)}
                      className="w-full flex items-center gap-2.5 text-left py-1 group cursor-pointer"
                    >
                      <span
                        className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          m.done
                            ? 'bg-[#2F5541] border-[#2F5541] text-white'
                            : 'border-[#C7C8BC] bg-[#FCFBF7] group-hover:border-[#2F5541]'
                        }`}
                      >
                        {m.done && <Check className="w-3 h-3 stroke-[2.8]" />}
                      </span>
                      <span className={`text-xs ${m.done ? 'line-through text-[#7A8A80]' : 'text-[#1E352B]'}`}>
                        {m.title}
                      </span>
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addMilestoneInline(goal.id);
                  }}
                  className="flex gap-2 pt-1"
                >
                  <input
                    className="paila-input !py-1.5 !text-xs"
                    placeholder="Add a milestone..."
                    value={newMilestoneText[goal.id] ?? ''}
                    onChange={(e) => setNewMilestoneText((p) => ({ ...p, [goal.id]: e.target.value }))}
                  />
                  <button type="submit" className="paila-btn-secondary !py-1.5 !px-3 !text-xs">
                    Add
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Goal' : 'New Personal Goal'}
        subtitle="Milestones automatically calculate your progress."
      >
        <form onSubmit={saveGoal} className="space-y-4">
          <div>
            <label className="paila-label">Goal Title</label>
            <input
              className="paila-input"
              required
              placeholder="e.g., Earn CompTIA Security+ certification"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Category</label>
              <select
                className="paila-input"
                value={category}
                onChange={(e) => setCategory(e.target.value as GoalCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="paila-label">Target Date</label>
              <input
                type="date"
                className="paila-input"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Priority</label>
              <select
                className="paila-input"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className="paila-label">Status</label>
              <select
                className="paila-input"
                value={status}
                onChange={(e) => setStatus(e.target.value as Goal['status'])}
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>
          <div>
            <label className="paila-label">Milestones (one per line)</label>
            <textarea
              className="paila-input min-h-[88px]"
              placeholder={'Finish domain 1–3 notes\nPass 3 practice exams\nSchedule exam date'}
              value={milestonesText}
              onChange={(e) => setMilestonesText(e.target.value)}
            />
          </div>
          <div>
            <label className="paila-label">Notes</label>
            <textarea
              className="paila-input min-h-[64px]"
              placeholder="Why does this matter to you?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="paila-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="paila-btn-primary">
              {editing ? 'Save Changes' : 'Create Goal'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
