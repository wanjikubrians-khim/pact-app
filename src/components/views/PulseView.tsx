'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  Compass,
  CreditCard,
  Layers,
  Plus,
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
  const { currency, daysLeftInCycle, activeCycle, hideBalances } = state.settings;

  const cash = computeCashSummary(state.transactions, state.debts, state.settings);
  const debt = computeDebtSummary(state.debts);
  const reset = computeResetSummary(state.resetPlan);
  const discipline = computeDisciplineScore(cash, reset, debt, state.pacts, state.cooldowns);
  const spendSeries = computeDailySpendSeries(state.transactions, activeCycle);

  const recentTx = useMemo(
    () => state.transactions.filter((t) => t.cycleKey === activeCycle).slice(0, 4),
    [state.transactions, activeCycle]
  );

  const unpaidBills = state.recurringBills.filter((b) => b.lastPaidCycle !== activeCycle);

  const [addingPact, setAddingPact] = useState(false);
  const [pactTitle, setPactTitle] = useState('');
  const [pactDesc, setPactDesc] = useState('');

  const mask = (amount: number, compact = false) =>
    hideBalances ? `${currency} •••••` : formatCurrency(amount, currency, compact);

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
    <div className="space-y-5">
      {/* Survival Alert Strip */}
      {cash.isSurvivalMode && (
        <button
          type="button"
          onClick={() => onNavigate('reset')}
          className="w-full text-left rounded-[22px] bg-amber-50 border border-amber-200/80 px-4 py-3.5 flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-2xl bg-amber-500/15 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4 text-amber-700" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-amber-900">Survival Mode</p>
              <p className="text-[11px] text-amber-800/80 truncate">
                Safe daily cap: <span className="font-mono-num font-bold">{mask(cash.dailySafeSpend)}</span> ({daysLeftInCycle}d left)
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-amber-600 shrink-0" />
        </button>
      )}

      {/* Sculpted Midnight Carbon Hero Card */}
      <section className="pact-metal p-6 text-white relative overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-400">Cash in Hand</span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-slate-200">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                cash.isSurvivalMode ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
            />
            {cash.burnRatio}% used
          </span>
        </div>

        <h1 className="font-mono-num text-[34px] sm:text-5xl font-extrabold tracking-[-0.03em] text-white mt-2 leading-none">
          {mask(cash.cashInHand)}
        </h1>

        <div className="mt-6 flex items-center gap-5 text-xs">
          <div>
            <p className="text-[10px] font-medium text-slate-400">Inflows</p>
            <p className="font-mono-num font-semibold text-emerald-400 mt-0.5">
              +{mask(cash.totalInflows, true)}
            </p>
          </div>
          <div className="h-6 w-px bg-white/10" />
          <div>
            <p className="text-[10px] font-medium text-slate-400">Outflows</p>
            <p className="font-mono-num font-semibold text-white mt-0.5">
              -{mask(cash.totalOutflows, true)}
            </p>
          </div>
          <div className="h-6 w-px bg-white/10" />
          <div>
            <p className="text-[10px] font-medium text-slate-400">Daily Safe</p>
            <p className="font-mono-num font-semibold text-slate-200 mt-0.5">
              {mask(cash.dailySafeSpend, true)}
            </p>
          </div>
        </div>

        <div className="mt-5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              cash.burnRatio > 90
                ? 'bg-gradient-to-r from-amber-400 to-rose-500'
                : 'bg-gradient-to-r from-emerald-400 to-teal-300'
            }`}
            style={{ width: `${Math.min(100, cash.burnRatio)}%` }}
          />
        </div>
      </section>

      {/* Native iOS Circular Quick Actions */}
      <div className="grid grid-cols-4 gap-3 px-1">
        <button
          type="button"
          onClick={onOpenQuickLog}
          className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
        >
          <span className="h-[52px] w-[52px] rounded-full bg-[#0B0F17] text-emerald-400 shadow-[0_6px_18px_-6px_rgba(11,15,23,0.45)] flex items-center justify-center">
            <Plus className="w-5 h-5 stroke-[2.5]" />
          </span>
          <span className="text-[11px] font-semibold text-slate-700">Add</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reset')}
          className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
        >
          <span className="h-[52px] w-[52px] rounded-full bg-white border border-slate-200/80 shadow-xs text-slate-800 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </span>
          <span className="text-[11px] font-semibold text-slate-700">Reset</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('debt')}
          className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
        >
          <span className="h-[52px] w-[52px] rounded-full bg-white border border-slate-200/80 shadow-xs text-slate-800 flex items-center justify-center relative">
            <CreditCard className="w-5 h-5" />
            {debt.dailyFeeCount > 0 && (
              <span className="absolute top-0 right-0 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-[#F2F4F7]" />
            )}
          </span>
          <span className="text-[11px] font-semibold text-slate-700">Debt</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vision')}
          className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
        >
          <span className="h-[52px] w-[52px] rounded-full bg-white border border-slate-200/80 shadow-xs text-slate-800 flex items-center justify-center">
            <Compass className="w-5 h-5" />
          </span>
          <span className="text-[11px] font-semibold text-slate-700">Vision</span>
        </button>
      </div>

      {/* 2-Column Apple Health-Style Bento Widgets */}
      <div className="grid grid-cols-2 gap-3.5">
        <div className="bg-white rounded-[24px] border border-slate-200/70 shadow-xs p-4 flex flex-col items-center justify-between text-center">
          <p className="text-xs font-semibold text-slate-500 self-start">Discipline</p>
          <div className="my-2">
            <DisciplineRing score={discipline.score} grade={discipline.grade} size={96} />
          </div>
          <p className="text-[11px] text-slate-400">
            Defended <span className="font-mono-num font-semibold text-emerald-600">{mask(discipline.moneyDefended, true)}</span>
          </p>
        </div>

        <div className="flex flex-col gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate('debt')}
            className="flex-1 bg-white rounded-[24px] border border-slate-200/70 shadow-xs p-4 text-left flex flex-col justify-between active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Debt</span>
              {debt.dailyFeeCount > 0 && <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />}
            </div>
            <div>
              <p className="font-mono-num text-lg font-extrabold text-slate-900 leading-tight">
                {mask(debt.totalRemaining, true)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {debt.activeCount === 0 ? 'Debt-free' : `${debt.activeCount} active`}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('reset')}
            className="flex-1 bg-white rounded-[24px] border border-slate-200/70 shadow-xs p-4 text-left flex flex-col justify-between active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Payday Plan</span>
              <span className="text-[10px] font-bold text-emerald-600">
                {reset.percentAllocated}%
              </span>
            </div>
            <div>
              <p className="font-mono-num text-lg font-extrabold text-slate-900 leading-tight">
                {mask(state.resetPlan.netIncome, true)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {reset.isZeroBasedBalanced ? 'Balanced' : 'Drafting'}
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Recent Activity Grouped iOS Card */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-slate-900">Recent Activity</h2>
          <button
            type="button"
            onClick={() => onNavigate('ledger')}
            className="text-xs font-semibold text-emerald-600"
          >
            See all
          </button>
        </div>

        <div className="bg-white rounded-[24px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
          {recentTx.length === 0 ? (
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="w-full py-9 px-4 text-center space-y-1 hover:bg-slate-50 transition-colors"
            >
              <p className="text-sm font-semibold text-slate-700">No activity yet</p>
              <p className="text-xs text-slate-400">Tap to log your first inflow or outflow.</p>
            </button>
          ) : (
            recentTx.map((tx) => (
              <div key={tx.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 ${
                      tx.kind === 'inflow'
                        ? 'bg-emerald-50 text-emerald-600'
                        : tx.classification === 'shock'
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {tx.kind === 'inflow' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{tx.title}</p>
                    <p className="text-[11px] text-slate-400 font-mono-num">{tx.occurredOn}</p>
                  </div>
                </div>
                <p
                  className={`font-mono-num text-sm font-bold shrink-0 ${
                    tx.kind === 'inflow' ? 'text-emerald-600' : 'text-slate-900'
                  }`}
                >
                  {tx.kind === 'inflow' ? '+' : '-'}
                  {mask(tx.amount)}
                </p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Spending Velocity & Discipline Pacts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 bg-white rounded-[24px] border border-slate-200/70 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Spending Velocity</h2>
            <span className="text-[11px] font-medium text-slate-400">
              {formatCycleLabel(activeCycle)}
            </span>
          </div>
          <SpendVelocityChart points={spendSeries} currency={currency} />

          {unpaidBills.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <p className="text-[11px] font-semibold text-slate-400">Due this month</p>
              <div className="flex flex-wrap gap-2">
                {unpaidBills.slice(0, 4).map((bill) => (
                  <button
                    key={bill.id}
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: `Mark "${bill.title}" paid?`,
                        description: `Logs ${formatCurrency(bill.amount, currency)} as an outflow in ${formatCycleLabel(activeCycle)}.`,
                        confirmLabel: 'Mark Paid',
                        tone: 'emerald',
                      });
                      if (!ok) return;
                      markBillPaid(bill.id);
                      toast({
                        title: 'Bill settled',
                        description: `${bill.title} · ${formatCurrency(bill.amount, currency)}.`,
                        tone: 'success',
                      });
                    }}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-emerald-50 text-xs font-semibold text-slate-800 transition-colors"
                  >
                    <span>{bill.title}</span>
                    <span className="font-mono-num text-emerald-700">{mask(bill.amount, true)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white rounded-[24px] border border-slate-200/70 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Discipline Pacts</h2>
            <button
              type="button"
              onClick={() => setAddingPact((v) => !v)}
              className="text-xs font-semibold text-emerald-600"
            >
              {addingPact ? 'Close' : '+ New'}
            </button>
          </div>

          {addingPact && (
            <form onSubmit={handleAddPact} className="p-3.5 rounded-2xl bg-slate-50 space-y-2.5">
              <input
                type="text"
                required
                placeholder="Rule (e.g. Zero Fuliza this month)"
                value={pactTitle}
                onChange={(e) => setPactTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
              />
              <input
                type="text"
                placeholder="How you enforce it"
                value={pactDesc}
                onChange={(e) => setPactDesc(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
              >
                Lock Pact
              </button>
            </form>
          )}

          <div className="space-y-2.5">
            {state.pacts.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No discipline pacts set yet.
              </p>
            ) : (
              state.pacts.map((pact) => (
                <div
                  key={pact.id}
                  className="p-3.5 rounded-2xl bg-slate-50 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Target className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <p className="text-xs font-bold text-slate-900 truncate">{pact.title}</p>
                    </div>
                    <p className="text-[11px] font-mono-num text-slate-400 mt-0.5">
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
                      className="h-8 px-3 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1 active:scale-95 transition-transform"
                    >
                      <Check className="w-3 h-3" />
                      Honor
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: 'Remove discipline pact?',
                          description: `Remove "${pact.title}"?`,
                          confirmLabel: 'Remove',
                          tone: 'danger',
                        });
                        if (!ok) return;
                        deleteDisciplinePact(pact.id);
                        toast({ title: 'Pact removed', description: pact.title, tone: 'info' });
                      }}
                      className="p-1.5 rounded-full text-slate-400 hover:text-rose-600"
                      aria-label={`Delete ${pact.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
