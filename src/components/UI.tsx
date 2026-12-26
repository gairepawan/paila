import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { GoalCategory, Priority } from '../types/paila';

export const SectionHeader: React.FC<{
  overline?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ overline, title, subtitle, action }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
    <div>
      {overline && (
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5A7263] mb-1">
          {overline}
        </div>
      )}
      <h1 className="text-2xl sm:text-[28px] font-bold tracking-[-0.025em] text-[#1E352B] leading-tight">
        {title}
      </h1>
      {subtitle && <p className="text-sm text-[#5A7263] mt-1">{subtitle}</p>}
    </div>
    {action && <div className="flex items-center gap-2 shrink-0 flex-wrap">{action}</div>}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: React.ReactNode;
  accent?: 'forest' | 'sage' | 'amber' | 'water' | 'terra';
}> = ({ label, value, sublabel, icon, accent = 'forest' }) => {
  const accentMap = {
    forest: 'bg-[#EDF2E6] text-[#2F5541]',
    sage: 'bg-[#E9EFE0] text-[#4C6552]',
    amber: 'bg-[#FBF2E4] text-[#B97C32]',
    water: 'bg-[#EBF2F6] text-[#436C85]',
    terra: 'bg-[#FBECE9] text-[#B45646]',
  };
  return (
    <div className="paila-card p-4 sm:p-5 flex items-start justify-between gap-3">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#5A7263]">
          {label}
        </div>
        <div className="text-2xl font-bold tracking-[-0.02em] text-[#1E352B] mt-1.5 tabular-nums">
          {value}
        </div>
        {sublabel && <div className="text-xs text-[#6B7E72] mt-1">{sublabel}</div>}
      </div>
      {icon && (
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${accentMap[accent]}`}>
          {icon}
        </div>
      )}
    </div>
  );
};

export const ProgressBar: React.FC<{
  value: number;
  color?: string;
  height?: number;
}> = ({ value, color = '#2F5541', height = 7 }) => {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className="w-full rounded-full bg-[#ECEAE1] overflow-hidden"
      style={{ height }}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-all duration-500 ease-out"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  );
};

export const ProgressRing: React.FC<{
  value: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  sublabel?: string;
}> = ({ value, size = 76, strokeWidth = 7, color = '#2F5541', label, sublabel }) => {
  const pct = Math.max(0, Math.min(100, value));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct / 100);
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#ECEAE1"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 500ms ease-out' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-sm font-bold text-[#1E352B] tabular-nums leading-none">
          {label ?? `${Math.round(pct)}%`}
        </span>
        {sublabel && <span className="text-[10px] text-[#5A7263] mt-0.5 leading-none">{sublabel}</span>}
      </div>
    </div>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'forest' | 'sage' | 'amber' | 'terra' | 'water' | 'neutral';
}> = ({ children, tone = 'neutral' }) => {
  const tones = {
    forest: 'bg-[#E5ECE1] text-[#2F5541]',
    sage: 'bg-[#DCE6C1]/60 text-[#2E4632]',
    amber: 'bg-[#FBF2E4] text-[#9A6522]',
    terra: 'bg-[#FBECE9] text-[#A24637]',
    water: 'bg-[#EBF2F6] text-[#355B72]',
    neutral: 'bg-[#F1EFE6] text-[#55665B]',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
};

export function categoryTone(cat: GoalCategory | string): 'forest' | 'sage' | 'amber' | 'terra' | 'water' | 'neutral' {
  switch (cat) {
    case 'Career': return 'forest';
    case 'Health': return 'sage';
    case 'Music': return 'amber';
    case 'Learning': return 'water';
    case 'Finance': return 'terra';
    default: return 'neutral';
  }
}

export function priorityTone(p: Priority): 'terra' | 'amber' | 'neutral' {
  if (p === 'high') return 'terra';
  if (p === 'medium') return 'amber';
  return 'neutral';
}

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidth = 'max-w-lg' }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E352B]/35 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} bg-[#FFFFFF] border border-[#E3E1D7] rounded-2xl shadow-xl max-h-[90vh] flex flex-col animate-fade-up`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#ECEAE1]">
          <div>
            <h2 className="text-lg font-bold text-[#1E352B]">{title}</h2>
            {subtitle && <p className="text-xs text-[#5A7263] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#F1EFE6] hover:text-[#1E352B] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="paila-card p-10 flex flex-col items-center justify-center text-center">
    <div className="w-12 h-12 rounded-2xl bg-[#EDF2E6] text-[#2F5541] flex items-center justify-center mb-3">
      {icon}
    </div>
    <h3 className="text-base font-bold text-[#1E352B]">{title}</h3>
    <p className="text-sm text-[#5A7263] mt-1 max-w-sm">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
