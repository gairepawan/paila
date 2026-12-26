import React from 'react';
import { Droplets, Footprints, Minus, Moon, Plus, Smile, Zap } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { HealthLog } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import { ProgressBar, SectionHeader } from '../components/UI';
import { formatWeekdayShort, lastNDays } from '../utils/dates';
import { useClock } from '../hooks/useClock';

export const HealthPage: React.FC = () => {
  const { state, update } = usePaila();
  const { now, todayKey: today } = useClock();
  const last7 = lastNDays(7, now);

  const current: HealthLog = state.healthLogs.find((l) => l.date === today) ?? {
    date: today,
    waterGlasses: 0,
    sleepHours: state.settings.dailySleepTarget,
    sleepQuality: 4,
    energy: 3,
    mood: 3,
    steps: 0,
  };

  const patchToday = (patch: Partial<HealthLog>) => {
    update('healthLogs', (prev) => {
      const exists = prev.some((l) => l.date === today);
      if (!exists) return [...prev, { ...current, ...patch }];
      return prev.map((l) => (l.date === today ? { ...l, ...patch } : l));
    });
  };

  const chartData = last7.map((iso) => {
    const found = state.healthLogs.find((l) => l.date === iso);
    return {
      day: formatWeekdayShort(iso),
      sleep: found?.sleepHours ?? 0,
      water: found?.waterGlasses ?? 0,
    };
  });

  const avgSleep =
    chartData.filter((d) => d.sleep > 0).reduce((s, d) => s + d.sleep, 0) /
    Math.max(1, chartData.filter((d) => d.sleep > 0).length);

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeader
        overline="Body & Recovery"
        title="Health, Sleep & Hydration"
        subtitle="Protect your energy — sleep, water, and steady movement fuel everything else."
      />

      {/* Today's Check-in Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Water */}
        <div className="paila-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#436C85]">
              <Droplets className="w-4 h-4" /> Hydration
            </span>
            <span className="text-xs text-[#5A7263]">Goal {state.settings.dailyWaterTarget}</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="text-3xl font-bold text-[#1E352B] tabular-nums">
              {current.waterGlasses}
              <span className="text-sm font-medium text-[#6B7E72] ml-1">glasses</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => patchToday({ waterGlasses: Math.max(0, current.waterGlasses - 1) })}
                className="w-8 h-8 rounded-xl bg-[#F1EFE6] hover:bg-[#E7E4D8] flex items-center justify-center cursor-pointer"
                aria-label="Remove water glass"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => patchToday({ waterGlasses: current.waterGlasses + 1 })}
                className="w-8 h-8 rounded-xl bg-[#436C85] text-white hover:bg-[#355A70] flex items-center justify-center cursor-pointer"
                aria-label="Add water glass"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
          <ProgressBar
            value={(current.waterGlasses / Math.max(1, state.settings.dailyWaterTarget)) * 100}
            color="#436C85"
          />
        </div>

        {/* Sleep */}
        <div className="paila-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#2F5541]">
              <Moon className="w-4 h-4" /> Sleep
            </span>
            <span className="text-xs text-[#5A7263]">7d avg {avgSleep.toFixed(1)}h</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="text-3xl font-bold text-[#1E352B] tabular-nums">
              {current.sleepHours}
              <span className="text-sm font-medium text-[#6B7E72] ml-1">hrs</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => patchToday({ sleepHours: Math.max(0, Number((current.sleepHours - 0.5).toFixed(1))) })}
                className="w-8 h-8 rounded-xl bg-[#F1EFE6] hover:bg-[#E7E4D8] flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => patchToday({ sleepHours: Math.min(14, Number((current.sleepHours + 0.5).toFixed(1))) })}
                className="w-8 h-8 rounded-xl bg-[#2F5541] text-white hover:bg-[#244232] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
          <ProgressBar
            value={(current.sleepHours / Math.max(1, state.settings.dailySleepTarget)) * 100}
            color="#2F5541"
          />
        </div>

        {/* Energy & Mood */}
        <div className="paila-card p-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#9A6522] flex items-center gap-1.5">
            <Zap className="w-4 h-4" /> Energy & Mood
          </div>
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5A7263]">Energy</span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => patchToday({ energy: n })}
                    className={`w-7 h-7 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      current.energy >= n
                        ? 'bg-[#B97C32] text-white'
                        : 'bg-[#F1EFE6] text-[#7A8A80]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5A7263] inline-flex items-center gap-1">
                <Smile className="w-3.5 h-3.5" /> Mood
              </span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => patchToday({ mood: n })}
                    className={`w-7 h-7 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      current.mood >= n
                        ? 'bg-[#2F5541] text-white'
                        : 'bg-[#F1EFE6] text-[#7A8A80]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Steps */}
        <div className="paila-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#5D8059]">
              <Footprints className="w-4 h-4" /> Daily Steps
            </span>
            <span className="text-xs text-[#5A7263]">Goal 8,000</span>
          </div>
          <input
            type="number"
            min={0}
            step={100}
            className="paila-input text-xl font-bold tabular-nums"
            value={current.steps}
            onChange={(e) => patchToday({ steps: Math.max(0, Number(e.target.value)) })}
          />
          <ProgressBar value={(current.steps / 8000) * 100} color="#5D8059" />
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="paila-card p-5">
          <h2 className="text-base font-bold text-[#1E352B] mb-1">7-Day Sleep Trend</h2>
          <p className="text-xs text-[#5A7263] mb-4">Hours slept per night</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="sleepGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2F5541" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#2F5541" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE1" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#5A7263' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E3E1D7', fontSize: '12px' }} />
                <Area type="monotone" dataKey="sleep" name="Hours" stroke="#2F5541" strokeWidth={2.5} fill="url(#sleepGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="paila-card p-5">
          <h2 className="text-base font-bold text-[#1E352B] mb-1">7-Day Hydration</h2>
          <p className="text-xs text-[#5A7263] mb-4">Glasses of water per day</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE1" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#5A7263' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F1EFE6' }}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E3E1D7', fontSize: '12px' }}
                />
                <Bar dataKey="water" name="Glasses" fill="#436C85" radius={[8, 8, 2, 2]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
