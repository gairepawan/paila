import React, { useEffect, useState } from 'react';
import { Check, Clock, ExternalLink, GraduationCap, Pause, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { usePaila } from '../store/usePailaStore';
import { Badge, EmptyState, Modal, ProgressBar, SectionHeader } from '../components/UI';
import { formatShortDate, offsetDate, uid } from '../utils/dates';
import { useClock } from '../hooks/useClock';

export const LearningPage: React.FC = () => {
  const { state, update, notify } = usePaila();
  const { now, todayKey } = useClock();
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('');
  const [category, setCategory] = useState('Cybersecurity');
  const [targetDate, setTargetDate] = useState(() => offsetDate(60, now));
  const [resourceUrl, setResourceUrl] = useState('');
  const [modulesText, setModulesText] = useState('');
  const [notes, setNotes] = useState('');

  // Focus / Pomodoro timer
  const [focusPreset, setFocusPreset] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [elapsedFocusSec, setElapsedFocusSec] = useState(0);
  const [selectedTrackId, setSelectedTrackId] = useState('');

  const activeTrackId =
    selectedTrackId && state.learningTracks.some((t) => t.id === selectedTrackId)
      ? selectedTrackId
      : state.learningTracks[0]?.id ?? '';

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setElapsedFocusSec((e) => e + 1);
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          notify('Focus session complete! Log your hours below.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning, notify]);

  const setPreset = (mins: number) => {
    setFocusRunning(false);
    setFocusPreset(mins);
    setSecondsLeft(mins * 60);
    setElapsedFocusSec(0);
  };

  const logFocusToTrack = () => {
    if (!activeTrackId) return;
    const mins = Math.max(1, Math.round((elapsedFocusSec || (focusPreset * 60 - secondsLeft)) / 60));
    const hrs = Number((mins / 60).toFixed(2));
    update('learningTracks', (prev) =>
      prev.map((t) => (t.id === activeTrackId ? { ...t, hoursLogged: Number((t.hoursLogged + hrs).toFixed(2)) } : t))
    );
    notify(`Logged ${mins} min (${hrs}h) to study track`);
    setPreset(focusPreset);
  };

  useEffect(() => {
    if (!modalOpen) setTargetDate(offsetDate(60, now));
  }, [todayKey, modalOpen, now]);

  const addTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const modules = modulesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((t) => ({ id: uid('lm'), title: t, done: false }));
    update('learningTracks', (prev) => [
      {
        id: uid('lrn'),
        title: title.trim(),
        provider: provider.trim(),
        category: category.trim(),
        targetDate,
        hoursLogged: 0,
        resourceUrl: resourceUrl.trim(),
        modules,
        notes,
      },
      ...prev,
    ]);
    setTitle('');
    setProvider('');
    setResourceUrl('');
    setModulesText('');
    setNotes('');
    setModalOpen(false);
    notify('Learning track added');
  };

  const toggleModule = (trackId: string, modId: string) => {
    update('learningTracks', (prev) =>
      prev.map((t) =>
        t.id === trackId
          ? { ...t, modules: t.modules.map((m) => (m.id === modId ? { ...m, done: !m.done } : m)) }
          : t
      )
    );
  };

  const logHour = (trackId: string, hrs: number) => {
    update('learningTracks', (prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, hoursLogged: Number((t.hoursLogged + hrs).toFixed(2)) } : t))
    );
    notify(`+${hrs}h study time logged`);
  };

  const deleteTrack = (trackId: string) => {
    const deleted = state.learningTracks.find((t) => t.id === trackId);
    if (!deleted) return;
    update('learningTracks', (prev) => prev.filter((x) => x.id !== trackId));
    notify(`Deleted "${deleted.title}"`, () => {
      update('learningTracks', (prev) => (prev.some((x) => x.id === deleted.id) ? prev : [deleted, ...prev]));
    });
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeader
        overline="Skills & Certifications"
        title="Learning Tracks"
        subtitle="Stay sharp on cybersecurity, SQL, cloud, or any craft you’re building."
        action={
          <button type="button" onClick={() => setModalOpen(true)} className="paila-btn-primary">
            <Plus className="w-4 h-4" /> Add Track
          </button>
        }
      />

      {/* Calm Focus / Pomodoro Timer */}
      <div className="rounded-2xl bg-[#2F5541] text-[#F8F7F2] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#DCE6C1]">
            Focus / Pomodoro Timer
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-4xl font-bold tabular-nums tracking-tight">{mm}:{ss}</span>
            <div className="flex gap-1.5">
              {[25, 50, 5].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setPreset(mins)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                    focusPreset === mins ? 'bg-[#DCE6C1] text-[#1E352B]' : 'bg-white/15 text-[#F8F7F2]'
                  }`}
                >
                  {mins === 5 ? '5m Break' : `${mins}m`}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {state.learningTracks.length > 0 && (
            <select
              className="rounded-xl bg-white/12 border border-white/20 text-[#F8F7F2] text-xs px-3 py-2 outline-none"
              value={activeTrackId}
              onChange={(e) => setSelectedTrackId(e.target.value)}
            >
              {state.learningTracks.map((t) => (
                <option key={t.id} value={t.id} className="text-[#1E352B]">{t.title}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setFocusRunning((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DCE6C1] text-[#1E352B] text-xs font-bold hover:bg-[#E7EED3] cursor-pointer"
          >
            {focusRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {focusRunning ? 'Pause' : 'Start'}
          </button>
          <button
            type="button"
            onClick={() => setPreset(focusPreset)}
            className="p-2 rounded-xl bg-white/12 hover:bg-white/20 text-[#F8F7F2] cursor-pointer"
            aria-label="Reset focus timer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          {state.learningTracks.length > 0 && (elapsedFocusSec >= 60 || secondsLeft === 0) && (
            <button
              type="button"
              onClick={logFocusToTrack}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> Log to Track
            </button>
          )}
        </div>
      </div>

      {state.learningTracks.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="w-6 h-6" />}
          title="No learning tracks yet"
          description="Add a certification, course, or self-study roadmap to keep steady momentum."
          action={
            <button type="button" onClick={() => setModalOpen(true)} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Add First Track
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {state.learningTracks.map((t) => {
            const doneCount = t.modules.filter((m) => m.done).length;
            const pct = t.modules.length ? Math.round((doneCount / t.modules.length) * 100) : 0;
            return (
              <div key={t.id} className="paila-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge tone="water">{t.category}</Badge>
                      <span className="text-[11px] text-[#5A7263]">
                        Target {formatShortDate(t.targetDate)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#1E352B] mt-2">{t.title}</h3>
                    {t.provider && <div className="text-xs text-[#5A7263]">{t.provider}</div>}
                  </div>
                  <div className="flex items-center gap-1">
                    {t.resourceUrl && (
                      <a
                        href={t.resourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#F1EFE6]"
                        aria-label="Open resource"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteTrack(t.id)}
                      className="p-1.5 rounded-lg text-[#8A978F] hover:text-[#B45646] cursor-pointer"
                      aria-label="Delete track"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 text-[#5A7263]">
                      <Clock className="w-3.5 h-3.5" /> {t.hoursLogged} hrs logged
                    </span>
                    <span className="font-bold text-[#436C85] tabular-nums">
                      {doneCount}/{t.modules.length} ({pct}%)
                    </span>
                  </div>
                  <ProgressBar value={pct} color="#436C85" />
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[#F0EEE6]">
                  {t.modules.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleModule(t.id, m.id)}
                      className="w-full flex items-center gap-2.5 text-left py-1 cursor-pointer group"
                    >
                      <span
                        className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 ${
                          m.done
                            ? 'bg-[#436C85] border-[#436C85] text-white'
                            : 'border-[#C7C8BC] bg-[#FCFBF7] group-hover:border-[#436C85]'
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

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F0EEE6]">
                  <span className="text-[11px] text-[#6B7E72] truncate">{t.notes}</span>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => logHour(t.id, 0.5)}
                      className="paila-btn-secondary !py-1 !px-2.5 !text-[11px]"
                    >
                      +30m
                    </button>
                    <button
                      type="button"
                      onClick={() => logHour(t.id, 1)}
                      className="paila-btn-primary !py-1 !px-2.5 !text-[11px]"
                    >
                      +1h
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Learning Track">
        <form onSubmit={addTrack} className="space-y-3.5">
          <div>
            <label className="paila-label">Title</label>
            <input className="paila-input" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Provider</label>
              <input className="paila-input" placeholder="CompTIA, Coursera..." value={provider} onChange={(e) => setProvider(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Category</label>
              <input className="paila-input" value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Target Date</label>
              <input type="date" className="paila-input" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Resource URL</label>
              <input type="url" className="paila-input" value={resourceUrl} onChange={(e) => setResourceUrl(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="paila-label">Modules / Syllabus (one per line)</label>
            <textarea className="paila-textarea" value={modulesText} onChange={(e) => setModulesText(e.target.value)} />
          </div>
          <div>
            <label className="paila-label">Notes</label>
            <input className="paila-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">Create Track</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
