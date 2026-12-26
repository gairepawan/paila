import React, { useMemo, useState } from 'react';
import { BookText, Check, Copy, Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { JournalEntry } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import { Badge, EmptyState, Modal, SectionHeader } from '../components/UI';
import { formatShortDate, lastNDays, toISODate, uid } from '../utils/dates';
import { useClock } from '../hooks/useClock';

const MOODS = [
  { val: 1, label: 'Low' },
  { val: 2, label: 'Heavy' },
  { val: 3, label: 'Steady' },
  { val: 4, label: 'Good' },
  { val: 5, label: 'Grateful' },
];

export const JournalPage: React.FC = () => {
  const { state, update, notify } = usePaila();
  const { now, todayKey } = useClock();
  const [filterKind, setFilterKind] = useState<'all' | 'daily' | 'weekly'>('all');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const [kind, setKind] = useState<JournalEntry['kind']>('daily');
  const [date, setDate] = useState(toISODate());
  const [mood, setMood] = useState(4);
  const [gratitude, setGratitude] = useState('');
  const [win, setWin] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [content, setContent] = useState('');
  const [tagsText, setTagsText] = useState('');

  // Live 7-day weekly life summary
  const summary = useMemo(() => {
    const last7 = lastNDays(7, now);
    const habitChecks = state.habits.reduce(
      (sum, h) => sum + last7.filter((d) => h.completedDates.includes(d)).length,
      0
    );
    const workouts = state.workouts.filter((w) => last7.includes(w.date)).length;
    const musicMins = state.practiceSessions
      .filter((s) => last7.includes(s.date))
      .reduce((sum, s) => sum + s.minutes, 0);
    const jobsApplied = state.jobs.filter((j) => last7.includes(j.appliedDate)).length;
    const sleepLogs = state.healthLogs.filter((l) => last7.includes(l.date) && l.sleepHours > 0);
    const avgSleep = sleepLogs.length
      ? (sleepLogs.reduce((s, l) => s + l.sleepHours, 0) / sleepLogs.length).toFixed(1)
      : '—';
    const moodLogs = state.healthLogs.filter((l) => last7.includes(l.date) && l.mood > 0);
    const avgMood = moodLogs.length
      ? (moodLogs.reduce((s, l) => s + l.mood, 0) / moodLogs.length).toFixed(1)
      : '—';
    return { habitChecks, workouts, musicMins, jobsApplied, avgSleep, avgMood };
  }, [state, now]);

  const summaryText = `Paila Weekly Recap (${todayKey}): ${summary.habitChecks} habit checks · ${summary.workouts} workouts · ${summary.musicMins} min music · ${summary.jobsApplied} jobs applied · ${summary.avgSleep}h avg sleep · ${summary.avgMood}/5 avg mood.`;

  const openNew = (k: JournalEntry['kind']) => {
    setEditing(null);
    setKind(k);
    setDate(toISODate());
    setMood(4);
    setGratitude('');
    setWin('');
    setNextStep('');
    setContent('');
    setTagsText('');
    setModalOpen(true);
  };

  const openEdit = (entry: JournalEntry) => {
    setEditing(entry);
    setKind(entry.kind);
    setDate(entry.date);
    setMood(entry.mood);
    setGratitude(entry.gratitude);
    setWin(entry.win);
    setNextStep(entry.nextStep);
    setContent(entry.content);
    setTagsText(entry.tags.join(', '));
    setModalOpen(true);
  };

  const saveWeeklySnapshot = () => {
    setEditing(null);
    setKind('weekly');
    setDate(toISODate());
    setMood(4);
    setWin(`${summary.habitChecks} habit checks, ${summary.workouts} workouts, ${summary.musicMins}m music practiced.`);
    setGratitude('');
    setNextStep('');
    setContent(summaryText);
    setTagsText('weekly-review, recap');
    setModalOpen(true);
  };

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 1800);
      notify('Weekly recap copied');
    } catch {
      notify('Could not copy recap');
    }
  };

  const saveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !win.trim() && !gratitude.trim() && !nextStep.trim()) return;
    const tags = tagsText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (editing) {
      update('journalEntries', (prev) =>
        prev.map((entry) =>
          entry.id === editing.id
            ? { ...entry, date, kind, mood, gratitude: gratitude.trim(), win: win.trim(), nextStep: nextStep.trim(), content: content.trim(), tags }
            : entry
        )
      );
      notify('Entry updated');
    } else {
      update('journalEntries', (prev) => [
        {
          id: uid('jr'),
          date,
          kind,
          mood,
          gratitude: gratitude.trim(),
          win: win.trim(),
          nextStep: nextStep.trim(),
          content: content.trim(),
          tags,
        },
        ...prev,
      ]);
      notify(kind === 'weekly' ? 'Weekly review saved' : 'Reflection saved');
    }
    setEditing(null);
    setModalOpen(false);
  };

  const filtered = [...state.journalEntries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((entry) => filterKind === 'all' || entry.kind === filterKind)
    .filter((entry) => {
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        entry.content.toLowerCase().includes(q) ||
        entry.win.toLowerCase().includes(q) ||
        entry.gratitude.toLowerCase().includes(q) ||
        entry.nextStep.toLowerCase().includes(q) ||
        entry.tags.some((t) => t.includes(q))
      );
    });

  return (
    <div className="space-y-5 animate-fade-up">
      <SectionHeader
        overline="Pause & Reflect"
        title="Journal & Weekly Review"
        subtitle="Capture gratitude, small wins, and tomorrow’s single most meaningful step."
        action={
          <>
            <button type="button" onClick={() => openNew('weekly')} className="paila-btn-secondary">
              Weekly Review
            </button>
            <button type="button" onClick={() => openNew('daily')} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Daily Entry
            </button>
          </>
        }
      />

      {/* Live Weekly Life Recap Card */}
      <div className="rounded-2xl bg-[#2F5541] text-[#F8F7F2] p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#DCE6C1]">
              <Sparkles className="w-3.5 h-3.5" /> Last 7 Days Recap
            </div>
            <h2 className="text-lg font-bold mt-0.5">Weekly Life Summary</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copySummary()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-semibold cursor-pointer"
            >
              {copiedSummary ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedSummary ? 'Copied' : 'Copy Recap'}
            </button>
            <button
              type="button"
              onClick={saveWeeklySnapshot}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#DCE6C1] hover:bg-[#E7EED3] text-[#1E352B] text-xs font-semibold cursor-pointer"
            >
              Save as Review
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            ['Habits', summary.habitChecks],
            ['Workouts', summary.workouts],
            ['Music', `${summary.musicMins}m`],
            ['Jobs Applied', summary.jobsApplied],
            ['Avg Sleep', summary.avgSleep === '—' ? '—' : `${summary.avgSleep}h`],
            ['Avg Mood', summary.avgMood === '—' ? '—' : `${summary.avgMood}/5`],
          ].map(([label, val]) => (
            <div key={String(label)} className="rounded-xl bg-white/10 px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#DCE6C1] font-semibold">{label}</div>
              <div className="text-lg font-bold tabular-nums mt-0.5">{val}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex gap-2">
          {(['all', 'daily', 'weekly'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterKind(k)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize cursor-pointer ${
                filterKind === k ? 'bg-[#2F5541] text-[#F8F7F2]' : 'bg-[#F1EFE6] text-[#5A7263]'
              }`}
            >
              {k === 'all' ? 'All Entries' : k}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#8A978F] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className="paila-input !pl-9 !py-1.5 !text-xs"
            placeholder="Search reflections or tags..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookText className="w-6 h-6" />}
          title="No reflections yet"
          description="Take two quiet minutes to note today’s win and tomorrow’s next step."
          action={
            <button type="button" onClick={() => openNew('daily')} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Write first entry
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((entry) => {
            const moodLabel = MOODS.find((m) => m.val === entry.mood)?.label ?? 'Steady';
            return (
              <div key={entry.id} className="paila-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-[#1E352B]">{formatShortDate(entry.date)}</span>
                    <Badge tone={entry.kind === 'weekly' ? 'amber' : 'forest'}>
                      {entry.kind === 'weekly' ? 'Weekly Review' : 'Daily Reflection'}
                    </Badge>
                    <Badge tone="sage">Mood: {moodLabel} ({entry.mood}/5)</Badge>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(entry)}
                      className="p-1 text-[#8A978F] hover:text-[#1E352B] cursor-pointer"
                      aria-label="Edit entry"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const deleted = entry;
                        update('journalEntries', (prev) => prev.filter((x) => x.id !== entry.id));
                        notify('Journal entry deleted', () => {
                          update('journalEntries', (prev) =>
                            prev.some((x) => x.id === deleted.id) ? prev : [deleted, ...prev]
                          );
                        });
                      }}
                      className="p-1 text-[#8A978F] hover:text-[#B45646] cursor-pointer"
                      aria-label="Delete entry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {entry.gratitude && (
                    <div className="rounded-xl bg-[#F8F7F2] border border-[#ECEAE1] p-3">
                      <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#5A7263] mb-1">
                        Gratitude
                      </div>
                      <p className="text-xs text-[#1E352B] leading-relaxed">{entry.gratitude}</p>
                    </div>
                  )}
                  {entry.win && (
                    <div className="rounded-xl bg-[#EDF2E6] border border-[#DCE4D2] p-3">
                      <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#2F5541] mb-1">
                        Today’s Win
                      </div>
                      <p className="text-xs text-[#1E352B] leading-relaxed">{entry.win}</p>
                    </div>
                  )}
                  {entry.nextStep && (
                    <div className="rounded-xl bg-[#FBF2E4] border border-[#EFE0C7] p-3">
                      <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#9A6522] mb-1">
                        Next Small Step (पाइला)
                      </div>
                      <p className="text-xs text-[#1E352B] leading-relaxed">{entry.nextStep}</p>
                    </div>
                  )}
                </div>

                {entry.content && (
                  <p className="text-sm text-[#32453A] leading-relaxed whitespace-pre-wrap">{entry.content}</p>
                )}

                {entry.tags.length > 0 && (
                  <div className="flex gap-1.5 flex-wrap pt-1">
                    {entry.tags.map((t) => (
                      <span key={t} className="text-[11px] font-medium text-[#5A7263] bg-[#F1EFE6] px-2 py-0.5 rounded-md">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Reflection' : kind === 'weekly' ? 'Weekly Review' : 'Daily Reflection'}
        subtitle="हरेक पाइला, नयाँ सम्भावना। — Every step, a new possibility."
        maxWidth="max-w-xl"
      >
        <form onSubmit={saveEntry} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Entry Type</label>
              <select className="paila-input" value={kind} onChange={(e) => setKind(e.target.value as JournalEntry['kind'])}>
                <option value="daily">Daily Reflection</option>
                <option value="weekly">Weekly Review</option>
              </select>
            </div>
            <div>
              <label className="paila-label">Date</label>
              <input type="date" className="paila-input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="paila-label">Mood</label>
            <div className="flex gap-1.5 flex-wrap">
              {MOODS.map((m) => (
                <button
                  key={m.val}
                  type="button"
                  onClick={() => setMood(m.val)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border ${
                    mood === m.val
                      ? 'bg-[#2F5541] border-[#2F5541] text-white'
                      : 'bg-[#FCFBF7] border-[#E3E1D7] text-[#5A7263]'
                  }`}
                >
                  {m.val} · {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="paila-label">Gratitude</label>
            <input className="paila-input" placeholder="What are you grateful for?" value={gratitude} onChange={(e) => setGratitude(e.target.value)} />
          </div>
          <div>
            <label className="paila-label">{kind === 'weekly' ? 'Biggest Wins This Week' : "Today's Win"}</label>
            <input className="paila-input" placeholder="Even a small win counts" value={win} onChange={(e) => setWin(e.target.value)} />
          </div>
          <div>
            <label className="paila-label">{kind === 'weekly' ? "Next Week's Top Focus" : "Tomorrow's One Small Step"}</label>
            <input className="paila-input" placeholder="One clear, doable step" value={nextStep} onChange={(e) => setNextStep(e.target.value)} />
          </div>
          <div>
            <label className="paila-label">Thoughts & Reflection</label>
            <textarea className="paila-input min-h-[100px]" placeholder="Write freely..." value={content} onChange={(e) => setContent(e.target.value)} />
          </div>
          <div>
            <label className="paila-label">Tags (comma separated)</label>
            <input className="paila-input" placeholder="clarity, career, calm" value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">{editing ? 'Save Changes' : 'Save Entry'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
