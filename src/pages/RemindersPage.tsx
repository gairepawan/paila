import React, { useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Check,
  Clock,
  MessageSquare,
  MessageSquareOff,
  Pencil,
  Phone,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import { GoalCategory, Priority, Reminder } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import { Badge, EmptyState, Modal, SectionHeader, categoryTone, priorityTone } from '../components/UI';
import { formatShortDate, offsetDate, toISODate, uid } from '../utils/dates';
import { downloadReminderICS } from '../utils/ics';
import { useClock } from '../hooks/useClock';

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
  const { state, update, toggleReminder, notify } = usePaila();
  const { todayKey: today } = useClock();
  const [tab, setTab] = useState<'today' | 'upcoming' | 'overdue' | 'completed'>('today');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [phoneModalOpen, setPhoneModalOpen] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState(state.settings.phoneNumber ?? '');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Reminder['category']>('Personal');
  const [dueDate, setDueDate] = useState(toISODate());
  const [dueTime, setDueTime] = useState('09:00');
  const [priority, setPriority] = useState<Priority>('medium');
  const [recurrence, setRecurrence] = useState<Reminder['recurrence']>('none');
  const [notes, setNotes] = useState('');
  const [smsAlert, setSmsAlert] = useState(Boolean(state.settings.defaultSmsAlerts));

  const savedPhone = (state.settings.phoneNumber ?? '').trim();

  const buckets = {
    overdue: state.reminders.filter((r) => !r.done && r.dueDate < today),
    today: state.reminders.filter((r) => !r.done && r.dueDate === today),
    upcoming: state.reminders.filter((r) => !r.done && r.dueDate > today),
    completed: state.reminders.filter((r) => r.done),
  };

  const list = [...buckets[tab]].sort((a, b) => (a.dueDate + a.dueTime).localeCompare(b.dueDate + b.dueTime));
  const smsEnabledCount = state.reminders.filter((r) => !r.done && r.smsAlert).length;

  const openNewReminder = () => {
    setEditing(null);
    setTitle('');
    setCategory('Personal');
    setDueDate(tab === 'upcoming' ? offsetDate(1) : toISODate());
    setDueTime('09:00');
    setPriority('medium');
    setRecurrence('none');
    setNotes('');
    setSmsAlert(Boolean(state.settings.defaultSmsAlerts));
    setModalOpen(true);
  };

  const openEditReminder = (r: Reminder) => {
    setEditing(r);
    setTitle(r.title);
    setCategory(r.category);
    setDueDate(r.dueDate);
    setDueTime(r.dueTime);
    setPriority(r.priority);
    setRecurrence(r.recurrence);
    setNotes(r.notes);
    setSmsAlert(Boolean(r.smsAlert));
    setModalOpen(true);
  };

  const saveReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editing) {
      update('reminders', (prev) =>
        prev.map((r) =>
          r.id === editing.id
            ? { ...r, title: title.trim(), category, dueDate, dueTime, priority, recurrence, notes, smsAlert }
            : r
        )
      );
      notify('Reminder updated');
    } else {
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
          smsAlert,
        },
        ...prev,
      ]);
      if (smsAlert && !savedPhone) {
        notify('Reminder added — add your phone number to enable text alerts');
      } else {
        notify(smsAlert ? 'Reminder added with text alert ON' : 'Reminder added');
      }
    }
    setModalOpen(false);
  };

  const toggleSmsAlert = (id: string) => {
    const target = state.reminders.find((r) => r.id === id);
    const nextVal = !target?.smsAlert;
    update('reminders', (prev) => prev.map((r) => (r.id === id ? { ...r, smsAlert: nextVal } : r)));
    if (nextVal && !savedPhone) {
      setPhoneDraft('');
      setPhoneModalOpen(true);
      notify('Text alert turned ON — add your phone number');
    } else {
      notify(nextVal ? 'Text alert turned ON' : 'Text alert turned OFF');
    }
  };

  const savePhone = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phoneDraft.trim().replace(/[^0-9+\-() ]/g, '').slice(0, 24);
    update('settings', (s) => ({ ...s, phoneNumber: cleaned }));
    setPhoneModalOpen(false);
    notify(cleaned ? 'Phone number saved for text alerts' : 'Phone number cleared');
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
        subtitle="Checking off daily, weekly, or monthly reminders automatically schedules the next one."
        action={
          <button type="button" onClick={openNewReminder} className="paila-btn-primary">
            <Plus className="w-4 h-4" /> New Reminder
          </button>
        }
      />

      {/* Text Alerts (SMS) Status Strip */}
      <div className="paila-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF9F4]">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#EDF2E6] text-[#2F5541] flex items-center justify-center shrink-0">
            <Phone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-[#1E352B]">Text & Push Alerts</span>
              <Badge tone={savedPhone ? 'forest' : 'amber'}>
                {savedPhone || 'No phone saved'}
              </Badge>
              {state.settings.ntfyTopic && <Badge tone="water">ntfy ready</Badge>}
              {smsEnabledCount > 0 && <Badge tone="sage">{smsEnabledCount} active</Badge>}
            </div>
            <p className="text-xs text-[#5A7263] mt-0.5">
              Toggle alerts on any reminder below. Configure instant free push alerts (ntfy) or your phone number in Settings.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setPhoneDraft(savedPhone);
            setPhoneModalOpen(true);
          }}
          className="paila-btn-secondary !py-1.5 !px-3 !text-xs shrink-0"
        >
          {savedPhone ? 'Edit Number' : 'Add Phone Number'}
        </button>
      </div>

      {/* Even 2x2 grid on mobile, row on desktop */}
      <div className="grid grid-cols-2 sm:flex gap-2">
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
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-between sm:justify-center gap-2 transition-colors cursor-pointer ${
              tab === key
                ? 'bg-[#2F5541] text-[#F8F7F2]'
                : 'bg-[#F1EFE6] text-[#5A7263] hover:bg-[#E7E4D8]'
            }`}
          >
            <span>{label}</span>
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
            <button type="button" onClick={openNewReminder} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Add Reminder
            </button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {list.map((r) => {
            const smsOn = Boolean(r.smsAlert);
            return (
              <div key={r.id} className="paila-card p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleReminder(r.id)}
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
                        {r.dueTime
                          ? ` · ${(() => {
                              const [hh, mm] = r.dueTime.split(':').map(Number);
                              if (!Number.isFinite(hh) || !Number.isFinite(mm)) return r.dueTime;
                              if (state.settings.timeFormat === '24h') {
                                return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
                              }
                              const suffix = hh >= 12 ? 'PM' : 'AM';
                              const h12 = hh % 12 || 12;
                              return `${h12}:${String(mm).padStart(2, '0')} ${suffix}`;
                            })()}`
                          : ''}
                      </span>
                      <Badge tone={categoryTone(r.category)}>{r.category}</Badge>
                      <Badge tone={priorityTone(r.priority)}>{r.priority}</Badge>
                      {r.recurrence !== 'none' && (
                        <Badge tone="neutral">
                          <Repeat className="w-3 h-3" /> {r.recurrence}
                        </Badge>
                      )}
                      {smsOn && (
                        <Badge tone={savedPhone ? 'forest' : 'amber'}>
                          <MessageSquare className="w-3 h-3" />
                          {savedPhone ? 'Alert ON' : 'ON · needs phone'}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start flex-wrap">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={smsOn}
                    aria-label={`Toggle text alert for ${r.title}`}
                    onClick={() => toggleSmsAlert(r.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                      smsOn
                        ? 'bg-[#2F5541] border-[#2F5541] text-[#F8F7F2]'
                        : 'bg-[#F8F7F2] border-[#E3E1D7] text-[#5A7263] hover:border-[#2F5541]/40'
                    }`}
                  >
                    {smsOn ? <MessageSquare className="w-3.5 h-3.5" /> : <MessageSquareOff className="w-3.5 h-3.5" />}
                    <span>{smsOn ? 'SMS ON' : 'SMS OFF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadReminderICS(r);
                      notify('Calendar file (.ics) downloaded');
                    }}
                    className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#EDF2E6] hover:text-[#2F5541] cursor-pointer"
                    title="Add to Apple / Google Calendar (.ics)"
                    aria-label={`Export ${r.title} to calendar`}
                  >
                    <CalendarPlus className="w-4 h-4" />
                  </button>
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
                    onClick={() => openEditReminder(r)}
                    className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#F1EFE6] hover:text-[#1E352B] cursor-pointer"
                    aria-label="Edit reminder"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const deleted = r;
                      update('reminders', (prev) => prev.filter((x) => x.id !== r.id));
                      notify(`Deleted "${deleted.title}"`, () => {
                        update('reminders', (prev) =>
                          prev.some((x) => x.id === deleted.id) ? prev : [deleted, ...prev]
                        );
                      });
                    }}
                    className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#FBECE9] hover:text-[#B45646] cursor-pointer"
                    aria-label="Delete reminder"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New / Edit Reminder Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Reminder' : 'New Reminder'}
      >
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

          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF9F4] border border-[#E3E1D7]">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#1E352B] flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#2F5541]" /> Text alert (SMS)
              </div>
              <div className="text-[11px] text-[#5A7263] mt-0.5 truncate">
                {savedPhone ? `Alert target: ${savedPhone}` : 'Add your phone number in Reminders or Settings'}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={smsAlert}
              aria-label="Toggle text alert for this reminder"
              onClick={() => setSmsAlert((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                smsAlert ? 'bg-[#2F5541]' : 'bg-[#D5D3C7]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transform transition-transform mt-0.5 ${
                  smsAlert ? 'translate-x-5.5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <div>
            <label className="paila-label">Notes</label>
            <textarea className="paila-input min-h-[60px]" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">{editing ? 'Save Changes' : 'Save Reminder'}</button>
          </div>
        </form>
      </Modal>

      {/* Phone Number Modal */}
      <Modal
        open={phoneModalOpen}
        onClose={() => setPhoneModalOpen(false)}
        title="Phone Number for Text Alerts"
        subtitle="Include country code, e.g., +1 555 123 4567"
        maxWidth="max-w-sm"
      >
        <form onSubmit={savePhone} className="space-y-4">
          <div>
            <label className="paila-label">Mobile Number</label>
            <input
              type="tel"
              className="paila-input"
              placeholder="+1 555 123 4567"
              maxLength={24}
              value={phoneDraft}
              onChange={(e) => setPhoneDraft(e.target.value)}
            />
          </div>
          <p className="text-[11px] text-[#5A7263] leading-relaxed">
            Your number is stored privately in your account. For instant free push alerts right now, add an ntfy topic in Settings & Backup.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPhoneModalOpen(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">Save Number</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
