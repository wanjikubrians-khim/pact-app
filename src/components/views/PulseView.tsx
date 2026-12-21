'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Compass,
  CreditCard,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  computeCashSummary,
  computeDebtSummary,
  computeResetSummary,
  formatCurrency,
} from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { NavTab } from '@/lib/types';

interface PulseViewProps {
  onNavigate: (tab: NavTab) => void;
  onOpenQuickLog: () => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function PulseView({ onNavigate, onOpenQuickLog }: PulseViewProps) {
  const { state, user, checkInPact, addDisciplinePact, deleteDisciplinePact } = usePact();
  const { toast, confirm } = useFeedback();
  const { currency, daysLeftInCycle, activeCycle, hideBalances } = state.settings;

  const cash = computeCashSummary(state.transactions, state.debts, state.settings);
  const debt = computeDebtSummary(state.debts);
  const reset = computeResetSummary(state.resetPlan);

  const recentTx = useMemo(
    () => state.transactions.filter((t) => t.cycleKey === activeCycle).slice(0, 5),
    [state.transactions, activeCycle]
  );

  const [addingPact, setAddingPact] = useState(false);
  const [pactTitle, setPactTitle] = useState('');

  const mask = (amount: number, compact = false) =>
    hideBalances ? `${currency} •••••` : formatCurrency(amount, currency, compact);

  const firstName = user?.email ? user.email.split('@')[0] : null;

  const handleAddPact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pactTitle.trim()) return;
    addDisciplinePact({
      title: pactTitle.trim(),
      description: '',
      cadence: 'monthly',
      streakDays: 0,
      status: 'active',
    });
    toast({ title: 'Rule added', description: pactTitle.trim(), tone: 'success' });
    setPactTitle('');
    setAddingPact(false);
  };

  return (
    <div className="space-y-6 max-w-xl mx-auto lg:max-w-3xl">
      {/* Warm, Calm Greeting */}
      <div className="px-1">
        <p className="text-xs font-medium text-slate-400">{getGreeting()}</p>
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900 mt-0.5">
          {firstName ? firstName : 'Your Money'}
        </h1>
      </div>

      {/* Calm Balance Card */}
      <section className="pact-metal p-6 text-white">
        <p className="text-xs font-medium text-slate-400">Available balance</p>
        <p className="font-mono-num text-[32px] sm:text-4xl font-bold tracking-tight text-white mt-1.5">
          {mask(cash.cashInHand)}
        </p>

        <div className="mt-6 pt-4 border-t border-white/10 grid grid-cols-3 gap-2 text-xs">
          <div>
            <p className="text-[11px] text-slate-400">In</p>
            <p className="font-mono-num font-semibold text-emerald-400 mt-0.5">
              {mask(cash.totalInflows, true)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Out</p>
            <p className="font-mono-num font-semibold text-white mt-0.5">
              {mask(cash.totalOutflows, true)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Per day ({daysLeftInCycle}d)</p>
            <p className="font-mono-num font-semibold text-slate-200 mt-0.5">
              {mask(cash.dailySafeSpend, true)}
            </p>
          </div>
        </div>
      </section>

      {/* 4 Clean Circular Quick Actions */}
      <div className="grid grid-cols-4 gap-3 px-1">
        <button
          type="button"
          onClick={onOpenQuickLog}
          className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
        >
          <span className="h-12 w-12 rounded-full bg-[#0B0F17] text-white shadow-sm flex items-center justify-center">
            <Plus className="w-5 h-5" />
          </span>
          <span className="text-xs font-medium text-slate-600">Add</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reset')}
          className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
        >
          <span className="h-12 w-12 rounded-full bg-white border border-slate-200/80 shadow-xs text-slate-700 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </span>
          <span className="text-xs font-medium text-slate-600">Plan</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('debt')}
          className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
        >
          <span className="h-12 w-12 rounded-full bg-white border border-slate-200/80 shadow-xs text-slate-700 flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </span>
          <span className="text-xs font-medium text-slate-600">Debts</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vision')}
          className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
        >
          <span className="h-12 w-12 rounded-full bg-white border border-slate-200/80 shadow-xs text-slate-700 flex items-center justify-center">
            <Compass className="w-5 h-5" />
          </span>
          <span className="text-xs font-medium text-slate-600">Vision</span>
        </button>
      </div>

      {/* Quiet 2-Item Overview Row */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('reset')}
          className="bg-white rounded-[22px] border border-slate-200/70 p-4 text-left shadow-xs active:scale-[0.98] transition-transform"
        >
          <p className="text-xs font-medium text-slate-500">Monthly plan</p>
          <p className="font-mono-num text-base font-bold text-slate-900 mt-1">
            {mask(state.resetPlan.netIncome, true)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {reset.isZeroBasedBalanced ? 'Fully assigned' : `${reset.percentAllocated}% assigned`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('debt')}
          className="bg-white rounded-[22px] border border-slate-200/70 p-4 text-left shadow-xs active:scale-[0.98] transition-transform"
        >
          <p className="text-xs font-medium text-slate-500">Open debts</p>
          <p className="font-mono-num text-base font-bold text-slate-900 mt-1">
            {mask(debt.totalRemaining, true)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {debt.activeCount === 0 ? 'All clear' : `${debt.activeCount} active`}
          </p>
        </button>
      </div>

      {/* Recent Activity */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-2">
          <p className="text-xs font-semibold text-slate-500">Recent activity</p>
          <button
            type="button"
            onClick={() => onNavigate('ledger')}
            className="text-xs font-semibold text-emerald-600"
          >
            See all
          </button>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
          {recentTx.length === 0 ? (
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="w-full py-8 px-4 text-center"
            >
              <p className="text-sm font-medium text-slate-700">No transactions yet</p>
              <p className="text-xs text-slate-400 mt-0.5">Tap to record your first entry.</p>
            </button>
          ) : (
            recentTx.map((tx) => (
              <div key={tx.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                      tx.kind === 'inflow'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tx.kind === 'inflow' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{tx.title}</p>
                    <p className="text-[11px] text-slate-400 font-mono-num">{tx.occurredOn}</p>
                  </div>
                </div>
                <p
                  className={`font-mono-num text-sm font-semibold shrink-0 ${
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

      {/* Personal Rules */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-2">
          <p className="text-xs font-semibold text-slate-500">Personal rules</p>
          <button
            type="button"
            onClick={() => setAddingPact((v) => !v)}
            className="text-xs font-semibold text-emerald-600"
          >
            {addingPact ? 'Cancel' : 'Add'}
          </button>
        </div>

        {addingPact && (
          <form
            onSubmit={handleAddPact}
            className="bg-white rounded-[22px] border border-slate-200/70 p-3.5 flex items-center gap-2 shadow-xs"
          >
            <input
              type="text"
              required
              placeholder="e.g. No overdraft this month"
              value={pactTitle}
              onChange={(e) => setPactTitle(e.target.value)}
              className="flex-1 px-3 py-2 text-sm bg-slate-50 rounded-xl focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              Save
            </button>
          </form>
        )}

        <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
          {state.pacts.length === 0 ? (
            <div className="py-7 px-4 text-center text-xs text-slate-400">
              Add a simple monthly money rule to keep yourself grounded.
            </div>
          ) : (
            state.pacts.map((pact) => (
              <div key={pact.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{pact.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {pact.streakDays} {pact.streakDays === 1 ? 'day' : 'days'} kept
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      checkInPact(pact.id);
                      toast({
                        title: 'Rule kept',
                        description: `${pact.title} (${pact.streakDays + 1}d)`,
                        tone: 'success',
                      });
                    }}
                    className="h-8 px-3 rounded-full bg-slate-100 hover:bg-emerald-50 text-xs font-semibold text-slate-700 hover:text-emerald-700 inline-flex items-center gap-1 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Keep
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Remove rule?',
                        description: `Remove "${pact.title}"?`,
                        confirmLabel: 'Remove',
                        tone: 'danger',
                      });
                      if (!ok) return;
                      deleteDisciplinePact(pact.id);
                      toast({ title: 'Rule removed', tone: 'info' });
                    }}
                    className="p-1.5 text-slate-300 hover:text-rose-500"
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
  );
}
