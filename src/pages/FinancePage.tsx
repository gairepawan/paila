import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Download, PiggyBank, Plus, Repeat, Trash2, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip, CartesianGrid } from 'recharts';
import { usePaila } from '../store/usePailaStore';
import { Badge, Modal, ProgressBar, SectionHeader, StatCard } from '../components/UI';
import { formatShortDate, offsetDate, uid } from '../utils/dates';
import { downloadCSV } from '../utils/csv';
import { useClock } from '../hooks/useClock';

export const FinancePage: React.FC = () => {
  const { state, update, notify } = usePaila();
  const { now, todayKey } = useClock();
  const sym = state.settings.currencySymbol || '$';

  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [budgetModal, setBudgetModal] = useState(false);
  const [bCat, setBCat] = useState('Food');
  const [bLimit, setBLimit] = useState('300');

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
  const [tRecurring, setTRecurring] = useState(false);

  useEffect(() => {
    if (!savModal) setSDate(offsetDate(120, now));
  }, [todayKey, savModal, now]);

  useEffect(() => {
    if (!txModal) setTDate(todayKey);
  }, [todayKey, txModal]);

  const currentMonth = todayKey.slice(0, 7);
  const months = useMemo(() => {
    const set = new Set<string>([currentMonth]);
    for (const tx of state.transactions) {
      if (tx.date?.length >= 7) set.add(tx.date.slice(0, 7));
    }
    return [...set].sort().reverse();
  }, [state.transactions, currentMonth]);

  const visibleTx = useMemo(
    () =>
      monthFilter === 'all'
        ? state.transactions
        : state.transactions.filter((t) => t.date.startsWith(monthFilter)),
    [state.transactions, monthFilter]
  );

  const totalIncome = visibleTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = visibleTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const net = totalIncome - totalExpenses;
  const totalSaved = state.savingsGoals.reduce((s, g) => s + g.currentAmount, 0);

  // Category spend chart for selected month/filter
  const byCatMap = new Map<string, number>();
  visibleTx
    .filter((t) => t.type === 'expense')
    .forEach((t) => byCatMap.set(t.category, (byCatMap.get(t.category) ?? 0) + t.amount));
  const catData = [...byCatMap.entries()].map(([category, amount]) => ({ category, amount }));

  // Budget spend computed against active month (or current month when viewing All)
  const budgetMonth = monthFilter === 'all' ? currentMonth : monthFilter;
  const budgets = state.settings.categoryBudgets ?? {};
  const budgetEntries = Object.entries(budgets).map(([cat, limit]) => {
    const spent = state.transactions
      .filter((t) => t.type === 'expense' && t.date.startsWith(budgetMonth) && t.category.toLowerCase() === cat.toLowerCase())
      .reduce((s, t) => s + t.amount, 0);
    return { cat, limit, spent, pct: Math.min(100, Math.round((spent / Math.max(1, limit)) * 100)), over: spent > limit };
  });

  const addSavingsGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sTitle.trim()) return;
    update('savingsGoals', (prev) => [
      ...prev,
      {
        id: uid('sav'),
        title: sTitle.trim(),
        currentAmount: Number(sCurrent) || 0,
        targetAmount: Number(sTarget) || 1000,
        targetDate: sDate,
        category: sCat,
      },
    ]);
    setSTitle('');
    setSCurrent(0);
    setSavModal(false);
    notify('Savings goal created');
  };

  const quickDeposit = (id: string, delta: number) => {
    update('savingsGoals', (prev) =>
      prev.map((g) => (g.id === id ? { ...g, currentAmount: Math.max(0, g.currentAmount + delta) } : g))
    );
    notify(`Updated savings (${delta >= 0 ? '+' : ''}${sym}${delta})`);
  };

  const addTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(tAmount);
    if (!tTitle.trim() || !amt || amt <= 0) return;
    update('transactions', (prev) => [
      {
        id: uid('tx'),
        date: tDate,
        title: tTitle.trim(),
        amount: amt,
        type: tType,
        category: tCategory.trim() || 'Other',
        ...(tRecurring ? { recurring: true } : {}),
      },
      ...prev,
    ]);
    setTTitle('');
    setTAmount('');
    setTRecurring(false);
    setTxModal(false);
    notify(`${tType === 'income' ? 'Income' : 'Expense'} added`);
  };

  const duplicateForToday = (tx: (typeof state.transactions)[number]) => {
    update('transactions', (prev) => [{ ...tx, id: uid('tx'), date: todayKey }, ...prev]);
    notify(`Logged "${tx.title}" for today`);
  };

  const saveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const key = bCat.trim().slice(0, 32);
    const val = Number(bLimit);
    if (!key || !Number.isFinite(val) || val <= 0) return;
    const existing = state.settings.categoryBudgets ?? {};
    if (!(key in existing) && Object.keys(existing).length >= 20) {
      notify('Maximum of 20 category budgets reached');
      return;
    }
    update('settings', (s) => ({
      ...s,
      categoryBudgets: { ...(s.categoryBudgets ?? {}), [key]: Math.round(val * 100) / 100 },
    }));
    setBudgetModal(false);
    notify(`Monthly budget set for ${key}`);
  };

  const removeBudget = (key: string) => {
    update('settings', (s) => {
      const next = { ...(s.categoryBudgets ?? {}) };
      delete next[key];
      if (Object.keys(next).length === 0) {
        const { categoryBudgets: _drop, ...rest } = s;
        return rest;
      }
      return { ...s, categoryBudgets: next };
    });
  };

  const exportCsv = () => {
    downloadCSV(
      `paila-finance-${todayKey}.csv`,
      ['Date', 'Title', 'Type', 'Category', 'Amount', 'Recurring'],
      visibleTx.map((t) => [t.date, t.title, t.type, t.category, t.amount, Boolean(t.recurring)])
    );
    notify('Finance ledger exported as CSV');
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeader
        overline="Calm Money Habits"
        title="Finance & Savings"
        subtitle="Track monthly budgets, recurring bills, and savings goals without overwhelm."
        action={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={exportCsv} className="paila-btn-secondary !text-xs">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button type="button" onClick={() => setSavModal(true)} className="paila-btn-secondary">
              <Plus className="w-4 h-4" /> Savings Goal
            </button>
            <button type="button" onClick={() => setTxModal(true)} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Log Entry
            </button>
          </div>
        }
      />

      {/* Month Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMonthFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              monthFilter === 'all' ? 'bg-[#2F5541] text-[#F8F7F2]' : 'bg-[#F1EFE6] text-[#5A7263]'
            }`}
          >
            All Months
          </button>
          {months.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMonthFilter(m)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums cursor-pointer ${
                monthFilter === m ? 'bg-[#2F5541] text-[#F8F7F2]' : 'bg-[#F1EFE6] text-[#5A7263]'
              }`}
            >
              {m === currentMonth ? `${m} (Now)` : m}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setBudgetModal(true)}
          className="paila-btn-secondary !py-1.5 !px-3 !text-xs"
        >
          <Plus className="w-3.5 h-3.5" /> Set Budget
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="Total Saved"
          value={`${sym}${totalSaved.toLocaleString()}`}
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

      {/* Monthly Category Budgets */}
      {budgetEntries.length > 0 && (
        <div className="paila-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#1E352B]">Monthly Budgets ({budgetMonth})</h2>
              <p className="text-xs text-[#5A7263]">Spending caps by category.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {budgetEntries.map((b) => (
              <div key={b.cat} className="p-3 rounded-xl bg-[#FAF9F4] border border-[#E3E1D7] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1E352B]">{b.cat}</span>
                  <div className="flex items-center gap-2">
                    <span className={`text-[11px] font-semibold tabular-nums ${b.over ? 'text-[#B45646]' : 'text-[#5A7263]'}`}>
                      {sym}{b.spent.toLocaleString()} / {sym}{b.limit.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeBudget(b.cat)}
                      className="text-[#8A978F] hover:text-[#B45646] cursor-pointer"
                      aria-label={`Remove ${b.cat} budget`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <ProgressBar value={b.pct} color={b.over ? '#B45646' : b.pct >= 80 ? '#B97C32' : '#2F5541'} />
                {b.over && (
                  <div className="text-[10px] font-semibold text-[#B45646]">
                    Over budget by {sym}{(b.spent - b.limit).toLocaleString()}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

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
                    onClick={() => {
                      const deleted = g;
                      update('savingsGoals', (prev) => prev.filter((x) => x.id !== g.id));
                      notify(`Deleted "${deleted.title}"`, () => {
                        update('savingsGoals', (prev) => (prev.some((x) => x.id === deleted.id) ? prev : [...prev, deleted]));
                      });
                    }}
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
          <p className="text-xs text-[#5A7263] mb-3">
            {monthFilter === 'all' ? 'All logged expenses' : `Expenses in ${monthFilter}`}
          </p>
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
          <h2 className="text-base font-bold text-[#1E352B] mb-3">
            Ledger {monthFilter === 'all' ? '' : `(${monthFilter})`}
          </h2>
          <div className="divide-y divide-[#F0EEE6]">
            {[...visibleTx]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-[#1E352B]">{tx.title}</span>
                      {tx.recurring && (
                        <Badge tone="water">
                          <Repeat className="w-2.5 h-2.5" /> Monthly
                        </Badge>
                      )}
                    </div>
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
                    {tx.recurring && (
                      <button
                        type="button"
                        onClick={() => duplicateForToday(tx)}
                        className="p-1 text-[#5A7263] hover:text-[#2F5541] cursor-pointer"
                        title="Log this recurring entry for today"
                        aria-label={`Duplicate ${tx.title} for today`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const deleted = tx;
                        update('transactions', (prev) => prev.filter((x) => x.id !== tx.id));
                        notify(`Deleted "${deleted.title}"`, () => {
                          update('transactions', (prev) => (prev.some((x) => x.id === deleted.id) ? prev : [deleted, ...prev]));
                        });
                      }}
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
          <label className="flex items-center gap-2 text-xs text-[#1E352B] font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={tRecurring}
              onChange={(e) => setTRecurring(e.target.checked)}
              className="accent-[#2F5541]"
            />
            Mark as recurring monthly bill / income
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTxModal(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">Save Entry</button>
          </div>
        </form>
      </Modal>

      <Modal open={budgetModal} onClose={() => setBudgetModal(false)} title="Set Monthly Category Budget">
        <form onSubmit={saveBudget} className="space-y-3.5">
          <div>
            <label className="paila-label">Category</label>
            <input
              className="paila-input"
              required
              placeholder="e.g., Food, Rent, Social, Learning"
              value={bCat}
              onChange={(e) => setBCat(e.target.value)}
            />
          </div>
          <div>
            <label className="paila-label">Monthly Limit ({sym})</label>
            <input
              type="number"
              min="1"
              step="1"
              required
              className="paila-input"
              value={bLimit}
              onChange={(e) => setBLimit(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBudgetModal(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">Save Budget</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
