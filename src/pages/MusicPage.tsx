import React, { useEffect, useState } from 'react';
import { Music, Pause, Pencil, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip, CartesianGrid } from 'recharts';
import { MusicPiece } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import { Badge, EmptyState, Modal, ProgressBar, SectionHeader } from '../components/UI';
import { formatShortDate, formatWeekdayShort, lastNDays, toISODate, uid } from '../utils/dates';
import { useClock } from '../hooks/useClock';

export const MusicPage: React.FC = () => {
  const { state, update, notify } = usePaila();
  const { now } = useClock();

  // Practice Timer
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [timerInstrument, setTimerInstrument] = useState('Acoustic Guitar');
  const [timerFocus, setTimerFocus] = useState('Lesson review & slow tempo');

  // Add / edit piece modal
  const [pieceModal, setPieceModal] = useState(false);
  const [editingPiece, setEditingPiece] = useState<MusicPiece | null>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [instrument, setInstrument] = useState('Acoustic Guitar');
  const [level, setLevel] = useState<MusicPiece['level']>('Intermediate');
  const [currentBpm, setCurrentBpm] = useState(72);
  const [targetBpm, setTargetBpm] = useState(100);
  const [lessonNotes, setLessonNotes] = useState('');

  // Manual log modal
  const [sessionModal, setSessionModal] = useState(false);
  const [sMinutes, setSMinutes] = useState(25);
  const [sFocus, setSFocus] = useState('');
  const [sDate, setSDate] = useState(toISODate());

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const formattedTimer = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  const logTimerSession = () => {
    const mins = Math.max(1, Math.round(seconds / 60));
    update('practiceSessions', (prev) => [
      {
        id: uid('ps'),
        date: toISODate(),
        instrument: timerInstrument,
        minutes: mins,
        focus: timerFocus.trim() || 'Focused practice',
      },
      ...prev,
    ]);
    setRunning(false);
    setSeconds(0);
    notify(`Logged ${mins} min of practice`);
  };

  const openEditPiece = (p: MusicPiece) => {
    setEditingPiece(p);
    setTitle(p.title);
    setArtist(p.artist);
    setInstrument(p.instrument);
    setLevel(p.level);
    setCurrentBpm(p.currentBpm);
    setTargetBpm(p.targetBpm);
    setLessonNotes(p.lessonNotes);
    setPieceModal(true);
  };

  const savePiece = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingPiece) {
      update('musicPieces', (prev) =>
        prev.map((p) =>
          p.id === editingPiece.id
            ? {
                ...p,
                title: title.trim(),
                artist: artist.trim() || 'Lesson Study',
                instrument,
                level,
                currentBpm: Number(currentBpm) || 60,
                targetBpm: Number(targetBpm) || 100,
                lessonNotes,
              }
            : p
        )
      );
      notify('Piece updated');
    } else {
      update('musicPieces', (prev) => [
        {
          id: uid('mus'),
          title: title.trim(),
          artist: artist.trim() || 'Lesson Study',
          instrument,
          level,
          progress: 10,
          currentBpm: Number(currentBpm) || 60,
          targetBpm: Number(targetBpm) || 100,
          status: 'learning',
          lessonNotes,
        },
        ...prev,
      ]);
      notify('Piece added to repertoire');
    }
    setPieceModal(false);
    setEditingPiece(null);
    setTitle('');
    setArtist('');
    setLessonNotes('');
  };

  const adjustPieceProgress = (id: string, delta: number) => {
    update('musicPieces', (prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const progress = Math.max(0, Math.min(100, p.progress + delta));
        const status: MusicPiece['status'] = progress >= 100 ? 'mastered' : progress >= 75 ? 'polishing' : 'learning';
        return { ...p, progress, status };
      })
    );
  };

  const saveManualSession = (e: React.FormEvent) => {
    e.preventDefault();
    update('practiceSessions', (prev) => [
      {
        id: uid('ps'),
        date: sDate,
        instrument: timerInstrument,
        minutes: Math.max(1, Number(sMinutes) || 15),
        focus: sFocus.trim() || 'Practice session',
      },
      ...prev,
    ]);
    setSessionModal(false);
    setSFocus('');
    notify('Practice session logged');
  };

  const last7 = lastNDays(7, now);
  const weekMinutes = state.practiceSessions
    .filter((s) => last7.includes(s.date))
    .reduce((sum, s) => sum + s.minutes, 0);

  const chartData = last7.map((iso) => ({
    day: formatWeekdayShort(iso),
    minutes: state.practiceSessions
      .filter((s) => s.date === iso)
      .reduce((sum, s) => sum + s.minutes, 0),
  }));

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeader
        overline="Rhythm & Craft"
        title="Music Lessons"
        subtitle="Track songs, lesson notes, BPM tempo targets, and daily practice minutes."
        action={
          <>
            <button type="button" onClick={() => setSessionModal(true)} className="paila-btn-secondary">
              <Plus className="w-4 h-4" /> Log Session
            </button>
            <button type="button" onClick={() => setPieceModal(true)} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Add Piece
            </button>
          </>
        }
      />

      {/* Timer + Weekly Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl p-5 bg-[#2F5541] text-[#F8F7F2] border border-[#244232] shadow-sm flex flex-col justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#DCE6C1]">
              Practice Timer
            </div>
            <div className="text-4xl font-bold tracking-tight tabular-nums mt-2">{formattedTimer}</div>
            <input
              className="mt-3 w-full rounded-lg bg-white/10 border border-white/15 px-3 py-1.5 text-xs text-white placeholder:text-white/60 outline-none"
              placeholder="What are you focusing on?"
              value={timerFocus}
              onChange={(e) => setTimerFocus(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#DCE6C1] text-[#1E352B] text-xs font-bold hover:bg-[#E7EED3] cursor-pointer"
            >
              {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {running ? 'Pause' : seconds > 0 ? 'Resume' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSeconds(0);
              }}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              aria-label="Reset timer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            {seconds >= 10 && (
              <button
                type="button"
                onClick={logTimerSession}
                className="px-3 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
            )}
          </div>
        </div>

        <div className="paila-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold text-[#1E352B]">Weekly Practice</h2>
              <p className="text-xs text-[#5A7263]">
                {weekMinutes} min logged of {state.settings.weeklyMusicMinutesTarget} min target
              </p>
            </div>
            <Badge tone="amber">
              {Math.min(100, Math.round((weekMinutes / Math.max(1, state.settings.weeklyMusicMinutesTarget)) * 100))}%
            </Badge>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE1" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#5A7263' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F1EFE6' }}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E3E1D7', fontSize: '12px' }}
                />
                <Bar dataKey="minutes" name="Minutes" fill="#B97C32" radius={[8, 8, 2, 2]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Repertoire */}
      <div>
        <h2 className="text-base font-bold text-[#1E352B] mb-3">Repertoire & Lesson Pieces</h2>
        {state.musicPieces.length === 0 ? (
          <EmptyState
            icon={<Music className="w-6 h-6" />}
            title="No songs or exercises yet"
            description="Add a song, chord drill, or scale exercise from your music lessons."
            action={
              <button type="button" onClick={() => setPieceModal(true)} className="paila-btn-primary">
                <Plus className="w-4 h-4" /> Add Piece
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.musicPieces.map((p) => (
              <div key={p.id} className="paila-card p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex gap-1.5 flex-wrap">
                      <Badge tone={p.status === 'mastered' ? 'forest' : p.status === 'polishing' ? 'amber' : 'neutral'}>
                        {p.status}
                      </Badge>
                      <Badge tone="sage">{p.level}</Badge>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditPiece(p)}
                        className="p-1 text-[#8A978F] hover:text-[#1E352B] cursor-pointer"
                        aria-label="Edit piece"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const deleted = p;
                          update('musicPieces', (prev) => prev.filter((x) => x.id !== p.id));
                          notify(`Deleted "${deleted.title}"`, () => {
                            update('musicPieces', (prev) =>
                              prev.some((x) => x.id === deleted.id) ? prev : [deleted, ...prev]
                            );
                          });
                        }}
                        className="p-1 text-[#8A978F] hover:text-[#B45646] cursor-pointer"
                        aria-label="Delete piece"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-[#1E352B] mt-2">{p.title}</h3>
                  <div className="text-xs text-[#5A7263]">
                    {p.artist} · {p.instrument}
                  </div>
                  <div className="text-xs font-medium text-[#9A6522] mt-1.5 tabular-nums">
                    Tempo: {p.currentBpm} / {p.targetBpm} BPM
                  </div>
                  {p.lessonNotes && (
                    <p className="text-xs text-[#5A7263] mt-2 leading-relaxed bg-[#F8F7F2] rounded-xl p-2.5 border border-[#ECEAE1]">
                      {p.lessonNotes}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5A7263]">Mastery</span>
                    <span className="font-bold text-[#1E352B] tabular-nums">{p.progress}%</span>
                  </div>
                  <ProgressBar value={p.progress} color="#B97C32" />
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => adjustPieceProgress(p.id, -5)}
                      className="paila-btn-secondary !py-1 !px-2.5 !text-xs flex-1"
                    >
                      −5%
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustPieceProgress(p.id, 10)}
                      className="paila-btn-primary !py-1 !px-2.5 !text-xs flex-1"
                    >
                      +10%
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Sessions */}
      {state.practiceSessions.length > 0 && (
        <div className="paila-card p-5">
          <h2 className="text-base font-bold text-[#1E352B] mb-3">Recent Practice Log</h2>
          <div className="divide-y divide-[#F0EEE6]">
            {[...state.practiceSessions]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 6)
              .map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#1E352B]">{s.focus}</div>
                    <div className="text-xs text-[#5A7263]">
                      {s.instrument} · {formatShortDate(s.date)}
                    </div>
                  </div>
                  <Badge tone="amber">{s.minutes} min</Badge>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Add Piece Modal */}
      <Modal
        open={pieceModal}
        onClose={() => {
          setPieceModal(false);
          setEditingPiece(null);
        }}
        title={editingPiece ? 'Edit Music Piece' : 'Add Music Piece'}
      >
        <form onSubmit={savePiece} className="space-y-3.5">
          <div>
            <label className="paila-label">Song / Exercise Title</label>
            <input className="paila-input" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Artist / Source</label>
              <input className="paila-input" value={artist} onChange={(e) => setArtist(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Instrument</label>
              <input className="paila-input" value={instrument} onChange={(e) => setInstrument(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Current BPM</label>
              <input type="number" className="paila-input" value={currentBpm} onChange={(e) => setCurrentBpm(Number(e.target.value))} />
            </div>
            <div>
              <label className="paila-label">Target BPM</label>
              <input type="number" className="paila-input" value={targetBpm} onChange={(e) => setTargetBpm(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label className="paila-label">Level</label>
            <select className="paila-input" value={level} onChange={(e) => setLevel(e.target.value as MusicPiece['level'])}>
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
            </select>
          </div>
          <div>
            <label className="paila-label">Lesson Notes</label>
            <textarea className="paila-input min-h-[70px]" value={lessonNotes} onChange={(e) => setLessonNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPieceModal(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">Add Piece</button>
          </div>
        </form>
      </Modal>

      {/* Log Session Modal */}
      <Modal open={sessionModal} onClose={() => setSessionModal(false)} title="Log Practice Session">
        <form onSubmit={saveManualSession} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Date</label>
              <input type="date" className="paila-input" value={sDate} onChange={(e) => setSDate(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Minutes</label>
              <input type="number" min={1} className="paila-input" value={sMinutes} onChange={(e) => setSMinutes(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label className="paila-label">Instrument</label>
            <input className="paila-input" value={timerInstrument} onChange={(e) => setTimerInstrument(e.target.value)} />
          </div>
          <div>
            <label className="paila-label">Focus Area</label>
            <input
              className="paila-input"
              required
              placeholder="e.g., Chord changes & metronome"
              value={sFocus}
              onChange={(e) => setSFocus(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSessionModal(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">Log Session</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
