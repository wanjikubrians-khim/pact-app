'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  Plus,
  Shield,
  ShieldAlert,
  Target,
  Trash2,
} from 'lucide-react';
import {
  computeCashSummary,
  computeDailySpendSeries,
  computeDebtSummary,
  computeDisciplineScore,
  computeResetSummary,
  formatCurrency,
} from '@/lib/finance';
import { formatCycleLabel } from '@/lib/seed';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { NavTab } from '@/lib/types';
import { DisciplineRing, SpendVelocityChart } from '@/components/charts/Charts';

interface PulseViewProps {
  onNavigate: (tab: NavTab) => void;
  onOpenQuickLog: () => void;
}

export function PulseView({ onNavigate, onOpenQuickLog }: PulseViewProps) {
  const { state, checkInPact, addDisciplinePact, deleteDisciplinePact, markBillPaid } = usePact();
  const { toast, confirm } = useFeedback();
  const { currency, daysLeftInCycle, activeCycle } = state.settings;

  const cash = computeCashSummary(state.transactions, state.debts, state.settings);
  const debt = computeDebtSummary(state.debts);
  const reset = computeResetSummary(state.resetPlan);
  const discipline = computeDisciplineScore(cash, reset, debt, state.pacts, state.cooldowns);
  const spendSeries = computeDailySpendSeries(state.transactions, activeCycle);

  const unpaidBills = state.recurringBills.filter((b) => b.lastPaidCycle !== activeCycle);
  const activeCooldowns = state.cooldowns.filter((c) => c.status === 'cooling');

  const [addingPact, setAddingPact] = useState(false);
  const [pactTitle, setPactTitle] = useState('');
  const [pactDesc, setPactDesc] = useState('');

  const handleAddPact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pactTitle.trim()) return;
    addDisciplinePact({
      title: pactTitle.trim(),
      description: pactDesc.trim() || 'Personal financial boundary.',
      cadence: 'monthly',
      streakDays: 0,
      status: 'active',
    });
    toast({ title: 'Discipline pact locked', description: pactTitle.trim(), tone: 'success' });
    setPactTitle('');
    setPactDesc('');
    setAddingPact(false);
  };

  return (
    <div className="space-y-6">
      {/* Survival Mode Banner */}
      {cash.isSurvivalMode && (
        <div className="rounded-2xl border border-amber-300/70 bg-gradient-to-r from-amber-50 to-orange-50/70 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-8 w-8 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4 text-amber-700" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-800">
                Survival Mode Active
              </p>
              <p className="text-sm text-amber-950 mt-0.5">
                Hold daily spend under{' '}
                <span className="font-mono-num font-bold">
                  {formatCurrency(cash.dailySafeSpend, currency)}
                </span>{' '}
                across {daysLeftInCycle} remaining days.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reset')}
            className="shrink-0 self-start sm:self-center px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            Open Payday Reset
          </button>
        </div>
      )}

      {/* Hero Grid: Midnight Carbon Metal Balance Card + Discipline Ring */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 pact-metal p-6 sm:p-7 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/10 border border-white/10 text-[11px] font-semibold tracking-wide text-slate-200">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    cash.isSurvivalMode ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                />
                {formatCycleLabel(activeCycle)}
              </div>
              <p className="text-xs font-medium text-slate-400 mt-4">Available Cash in Hand</p>
              <h1 className="font-mono-num text-4xl sm:text-5xl font-bold tracking-tight text-white mt-1">
                {formatCurrency(cash.cashInHand, currency)}
              </h1>
            </div>

            <button
              type="button"
              onClick={onOpenQuickLog}
              className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 active:scale-95 transition-all shadow-lg shadow-emerald-950/30"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              Record
            </button>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-white/[0.06] border border-white/[0.08] p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                Inflows
              </p>
              <p className="font-mono-num text-sm sm:text-base font-semibold text-white mt-1 truncate">
                {formatCurrency(cash.totalInflows, currency, true)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/[0.06] border border-white/[0.08] p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <ArrowDownRight className="w-3.5 h-3.5 text-rose-400" />
                Outflows
              </p>
              <p className="font-mono-num text-sm sm:text-base font-semibold text-white mt-1 truncate">
                {formatCurrency(cash.totalOutflows, currency, true)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/[0.06] border border-white/[0.08] p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Daily Safe
              </p>
              <p className="font-mono-num text-sm sm:text-base font-semibold text-emerald-300 mt-1 truncate">
                {formatCurrency(cash.dailySafeSpend, currency, true)}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Cycle Burn Velocity</span>
              <span className="font-mono-num font-semibold text-slate-200">{cash.burnRatio}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  cash.burnRatio > 90
                    ? 'bg-gradient-to-r from-amber-400 to-rose-500'
                    : 'bg-gradient-to-r from-emerald-400 to-teal-300'
                }`}
                style={{ width: `${Math.min(100, cash.burnRatio)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Discipline Score Card */}
        <div className="lg:col-span-4 pact-card p-6 flex flex-col items-center justify-between text-center">
          <div className="w-full flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Discipline Score
            </span>
            <Shield className="w-4 h-4 text-emerald-600" />
          </div>

          <div className="my-4">
            <DisciplineRing score={discipline.score} grade={discipline.grade} size={124} />
          </div>

          <div className="w-full grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
            <div className="rounded-xl bg-slate-50 p-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Defended
              </p>
              <p className="font-mono-num text-xs font-bold text-emerald-700 mt-0.5">
                {formatCurrency(discipline.moneyDefended, currency, true)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Cooldowns
              </p>
              <p className="font-mono-num text-xs font-bold text-indigo-700 mt-0.5">
                {activeCooldowns.length} locked
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick KPI Strip: Debt, Payday Reset, Upcoming Bills */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('debt')}
          className="pact-card pact-card-interactive p-5 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Active Debt
            </span>
            {debt.dailyFeeCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200/70">
                <AlertTriangle className="w-3 h-3" />
                Daily Fee
              </span>
            )}
          </div>
          <p className="font-mono-num text-2xl font-bold text-slate-900 mt-2">
            {formatCurrency(debt.totalRemaining, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {debt.activeCount === 0
              ? 'Debt-free. Keep your buffer locked.'
              : `${debt.activeCount} active ${debt.activeCount === 1 ? 'facility' : 'facilities'} to wipe out`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reset')}
          className="pact-card pact-card-interactive p-5 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Payday Reset
            </span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                reset.isZeroBasedBalanced
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {reset.isZeroBasedBalanced ? '100% Locked' : `${reset.percentAllocated}%`}
            </span>
          </div>
          <p className="font-mono-num text-2xl font-bold text-slate-900 mt-2">
            {formatCurrency(state.resetPlan.netIncome, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Unallocated {formatCurrency(reset.unallocated, currency)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ledger')}
          className="pact-card pact-card-interactive p-5 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Recurring Bills
            </span>
            <CalendarClock className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="font-mono-num text-2xl font-bold text-slate-900 mt-2">
            {unpaidBills.length} due
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {unpaidBills.length === 0
              ? 'All scheduled bills settled for this cycle.'
              : `${formatCurrency(
                  unpaidBills.reduce((s, b) => s + b.amount, 0),
                  currency
                )} remaining`}
          </p>
        </button>
      </div>

      {/* Bottom Interactive Row: Spend Velocity Chart + Discipline Pacts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 pact-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Spending Curve
              </p>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">Cumulative Burn Velocity</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ledger')}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Open Ledger
            </button>
          </div>

          <SpendVelocityChart points={spendSeries} currency={currency} />

          {unpaidBills.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Quick-Settle Due Bills
              </p>
              <div className="flex flex-wrap gap-2">
                {unpaidBills.slice(0, 4).map((bill) => (
                  <button
                    key={bill.id}
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: `Mark "${bill.title}" paid?`,
                        description: `This will log ${formatCurrency(bill.amount, currency)} as an outflow in ${formatCycleLabel(activeCycle)}.`,
                        confirmLabel: 'Mark Paid & Log',
                        tone: 'emerald',
                      });
                      if (!ok) return;
                      markBillPaid(bill.id);
                      toast({
                        title: 'Bill settled',
                        description: `${bill.title} · ${formatCurrency(bill.amount, currency)} logged.`,
                        tone: 'success',
                      });
                    }}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 text-xs font-semibold text-slate-800 transition-colors"
                  >
                    <span>{bill.title}</span>
                    <span className="font-mono-num text-emerald-700">
                      {formatCurrency(bill.amount, currency, true)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 pact-card p-6 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  Behavioral Rules
                </p>
                <h2 className="text-base font-bold text-slate-900 mt-0.5">Discipline Pacts</h2>
              </div>
              <button
                type="button"
                onClick={() => setAddingPact((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            {addingPact && (
              <form
                onSubmit={handleAddPact}
                className="mb-4 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
              >
                <input
                  type="text"
                  required
                  placeholder="Rule (e.g. Zero Fuliza this month)"
                  value={pactTitle}
                  onChange={(e) => setPactTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
                />
                <input
                  type="text"
                  placeholder="How you enforce it"
                  value={pactDesc}
                  onChange={(e) => setPactDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingPact(false)}
                    className="px-3 py-1.5 text-xs text-slate-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                  >
                    Lock Pact
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {state.pacts.length === 0 ? (
                <div className="py-10 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-200 px-4">
                  <p className="text-xs font-semibold text-slate-600">No active discipline pacts</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Set concrete spending guardrails and check them in daily.
                  </p>
                </div>
              ) : (
                state.pacts.map((pact) => (
                  <div
                    key={pact.id}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-start justify-between gap-2.5 group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Target className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <p className="text-sm font-semibold text-slate-900 truncate">{pact.title}</p>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{pact.description}</p>
                      <p className="text-[10px] font-mono-num font-semibold text-emerald-700 mt-1.5 uppercase tracking-wider">
                        {pact.streakDays}d streak
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          checkInPact(pact.id);
                          toast({
                            title: 'Pact honored',
                            description: `${pact.title} · ${pact.streakDays + 1}-day streak.`,
                            tone: 'success',
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Honor
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirm({
                            title: 'Remove discipline pact?',
                            description: `Remove "${pact.title}" and its ${pact.streakDays}-day streak?`,
                            confirmLabel: 'Remove',
                            tone: 'danger',
                          });
                          if (!ok) return;
                          deleteDisciplinePact(pact.id);
                          toast({ title: 'Pact removed', description: pact.title, tone: 'info' });
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                        aria-label={`Delete ${pact.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
