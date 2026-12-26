import React, { useEffect, useState } from 'react';
import { Check, Clock, ExternalLink, GraduationCap, Plus, Trash2 } from 'lucide-react';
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
      prev.map((t) => (t.id === trackId ? { ...t, hoursLogged: Number((t.hoursLogged + hrs).toFixed(1)) } : t))
    );
    notify(`+${hrs}h study time logged`);
  };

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
                      onClick={() => update('learningTracks', (prev) => prev.filter((x) => x.id !== t.id))}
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
            <input className="paila-input" required placeholder="e.g., CompTIA Security+" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Provider</label>
              <input className="paila-input" placeholder="Coursera / Docs" value={provider} onChange={(e) => setProvider(e.target.value)} />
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
              <input className="paila-input" placeholder="https://..." value={resourceUrl} onChange={(e) => setResourceUrl(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="paila-label">Modules / Syllabus (one per line)</label>
            <textarea className="paila-input min-h-[88px]" value={modulesText} onChange={(e) => setModulesText(e.target.value)} />
          </div>
          <div>
            <label className="paila-label">Notes</label>
            <input className="paila-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">Add Track</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
