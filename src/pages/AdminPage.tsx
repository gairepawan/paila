import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
} from 'firebase/firestore';
import {
  Activity,
  Check,
  Copy,
  Download,
  Eye,
  Layers,
  MailCheck,
  Megaphone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ADMIN_EMAIL,
  db,
  handleFirestoreError,
  isAdminEmail,
  isAdminUser,
  OperationType,
} from '../firebase';
import { Announcement, PailaState } from '../types/paila';
import { getSyncedNow } from '../utils/dates';
import { usePaila } from '../store/usePailaStore';
import { Badge, Modal, SectionHeader, StatCard } from '../components/UI';

interface WorkspaceRecord extends Partial<PailaState> {
  id: string;
  ownerId?: string;
  updatedAt?: string;
}

const MODULE_FIELDS: { key: keyof PailaState; label: string }[] = [
  { key: 'goals', label: 'Goals' },
  { key: 'habits', label: 'Habits' },
  { key: 'workouts', label: 'Workouts' },
  { key: 'jobs', label: 'Jobs' },
  { key: 'leads', label: 'Leads' },
  { key: 'musicPieces', label: 'Music' },
  { key: 'practiceSessions', label: 'Practice' },
  { key: 'learningTracks', label: 'Learning' },
  { key: 'healthLogs', label: 'Health' },
  { key: 'savingsGoals', label: 'Savings' },
  { key: 'transactions', label: 'Ledger' },
  { key: 'books', label: 'Books' },
  { key: 'journalEntries', label: 'Journal' },
  { key: 'reminders', label: 'Reminders' },
];

function arrLen(rec: WorkspaceRecord, key: keyof PailaState): number {
  const val = rec[key];
  return Array.isArray(val) ? val.length : 0;
}

function totalItems(rec: WorkspaceRecord): number {
  return MODULE_FIELDS.reduce((sum, f) => sum + arrLen(rec, f.key), 0);
}

function formatRelative(iso?: string): string {
  if (!iso) return '—';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '—';
  const diffMin = Math.floor((getSyncedNow().getTime() - t) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(t).toLocaleDateString();
}

export const AdminPage: React.FC = () => {
  const { user, announcement, saveAnnouncement, openAuthModal, sendVerificationEmail, refreshAuthUser, notify } = usePaila();
  const [records, setRecords] = useState<WorkspaceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<WorkspaceRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [annMessage, setAnnMessage] = useState(announcement?.message ?? '');
  const [annTone, setAnnTone] = useState<Announcement['tone']>(announcement?.tone ?? 'sage');
  const [annActive, setAnnActive] = useState(Boolean(announcement?.active));
  const [savingAnn, setSavingAnn] = useState(false);

  useEffect(() => {
    setAnnMessage(announcement?.message ?? '');
    setAnnTone(announcement?.tone ?? 'sage');
    setAnnActive(Boolean(announcement?.active));
  }, [announcement?.updatedAt]);

  const authorized = isAdminUser(user);
  const pendingVerify = isAdminEmail(user) && !authorized;

  const loadWorkspaces = useCallback(async () => {
    if (!authorized) return;
    setLoading(true);
    setError(null);
    try {
      const snap = await getDocs(collection(db, 'pailaWorkspaces'));
      const list: WorkspaceRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Partial<PailaState> & { ownerId?: string; updatedAt?: string }),
      }));
      list.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
      setRecords(list);
    } catch (err) {
      setError('Could not load workspaces. Make sure your email is verified and rules are up to date.');
      try {
        handleFirestoreError(err, OperationType.LIST, 'pailaWorkspaces');
      } catch {
        // Error already logged cleanly
      }
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => {
    if (authorized) {
      void loadWorkspaces();
    } else {
      setRecords([]);
    }
  }, [authorized, loadWorkspaces]);

  const stats = useMemo(() => {
    const now = getSyncedNow().getTime();
    const active24h = records.filter((r) => {
      const t = r.updatedAt ? Date.parse(r.updatedAt) : NaN;
      return !Number.isNaN(t) && now - t <= 86400000;
    }).length;
    const active7d = records.filter((r) => {
      const t = r.updatedAt ? Date.parse(r.updatedAt) : NaN;
      return !Number.isNaN(t) && now - t <= 7 * 86400000;
    }).length;
    const allItems = records.reduce((s, r) => s + totalItems(r), 0);
    const byModule = MODULE_FIELDS.map((f) => ({
      name: f.label,
      count: records.reduce((s, r) => s + arrLen(r, f.key), 0),
    }));
    return { active24h, active7d, allItems, byModule };
  }, [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        (r.ownerId ?? '').toLowerCase().includes(q) ||
        (r.settings?.name ?? '').toLowerCase().includes(q)
    );
  }, [records, query]);

  const copyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      notify('Could not copy ID');
    }
  };

  const deleteWorkspace = async (rec: WorkspaceRecord) => {
    const label = rec.settings?.name || rec.id.slice(0, 8);
    if (!window.confirm(`Permanently delete workspace "${label}" (${rec.id})? This cannot be undone.`)) {
      return;
    }
    try {
      await deleteDoc(doc(db, 'pailaWorkspaces', rec.id));
      setRecords((prev) => prev.filter((r) => r.id !== rec.id));
      if (selected?.id === rec.id) setSelected(null);
      notify(`Deleted workspace "${label}"`);
    } catch (err) {
      notify('Failed to delete workspace');
      try {
        handleFirestoreError(err, OperationType.DELETE, `pailaWorkspaces/${rec.id}`);
      } catch {
        // Logged
      }
    }
  };

  const exportSnapshot = () => {
    const nowIso = getSyncedNow().toISOString();
    const payload = {
      exportedAt: nowIso,
      workspaceCount: records.length,
      workspaces: records,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paila-admin-snapshot-${nowIso.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Admin snapshot exported');
  };

  // Gate 1: Signed out or non-admin email
  if (!user || !isAdminEmail(user)) {
    return (
      <div className="max-w-lg mx-auto py-12 animate-fade-up">
        <div className="paila-card p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FBECE9] text-[#A24637] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#1E352B]">Owner Access Only</h1>
          <p className="text-sm text-[#5A7263]">
            This Admin Portal is locked to the Paila owner account.
          </p>
          {!user && (
            <button
              type="button"
              onClick={() => openAuthModal('signin')}
              className="paila-btn-primary"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    );
  }

  // Gate 2: Owner email signed in, awaiting email verification
  if (pendingVerify) {
    return (
      <div className="max-w-lg mx-auto py-12 animate-fade-up">
        <div className="paila-card p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FBF2E4] text-[#9A6522] flex items-center justify-center mx-auto">
            <MailCheck className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#1E352B]">Verify Your Email to Unlock Admin</h1>
          <p className="text-sm text-[#5A7263]">
            You&apos;re signed in as <span className="font-semibold text-[#1E352B]">{user.email}</span>. For
            security, admin access stays locked until your email address is verified.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <button
              type="button"
              disabled={verifying}
              onClick={async () => {
                setVerifying(true);
                await sendVerificationEmail();
                setVerifying(false);
              }}
              className="paila-btn-primary disabled:opacity-60"
            >
              Send Verification Email
            </button>
            <button
              type="button"
              disabled={verifying}
              onClick={async () => {
                setVerifying(true);
                const verified = await refreshAuthUser();
                setVerifying(false);
                if (verified) notify('Email verified — Admin unlocked!');
                else notify('Not verified yet — click the link in your inbox first');
              }}
              className="paila-btn-secondary disabled:opacity-60"
            >
              <RefreshCw className="w-4 h-4" /> I&apos;ve Verified
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeader
        overline="Owner Console · Private"
        title="Admin Portal"
        subtitle={`Signed in as ${ADMIN_EMAIL}. Monitor workspaces, activity, and module usage across Paila.`}
        action={
          <>
            <button
              type="button"
              onClick={() => void loadWorkspaces()}
              disabled={loading}
              className="paila-btn-secondary"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={exportSnapshot}
              disabled={records.length === 0}
              className="paila-btn-primary disabled:opacity-50"
            >
              <Download className="w-4 h-4" /> Export Snapshot
            </button>
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#FBECE9] border border-[#ECCDC7] text-[#8F3D30] text-xs font-medium"
        >
          {error}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="Total Workspaces"
          value={records.length}
          sublabel="registered accounts"
          icon={<Users className="w-4 h-4" />}
          accent="forest"
        />
        <StatCard
          label="Active (24h)"
          value={stats.active24h}
          sublabel="updated today"
          icon={<Activity className="w-4 h-4" />}
          accent="sage"
        />
        <StatCard
          label="Active (7 Days)"
          value={stats.active7d}
          sublabel="returning this week"
          icon={<ShieldCheck className="w-4 h-4" />}
          accent="amber"
        />
        <StatCard
          label="Total Records"
          value={stats.allItems.toLocaleString()}
          sublabel="across all modules"
          icon={<Layers className="w-4 h-4" />}
          accent="water"
        />
      </div>

      {/* Announcement Banner Editor */}
      <div className="paila-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#2F5541]" />
            <h2 className="text-base font-bold text-[#1E352B]">Announcement Banner</h2>
          </div>
          <Badge tone={annActive && annMessage.trim() ? 'forest' : 'neutral'}>
            {annActive && annMessage.trim() ? 'Live' : 'Hidden'}
          </Badge>
        </div>
        <p className="text-xs text-[#5A7263]">
          Post a short dismissible notice shown to signed-in users at the top of Paila.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            className="paila-input flex-1"
            maxLength={280}
            placeholder="e.g., Dark Mode and offline support are now live!"
            value={annMessage}
            onChange={(e) => setAnnMessage(e.target.value)}
          />
          <select
            className="paila-input sm:w-32"
            value={annTone}
            onChange={(e) => setAnnTone(e.target.value as Announcement['tone'])}
          >
            <option value="sage">Calm Green</option>
            <option value="info">Soft Blue</option>
            <option value="amber">Warm Amber</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E352B] cursor-pointer">
            <input
              type="checkbox"
              checked={annActive}
              onChange={(e) => setAnnActive(e.target.checked)}
              className="accent-[#2F5541] w-4 h-4"
            />
            Show banner to all signed-in users
          </label>
          <button
            type="button"
            disabled={savingAnn}
            onClick={async () => {
              setSavingAnn(true);
              await saveAnnouncement({ message: annMessage, tone: annTone, active: annActive });
              setSavingAnn(false);
            }}
            className="paila-btn-primary !py-1.5 !px-3.5 !text-xs disabled:opacity-60"
          >
            {savingAnn ? 'Saving...' : 'Save Announcement'}
          </button>
        </div>
      </div>

      {/* Module Usage Chart */}
      <div className="paila-card p-5">
        <h2 className="text-base font-bold text-[#1E352B]">Records by Module</h2>
        <p className="text-xs text-[#5A7263] mb-4">Aggregate item counts across all Paila workspaces</p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.byModule} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE1" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5A7263' }} axisLine={false} tickLine={false} interval={0} angle={-20} textAnchor="end" height={48} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#5A7263' }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ fill: '#F1EFE6' }}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E3E1D7',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="count" name="Items" fill="#2F5541" radius={[6, 6, 2, 2]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Workspaces Table */}
      <div className="paila-card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#ECEAE1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1E352B]">Workspaces ({filtered.length})</h2>
            <p className="text-xs text-[#5A7263]">Inspect summary counts or remove test workspaces.</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#8A978F] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className="paila-input !pl-9 !py-1.5 !text-xs"
              placeholder="Search by name or UID..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#ECEAE1] text-[11px] uppercase tracking-[0.08em] text-[#5A7263] bg-[#FAF9F4]">
                <th className="py-3 px-4">User / Name</th>
                <th className="py-3 px-4">Workspace UID</th>
                <th className="py-3 px-4">Last Active</th>
                <th className="py-3 px-4">Key Counts</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEE6] text-sm">
              {loading && records.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[#6B7E72]">
                    Loading workspaces...
                  </td>
                </tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[#6B7E72]">
                    No workspaces match your filter.
                  </td>
                </tr>
              )}
              {filtered.map((rec) => {
                const isSelf = rec.id === user.uid;
                return (
                  <tr key={rec.id} className="hover:bg-[#FAF9F5]">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#1E352B]">
                          {rec.settings?.name || 'Unnamed'}
                        </span>
                        {isSelf && <Badge tone="forest">You</Badge>}
                      </div>
                      <div className="text-[11px] text-[#6B7E72] tabular-nums">
                        {totalItems(rec)} total records
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => void copyId(rec.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-mono text-[#5A7263] hover:text-[#1E352B] cursor-pointer"
                        title="Copy full UID"
                      >
                        {rec.id.slice(0, 12)}…
                        {copiedId === rec.id ? (
                          <Check className="w-3.5 h-3.5 text-[#2F5541]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5A7263]">
                      <div>{formatRelative(rec.updatedAt)}</div>
                      {rec.updatedAt && (
                        <div className="text-[10px] text-[#8A978F]">
                          {new Date(rec.updatedAt).toLocaleDateString()}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone="forest">{arrLen(rec, 'goals')} goals</Badge>
                        <Badge tone="sage">{arrLen(rec, 'habits')} habits</Badge>
                        <Badge tone="amber">{arrLen(rec, 'workouts')} gym</Badge>
                        <Badge tone="water">{arrLen(rec, 'jobs')} jobs</Badge>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelected(rec)}
                        className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#F1EFE6] hover:text-[#1E352B] cursor-pointer"
                        aria-label="Inspect workspace"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteWorkspace(rec)}
                        className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#FBECE9] hover:text-[#B45646] cursor-pointer"
                        aria-label="Delete workspace"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Workspace Summary Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.settings?.name ? `${selected.settings.name}’s Workspace` : 'Workspace Summary'}
        subtitle={selected ? `UID: ${selected.id}` : undefined}
        maxWidth="max-w-lg"
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {MODULE_FIELDS.map((f) => (
                <div
                  key={f.key}
                  className="rounded-xl bg-[#F8F7F2] border border-[#ECEAE1] px-3 py-2 flex items-center justify-between"
                >
                  <span className="text-xs text-[#5A7263]">{f.label}</span>
                  <span className="text-xs font-bold text-[#1E352B] tabular-nums">
                    {arrLen(selected, f.key)}
                  </span>
                </div>
              ))}
            </div>
            {selected.settings && (
              <div className="pt-3 border-t border-[#ECEAE1] text-xs text-[#5A7263] space-y-1">
                <div className="font-semibold text-[#1E352B] mb-1">Configured Targets</div>
                <div>Water: {selected.settings.dailyWaterTarget} glasses/day</div>
                <div>Sleep: {selected.settings.dailySleepTarget} hrs/night</div>
                <div>Gym: {selected.settings.weeklyWorkoutTarget} sessions/week</div>
                <div>Music: {selected.settings.weeklyMusicMinutesTarget} min/week</div>
                <div>Currency: {selected.settings.currencySymbol}</div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSelected(null)} className="paila-btn-secondary">
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
