import React, { useEffect, useRef, useState } from 'react';
import { Bell, Clock, Download, Globe, KeyRound, MailCheck, Moon, RefreshCw, RotateCcw, Sun, Trash2, Upload } from 'lucide-react';
import { usePaila } from '../store/usePailaStore';
import { useClock } from '../hooks/useClock';
import { COMMON_TIMEZONES, formatClockTime, formatFriendlyDate, getSyncedNow } from '../utils/dates';
import { downloadCSV } from '../utils/csv';
import { SectionHeader } from '../components/UI';
import { PailaLogoMark } from '../components/PailaLogo';

export const SettingsPage: React.FC = () => {
  const {
    state,
    user,
    theme,
    setTheme,
    language,
    setLanguage,
    update,
    sendNtfyNotification,
    sendVerificationEmail,
    refreshAuthUser,
    changePassword,
    deleteAccount,
    exportBackup,
    importBackup,
    resetToDemo,
    clearAllData,
    notify,
  } = usePaila();
  const { now, timeSource, lastSyncedAt, syncing, refreshTime } = useClock();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState('');
  const [phoneDraft, setPhoneDraft] = useState(state.settings.phoneNumber ?? '');
  const [ntfyDraft, setNtfyDraft] = useState(state.settings.ntfyTopic ?? '');
  const [sendingTest, setSendingTest] = useState(false);

  // Account security states
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pwBusy, setPwBusy] = useState(false);
  const [delPw, setDelPw] = useState('');
  const [delOpen, setDelOpen] = useState(false);
  const [delErr, setDelErr] = useState('');
  const [delBusy, setDelBusy] = useState(false);

  useEffect(() => {
    setPhoneDraft(state.settings.phoneNumber ?? '');
  }, [state.settings.phoneNumber]);

  useEffect(() => {
    setNtfyDraft(state.settings.ntfyTopic ?? '');
  }, [state.settings.ntfyTopic]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importBackup(text);
    if (!res.ok) setImportError(res.error ?? 'Import failed.');
    e.target.value = '';
  };

  const handleTestNtfy = async () => {
    setSendingTest(true);
    const cleaned = ntfyDraft.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (cleaned !== (state.settings.ntfyTopic ?? '')) {
      setNtfyDraft(cleaned);
      update('settings', (s) => ({ ...s, ntfyTopic: cleaned }));
    }
    const res = await sendNtfyNotification(
      cleaned,
      'Paila Test Alert',
      'Small steps. A meaningful life. Push alerts are connected!'
    );
    setSendingTest(false);
    if (res.ok) notify('Test notification sent to your ntfy app!');
    else notify(res.error ?? 'Could not send test alert');
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeader
        overline="Preferences & Privacy"
        title="Settings & Backup"
        subtitle="Your personal journey stays private to your Paila account. Export a JSON backup anytime."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="paila-card p-5 lg:col-span-2 space-y-6">
          {/* Appearance & Language */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-[#1E352B]">Appearance & Language</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#FAF9F4] border border-[#E3E1D7] flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1E352B] flex items-center gap-2">
                  {theme === 'dark' ? <Moon className="w-4 h-4 text-[#2F5541]" /> : <Sun className="w-4 h-4 text-[#2F5541]" />}
                  Theme
                </span>
                <div className="inline-flex rounded-lg bg-[#E7E4D8] p-0.5">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      theme === 'light' ? 'bg-white text-[#1E352B] shadow-xs' : 'text-[#5A7263]'
                    }`}
                  >
                    Light
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      theme === 'dark' ? 'bg-[#2F5541] text-[#F8F7F2] shadow-xs' : 'text-[#5A7263]'
                    }`}
                  >
                    Dark
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FAF9F4] border border-[#E3E1D7] flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1E352B] flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#2F5541]" />
                  Language
                </span>
                <div className="inline-flex rounded-lg bg-[#E7E4D8] p-0.5">
                  <button
                    type="button"
                    onClick={() => setLanguage('en')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      language === 'en' ? 'bg-white text-[#1E352B] shadow-xs' : 'text-[#5A7263]'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage('ne')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold font-nepali cursor-pointer ${
                      language === 'ne' ? 'bg-[#2F5541] text-[#F8F7F2] shadow-xs' : 'text-[#5A7263]'
                    }`}
                  >
                    नेपाली
                  </button>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#FAF9F4] border border-[#E3E1D7] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#2F5541] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-[#1E352B] flex flex-wrap items-center gap-2">
                      <span>Date &amp; Time</span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          timeSource === 'online'
                            ? 'bg-[#DCE6C1]/60 text-[#2F5541]'
                            : 'bg-[#ECEAE1] text-[#5A7263]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            timeSource === 'online' ? 'bg-[#2F5541]' : 'bg-[#8A9A8F]'
                          }`}
                        />
                        {timeSource === 'online' ? 'Online synced' : 'Device clock'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#5A7263] mt-0.5 tabular-nums">
                      {formatFriendlyDate(now)} · {formatClockTime(now)}
                      {lastSyncedAt
                        ? ` · Synced ${formatClockTime(new Date(lastSyncedAt))}`
                        : ' · Syncs automatically when online'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await refreshTime();
                    notify(ok ? 'Time synced online!' : 'Offline — using device clock');
                  }}
                  disabled={syncing}
                  className="paila-btn-secondary !py-1.5 !px-3 text-xs shrink-0 self-start sm:self-center disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? 'Syncing...' : 'Sync now'}
                </button>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-[#E3E1D7]/70">
                <label className="flex items-center justify-between sm:justify-start gap-2">
                  <span className="text-[11px] font-semibold text-[#5A7263]">Time Zone</span>
                  <select
                    className="paila-input !py-1.5 !text-xs w-52 sm:w-56"
                    value={state.settings.timezone ?? ''}
                    onChange={(e) => {
                      const nextTz = e.target.value;
                      update('settings', (s) => {
                        if (!nextTz) {
                          const { timezone: _drop, ...rest } = s;
                          return rest;
                        }
                        return { ...s, timezone: nextTz };
                      });
                      notify(nextTz ? `Time zone set to ${nextTz}` : 'Time zone set to Auto (device)');
                    }}
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz.value || 'auto'} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex items-center justify-between sm:justify-end gap-2">
                  <span className="text-[11px] font-semibold text-[#5A7263]">Clock Format</span>
                  <div className="inline-flex rounded-lg bg-[#E7E4D8] p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        update('settings', (s) => ({ ...s, timeFormat: '12h' }));
                        notify('Clock switched to 12-hour format');
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        (state.settings.timeFormat ?? '12h') === '12h'
                          ? 'bg-white text-[#1E352B] shadow-xs'
                          : 'text-[#5A7263]'
                      }`}
                    >
                      12h
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        update('settings', (s) => ({ ...s, timeFormat: '24h' }));
                        notify('Clock switched to 24-hour format');
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        state.settings.timeFormat === '24h'
                          ? 'bg-[#2F5541] text-[#F8F7F2] shadow-xs'
                          : 'text-[#5A7263]'
                      }`}
                    >
                      24h
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Personal Targets */}
          <div className="pt-4 border-t border-[#ECEAE1] space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#1E352B]">Personal Targets</h2>
              <p className="text-xs text-[#5A7263]">Tune the daily and weekly goals shown on your Today view.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="paila-label">Your Name</label>
                <input
                  className="paila-input"
                  value={state.settings.name}
                  onChange={(e) => update('settings', (s) => ({ ...s, name: e.target.value }))}
                />
              </div>
              <div>
                <label className="paila-label">Currency Symbol</label>
                <input
                  className="paila-input"
                  maxLength={3}
                  value={state.settings.currencySymbol}
                  onChange={(e) => update('settings', (s) => ({ ...s, currencySymbol: e.target.value }))}
                />
              </div>
              <div>
                <label className="paila-label">Daily Water Goal (glasses)</label>
                <input
                  type="number"
                  min={1}
                  className="paila-input"
                  value={state.settings.dailyWaterTarget}
                  onChange={(e) =>
                    update('settings', (s) => ({ ...s, dailyWaterTarget: Math.max(1, Number(e.target.value)) }))
                  }
                />
              </div>
              <div>
                <label className="paila-label">Daily Sleep Goal (hours)</label>
                <input
                  type="number"
                  step="0.5"
                  min={4}
                  max={12}
                  className="paila-input"
                  value={state.settings.dailySleepTarget}
                  onChange={(e) =>
                    update('settings', (s) => ({ ...s, dailySleepTarget: Math.max(1, Number(e.target.value)) }))
                  }
                />
              </div>
              <div>
                <label className="paila-label">Weekly Gym Target (sessions)</label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  className="paila-input"
                  value={state.settings.weeklyWorkoutTarget}
                  onChange={(e) =>
                    update('settings', (s) => ({ ...s, weeklyWorkoutTarget: Math.max(1, Number(e.target.value)) }))
                  }
                />
              </div>
              <div>
                <label className="paila-label">Weekly Music Target (minutes)</label>
                <input
                  type="number"
                  min={10}
                  step={10}
                  className="paila-input"
                  value={state.settings.weeklyMusicMinutesTarget}
                  onChange={(e) =>
                    update('settings', (s) => ({
                      ...s,
                      weeklyMusicMinutesTarget: Math.max(10, Number(e.target.value)),
                    }))
                  }
                />
              </div>
            </div>
          </div>

          {/* Text & Free Push Alerts */}
          <div className="pt-4 border-t border-[#ECEAE1] space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#1E352B]">Text & Free Push Alerts</h2>
              <p className="text-xs text-[#5A7263]">
                Use free <strong>ntfy.sh</strong> push alerts right away on iPhone/Android, or save your phone number for a Twilio SMS backend worker.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 sm:items-end">
              <div className="flex-1">
                <label className="paila-label">Mobile Phone Number (SMS)</label>
                <input
                  type="tel"
                  className="paila-input"
                  maxLength={24}
                  placeholder="+1 555 123 4567"
                  value={phoneDraft}
                  onChange={(e) => setPhoneDraft(e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const cleaned = phoneDraft.trim().replace(/[^0-9+\-() ]/g, '').slice(0, 24);
                  setPhoneDraft(cleaned);
                  update('settings', (s) => ({ ...s, phoneNumber: cleaned }));
                  notify(cleaned ? 'Phone number saved' : 'Phone number cleared');
                }}
                className="paila-btn-secondary sm:mb-[1px]"
              >
                Save Number
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 sm:items-end">
              <div className="flex-1">
                <label className="paila-label">Free Push Topic (ntfy.sh)</label>
                <input
                  type="text"
                  className="paila-input"
                  maxLength={64}
                  placeholder="my-private-paila-topic-9x2"
                  value={ntfyDraft}
                  onChange={(e) => setNtfyDraft(e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const cleaned = ntfyDraft.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
                  setNtfyDraft(cleaned);
                  update('settings', (s) => ({ ...s, ntfyTopic: cleaned }));
                  notify(cleaned ? 'ntfy topic saved' : 'ntfy topic cleared');
                }}
                className="paila-btn-secondary sm:mb-[1px]"
              >
                Save Topic
              </button>
              <button
                type="button"
                disabled={sendingTest || !ntfyDraft.trim()}
                onClick={() => void handleTestNtfy()}
                className="paila-btn-primary sm:mb-[1px] disabled:opacity-50"
              >
                <Bell className="w-3.5 h-3.5" /> {sendingTest ? 'Sending...' : 'Send Test'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF9F4] border border-[#E3E1D7]">
              <div>
                <div className="text-xs font-semibold text-[#1E352B]">Enable alerts by default</div>
                <div className="text-[11px] text-[#5A7263]">
                  New reminders start with SMS/alert ON (toggle each reminder anytime).
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(state.settings.defaultSmsAlerts)}
                aria-label="Enable text alerts by default"
                onClick={() =>
                  update('settings', (s) => ({ ...s, defaultSmsAlerts: !s.defaultSmsAlerts }))
                }
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                  state.settings.defaultSmsAlerts ? 'bg-[#2F5541]' : 'bg-[#D5D3C7]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transform transition-transform mt-0.5 ${
                    state.settings.defaultSmsAlerts ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
            <p className="text-[11px] text-[#6B7E72] leading-relaxed">
              Tip: Install the free <strong>ntfy</strong> app on your phone, subscribe to a hard-to-guess topic name, enter it above, and tap <strong>Send Test</strong>. A Cloudflare Worker template for scheduled Twilio SMS or ntfy cron reminders is included in <code>scripts/reminder-notifier/</code>.
            </p>
          </div>

          {/* Account Data & Backup */}
          <div className="pt-4 border-t border-[#ECEAE1] space-y-3">
            <h2 className="text-base font-bold text-[#1E352B]">Account Data & Backup</h2>
            <p className="text-xs text-[#5A7263]">
              Changes sync privately to your signed-in account. Download a JSON backup anytime to keep an extra copy.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" onClick={exportBackup} className="paila-btn-primary">
                <Download className="w-4 h-4" /> Export JSON Backup
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} className="paila-btn-secondary">
                <Upload className="w-4 h-4" /> Import JSON Backup
              </button>
              <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={handleFile} />
            </div>
            {importError && <p className="text-xs text-[#B45646] font-medium">{importError}</p>}

            <div className="pt-2 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5A7263]">
                Spreadsheet Exports (CSV)
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="paila-btn-secondary !py-1.5 !px-3 !text-xs"
                  onClick={() => {
                    const day = getSyncedNow().toISOString().slice(0, 10);
                    downloadCSV(
                      `paila-finance-${day}.csv`,
                      ['Date', 'Title', 'Type', 'Category', 'Amount', 'Recurring'],
                      state.transactions.map((t) => [t.date, t.title, t.type, t.category, t.amount, Boolean(t.recurring)])
                    );
                    notify('Finance exported as CSV');
                  }}
                >
                  <Download className="w-3.5 h-3.5" /> Finance CSV
                </button>
                <button
                  type="button"
                  className="paila-btn-secondary !py-1.5 !px-3 !text-xs"
                  onClick={() => {
                    const day = getSyncedNow().toISOString().slice(0, 10);
                    downloadCSV(
                      `paila-gym-${day}.csv`,
                      ['Date', 'Workout', 'Type', 'Duration (min)', 'Exercise', 'Sets', 'Reps', 'Weight', 'PR'],
                      state.workouts.flatMap((w) =>
                        w.exercises.length
                          ? w.exercises.map((e) => [w.date, w.title, w.type, w.durationMinutes, e.name, e.sets, e.reps, e.weight, Boolean(e.isPR)])
                          : [[w.date, w.title, w.type, w.durationMinutes, '', '', '', '', false]]
                      )
                    );
                    notify('Workouts exported as CSV');
                  }}
                >
                  <Download className="w-3.5 h-3.5" /> Gym CSV
                </button>
                <button
                  type="button"
                  className="paila-btn-secondary !py-1.5 !px-3 !text-xs"
                  onClick={() => {
                    const day = getSyncedNow().toISOString().slice(0, 10);
                    downloadCSV(
                      `paila-jobs-${day}.csv`,
                      ['Company', 'Role', 'Location', 'Status', 'Applied Date', 'Follow-Up Date', 'Salary', 'URL', 'Notes'],
                      state.jobs.map((j) => [j.company, j.role, j.location, j.status, j.appliedDate, j.followUpDate, j.salary, j.url, j.notes])
                    );
                    notify('Job applications exported as CSV');
                  }}
                >
                  <Download className="w-3.5 h-3.5" /> Jobs CSV
                </button>
              </div>
            </div>

            <div className="pt-3 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Restore sample demo data? Current data will be replaced.')) {
                    resetToDemo();
                  }
                }}
                className="paila-btn-secondary !text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Restore Sample Data
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Clear all data and start with a blank Paila workspace?')) {
                    clearAllData();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#ECCDC7] bg-[#FBECE9] text-[#A24637] text-xs font-semibold hover:bg-[#F7DFDA] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear All Data
              </button>
            </div>
          </div>

          {/* Account Security (Signed-in only) */}
          {user && (
            <div className="pt-4 border-t border-[#ECEAE1] space-y-4">
              <div>
                <h2 className="text-base font-bold text-[#1E352B]">Account Security</h2>
                <p className="text-xs text-[#5A7263] mt-0.5">
                  Signed in as <strong>{user.email}</strong>.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#FAF9F4] border border-[#E3E1D7] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1E352B] flex items-center gap-2">
                  <MailCheck className={`w-4 h-4 ${user.emailVerified ? 'text-[#2F5541]' : 'text-[#B97C32]'}`} />
                  Email status: {user.emailVerified ? 'Verified' : 'Not verified yet'}
                </span>
                {!user.emailVerified && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void sendVerificationEmail()}
                      className="paila-btn-secondary !py-1.5 !px-3 !text-xs"
                    >
                      Resend email
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const verified = await refreshAuthUser();
                        notify(verified ? 'Email verified!' : 'Still not verified — check your inbox');
                      }}
                      className="paila-btn-primary !py-1.5 !px-3 !text-xs"
                    >
                      I&apos;ve verified
                    </button>
                  </div>
                )}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setPwMsg(null);
                  setPwBusy(true);
                  const res = await changePassword(curPw, newPw);
                  setPwBusy(false);
                  if (res.ok) {
                    setCurPw('');
                    setNewPw('');
                    setPwMsg({ ok: true, text: 'Password updated.' });
                  } else {
                    setPwMsg({ ok: false, text: res.error ?? 'Could not update password.' });
                  }
                }}
                className="p-3.5 rounded-xl bg-[#FAF9F4] border border-[#E3E1D7] space-y-2.5"
              >
                <div className="text-xs font-semibold text-[#1E352B] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#2F5541]" /> Change Password
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="password"
                    required
                    placeholder="Current password"
                    value={curPw}
                    onChange={(e) => setCurPw(e.target.value)}
                    className="paila-input !py-2 !text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="New password (6+ chars)"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    className="paila-input !py-2 !text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="submit" disabled={pwBusy} className="paila-btn-secondary !py-1.5 !px-3 !text-xs disabled:opacity-60">
                    {pwBusy ? 'Updating...' : 'Update Password'}
                  </button>
                  {pwMsg && (
                    <span className={`text-[11px] font-medium ${pwMsg.ok ? 'text-[#2F5541]' : 'text-[#B45646]'}`}>
                      {pwMsg.text}
                    </span>
                  )}
                </div>
              </form>

              <div className="p-3.5 rounded-xl border border-[#ECCDC7] bg-[#FBECE9]/60 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#A24637]">Delete Account</div>
                    <div className="text-[11px] text-[#7D4036]">
                      Permanently removes your login and all synced Paila data.
                    </div>
                  </div>
                  {!delOpen && (
                    <button
                      type="button"
                      onClick={() => {
                        setDelOpen(true);
                        setDelErr('');
                        setDelPw('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D99B90] bg-white text-[#A24637] text-xs font-semibold hover:bg-[#F7DFDA] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete Account
                    </button>
                  )}
                </div>
                {delOpen && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setDelErr('');
                      setDelBusy(true);
                      const res = await deleteAccount(delPw);
                      setDelBusy(false);
                      if (!res.ok) setDelErr(res.error ?? 'Could not delete account.');
                      else setDelOpen(false);
                    }}
                    className="space-y-2 pt-2 border-t border-[#ECCDC7]"
                  >
                    <input
                      type="password"
                      required
                      placeholder="Confirm your current password to delete"
                      value={delPw}
                      onChange={(e) => setDelPw(e.target.value)}
                      className="paila-input !py-2 !text-xs bg-white"
                    />
                    {delErr && <p className="text-[11px] text-[#A24637] font-medium">{delErr}</p>}
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={delBusy}
                        className="px-3 py-1.5 rounded-xl bg-[#A24637] text-white text-xs font-semibold hover:bg-[#8A382B] disabled:opacity-60 cursor-pointer"
                      >
                        {delBusy ? 'Deleting...' : 'Permanently Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDelOpen(false)}
                        className="paila-btn-secondary !py-1.5 !px-3 !text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Brand Card + iPhone Install Guide */}
        <div className="space-y-5">
          <div className="paila-card !bg-[#FAF9F4] p-7 flex flex-col items-center text-center justify-center">
            <PailaLogoMark size={76} className="rounded-[20px] shadow-sm" />
            <div className="text-[36px] font-bold tracking-[-0.035em] text-[#1E352B] mt-3 leading-none">
              Paila
            </div>
            <div className="font-nepali text-sm font-medium text-[#5A7263] mt-1">पाइला</div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5A7263] mt-4">
              Your Personal Life Companion
            </div>
            <div className="text-xl font-bold tracking-[-0.02em] text-[#1E352B] mt-2 leading-snug">
              Small steps. A meaningful life.
            </div>
            <p className="text-xs text-[#596B61] mt-1.5">
              One life. One journey. One step at a time.
            </p>
            <div className="w-full h-px bg-[#DFDED4] my-5" />
            <div className="font-nepali text-sm font-semibold text-[#2A4738]">
              हरेक पाइला, नयाँ सम्भावना।
            </div>
            <div className="text-xs italic text-[#66786D] mt-1">
              Every step, a new possibility.
            </div>
          </div>

          <div className="paila-card p-5 space-y-2.5">
            <h2 className="text-sm font-bold text-[#1E352B]">Save to iPhone Home Screen</h2>
            <ol className="text-xs text-[#5A7263] space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>Open <strong>gairepawan.github.io/paila</strong> in <strong>Safari</strong>.</li>
              <li>Tap the <strong>Share</strong> icon (square with arrow up).</li>
              <li>Scroll down and tap <strong>Add to Home Screen</strong> → <strong>Add</strong>.</li>
            </ol>
            <p className="text-[11px] text-[#6B7E72]">
              Paila launches full-screen with its own green stepping-leaves icon and works offline.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
