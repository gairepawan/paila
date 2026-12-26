import React, { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import { usePaila } from '../store/usePailaStore';
import { SectionHeader } from '../components/UI';
import { PailaLogoMark } from '../components/PailaLogo';

export const SettingsPage: React.FC = () => {
  const { state, update, exportBackup, importBackup, resetToDemo, clearAllData, notify } = usePaila();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState('');
  const [phoneDraft, setPhoneDraft] = useState(state.settings.phoneNumber ?? '');

  useEffect(() => {
    setPhoneDraft(state.settings.phoneNumber ?? '');
  }, [state.settings.phoneNumber]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importBackup(text);
    if (!res.ok) setImportError(res.error ?? 'Import failed.');
    e.target.value = '';
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeader
        overline="Preferences & Privacy"
        title="Settings & Backup"
        subtitle="Your personal journey stays private to your Paila account. Export a JSON backup anytime."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Targets Form */}
        <div className="paila-card p-5 lg:col-span-2 space-y-5">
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

          {/* Text Alerts (SMS) */}
          <div className="pt-4 border-t border-[#ECEAE1] space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#1E352B]">Text Alerts (SMS)</h2>
              <p className="text-xs text-[#5A7263]">
                Save your mobile number and choose whether new reminders turn text alerts on by default.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 sm:items-end">
              <div className="flex-1">
                <label className="paila-label">Mobile Phone Number</label>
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
                  notify(cleaned ? 'Phone number saved for text alerts' : 'Phone number cleared');
                }}
                className="paila-btn-primary sm:mb-[1px]"
              >
                Save Number
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF9F4] border border-[#E3E1D7]">
              <div>
                <div className="text-xs font-semibold text-[#1E352B]">Enable text alerts by default</div>
                <div className="text-[11px] text-[#5A7263]">
                  New reminders will start with SMS ON (you can toggle each reminder anytime).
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
              Note: Saving your number and per-reminder preferences is live now. Sending actual SMS messages to your phone requires connecting a backend SMS provider (such as Twilio) with a scheduled sender so API credentials stay private.
            </p>
          </div>

          <div className="pt-4 border-t border-[#ECEAE1] space-y-3">
            <h2 className="text-base font-bold text-[#1E352B]">Account Data & Backup</h2>
            <p className="text-xs text-[#5A7263]">
              Changes sync privately to your signed-in account. Download a JSON backup anytime to keep an extra copy.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" onClick={exportBackup} className="paila-btn-primary">
                <Download className="w-4 h-4" /> Export JSON Backup
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="paila-btn-secondary"
              >
                <Upload className="w-4 h-4" /> Import JSON Backup
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleFile}
              />
            </div>
            {importError && <p className="text-xs text-[#B45646] font-medium">{importError}</p>}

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
        </div>

        {/* Brand Identity Card */}
        <div className="paila-card !bg-[#FAF9F4] p-7 flex flex-col items-center text-center justify-center">
          <PailaLogoMark size={76} className="rounded-[20px] shadow-sm" />
          <div className="text-[36px] font-bold tracking-[-0.035em] text-[#1E352B] mt-3 leading-none">
            Paila.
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
      </div>
    </div>
  );
};
