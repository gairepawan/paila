import React, { useEffect, useState } from 'react';
import { PiggyBank, Plus, Trash2, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip, CartesianGrid } from 'recharts';
import { usePaila } from '../store/usePailaStore';
import { Badge, Modal, ProgressBar, SectionHeader, StatCard } from '../components/UI';
import { formatShortDate, offsetDate, uid } from '../utils/dates';
import { useClock } from '../hooks/useClock';

export const FinancePage: React.FC = () => {
  const { state, update, notify } = usePaila();
  const { now, todayKey } = useClock();
  const sym = state.settings.currencySymbol || '$';

  const [savModal, setSavModal] = useState(false);
  const [sTitle, setSTitle] = useState('');
  const [sCurrent, setSCurrent] = useState(0);
  const [sTarget, setSTarget] = useState(1000);
  const [sDate, setSDate] = useState(() => offsetDate(120, now));
  const [sCat, setSCat] = useState('Savings');

  const [txModal, setTxModal] = useState(false);
  const [tTitle, setTTitle] = useState('');
  const [tAmount, setTAmount] = useState('');
  const [tType, setTType] = useState<'income' | 'expense'>('expense');
  const [tCategory, setTCategory] = useState('Food');
  const [tDate, setTDate] = useState(todayKey);

  useEffect(() => {
    if (!savModal) setSDate(offsetDate(120, now));
  }, [todayKey, savModal, now]);

  useEffect(() => {
    if (!txModal) setTDate(todayKey);
  }, [todayKey, txModal]);

  const totalIncome = state.transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = state.transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const net = totalIncome - totalExpenses;
  const totalSaved = state.savingsGoals.reduce((s, g) => s + g.currentAmount, 0);

  // Category spend chart
  const byCatMap = new Map<string, number>();
  state.transactions
    .filter((t) => t.type === 'expense')
    .forEach((t) => byCatMap.set(t.category, (byCatMap.get(t.category) ?? 0) + t.amount));
  const catData = [...byCatMap.entries()].map(([category, amount]) => ({ category, amount }));

  const addSavingsGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sTitle.trim()) return;
    update('savingsGoals', (prev) => [
      {
        id: uid('sav'),
        title: sTitle.trim(),
        currentAmount: Math.max(0, Number(sCurrent) || 0),
        targetAmount: Math.max(1, Number(sTarget) || 100),
        targetDate: sDate,
        category: sCat,
      },
      ...prev,
    ]);
    setSTitle('');
    setSavModal(false);
    notify('Savings goal added');
  };

  const quickDeposit = (id: string, amount: number) => {
    update('savingsGoals', (prev) =>
      prev.map((g) => (g.id === id ? { ...g, currentAmount: Math.max(0, g.currentAmount + amount) } : g))
    );
    notify(`Deposited ${sym}${amount}`);
  };

  const addTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(tAmount);
    if (!tTitle.trim() || !amt || amt <= 0) return;
    update('transactions', (prev) => [
      { id: uid('tx'), date: tDate, title: tTitle.trim(), amount: amt, type: tType, category: tCategory },
      ...prev,
    ]);
    setTTitle('');
    setTAmount('');
    setTxModal(false);
    notify('Entry logged');
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeader
        overline="Calm Money Habits"
        title="Personal Finance & Savings"
        subtitle="Track meaningful savings goals alongside a simple income & expense ledger."
        action={
          <>
            <button type="button" onClick={() => setSavModal(true)} className="paila-btn-secondary">
              <Plus className="w-4 h-4" /> Savings Goal
            </button>
            <button type="button" onClick={() => setTxModal(true)} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Add Entry
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Saved"
          value={`${sym}${totalSaved.toLocaleString()}`}
          sublabel={`${state.savingsGoals.length} active goals`}
          icon={<PiggyBank className="w-4 h-4" />}
          accent="forest"
        />
        <StatCard
          label="Income Logged"
          value={`${sym}${totalIncome.toLocaleString()}`}
          icon={<TrendingUp className="w-4 h-4" />}
          accent="sage"
        />
        <StatCard
          label="Expenses Logged"
          value={`${sym}${totalExpenses.toLocaleString()}`}
          icon={<TrendingDown className="w-4 h-4" />}
          accent="terra"
        />
        <StatCard
          label="Net Balance"
          value={`${net >= 0 ? '' : '−'}${sym}${Math.abs(net).toLocaleString()}`}
          icon={<Wallet className="w-4 h-4" />}
          accent="amber"
        />
      </div>

      {/* Savings Goals */}
      <div>
        <h2 className="text-base font-bold text-[#1E352B] mb-3">Savings Goals</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {state.savingsGoals.map((g) => {
            const pct = Math.min(100, Math.round((g.currentAmount / Math.max(1, g.targetAmount)) * 100));
            return (
              <div key={g.id} className="paila-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge tone="sage">{g.category}</Badge>
                    <h3 className="text-base font-bold text-[#1E352B] mt-2">{g.title}</h3>
                    <div className="text-xs text-[#5A7263]">Target {formatShortDate(g.targetDate)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => update('savingsGoals', (prev) => prev.filter((x) => x.id !== g.id))}
                    className="p-1 text-[#8A978F] hover:text-[#B45646] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xl font-bold text-[#1E352B] tabular-nums">
                    {sym}{g.currentAmount.toLocaleString()}
                  </span>
                  <span className="text-xs text-[#5A7263] tabular-nums">
                    of {sym}{g.targetAmount.toLocaleString()} ({pct}%)
                  </span>
                </div>
                <ProgressBar value={pct} />
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => quickDeposit(g.id, 50)}
                    className="paila-btn-secondary !py-1 !text-xs flex-1"
                  >
                    +{sym}50
                  </button>
                  <button
                    type="button"
                    onClick={() => quickDeposit(g.id, 200)}
                    className="paila-btn-primary !py-1 !text-xs flex-1"
                  >
                    +{sym}200
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Chart + Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="paila-card p-5">
          <h2 className="text-base font-bold text-[#1E352B] mb-1">Spending by Category</h2>
          <p className="text-xs text-[#5A7263] mb-3">Logged expenses</p>
          <div className="h-52 w-full">
            {catData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#6B7E72]">
                No expense entries yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={catData} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE1" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#5A7263' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E3E1D7', fontSize: '12px' }} />
                  <Bar dataKey="amount" name={`Amount (${sym})`} fill="#B45646" radius={[8, 8, 2, 2]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="paila-card p-5 lg:col-span-2">
          <h2 className="text-base font-bold text-[#1E352B] mb-3">Recent Ledger</h2>
          <div className="divide-y divide-[#F0EEE6]">
            {[...state.transactions]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#1E352B]">{tx.title}</div>
                    <div className="text-xs text-[#5A7263]">
                      {tx.category} · {formatShortDate(tx.date)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        tx.type === 'income' ? 'text-[#2F5541]' : 'text-[#B45646]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '−'}{sym}{tx.amount.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => update('transactions', (prev) => prev.filter((x) => x.id !== tx.id))}
                      className="p-1 text-[#8A978F] hover:text-[#B45646] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Modals */}
      <Modal open={savModal} onClose={() => setSavModal(false)} title="New Savings Goal">
        <form onSubmit={addSavingsGoal} className="space-y-3.5">
          <div>
            <label className="paila-label">Goal Name</label>
            <input className="paila-input" required value={sTitle} onChange={(e) => setSTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Current ({sym})</label>
              <input type="number" className="paila-input" value={sCurrent} onChange={(e) => setSCurrent(Number(e.target.value))} />
            </div>
            <div>
              <label className="paila-label">Target ({sym})</label>
              <input type="number" className="paila-input" value={sTarget} onChange={(e) => setSTarget(Number(e.target.value))} />
            </div>
            <div>
              <label className="paila-label">Category</label>
              <input className="paila-input" value={sCat} onChange={(e) => setSCat(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Target Date</label>
              <input type="date" className="paila-input" value={sDate} onChange={(e) => setSDate(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSavModal(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">Create Goal</button>
          </div>
        </form>
      </Modal>

      <Modal open={txModal} onClose={() => setTxModal(false)} title="Add Ledger Entry">
        <form onSubmit={addTransaction} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTType(t)}
                className={`py-2 rounded-xl text-xs font-semibold capitalize cursor-pointer border ${
                  tType === t
                    ? t === 'income'
                      ? 'bg-[#EDF2E6] border-[#2F5541] text-[#2F5541]'
                      : 'bg-[#FBECE9] border-[#B45646] text-[#B45646]'
                    : 'bg-[#FCFBF7] border-[#E3E1D7] text-[#5A7263]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <div>
            <label className="paila-label">Description</label>
            <input className="paila-input" required value={tTitle} onChange={(e) => setTTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="paila-label">Amount ({sym})</label>
              <input type="number" step="0.01" min="0.01" required className="paila-input" value={tAmount} onChange={(e) => setTAmount(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Category</label>
              <input className="paila-input" value={tCategory} onChange={(e) => setTCategory(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Date</label>
              <input type="date" className="paila-input" value={tDate} onChange={(e) => setTDate(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTxModal(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">Save Entry</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
