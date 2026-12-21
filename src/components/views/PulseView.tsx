'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Plus,
  ShieldAlert,
  Target,
} from 'lucide-react';
import {
  computeCashSummary,
  computeDebtSummary,
  computeResetSummary,
  formatCurrency,
} from '@/lib/finance';
import { usePact } from '@/lib/store';
import type { NavTab } from '@/lib/types';

interface PulseViewProps {
  onNavigate: (tab: NavTab) => void;
  onOpenQuickLog: () => void;
}

export function PulseView({ onNavigate, onOpenQuickLog }: PulseViewProps) {
  const { state, checkInPact, addDisciplinePact } = usePact();
  const { currency, daysLeftInCycle } = state.settings;

  const cash = computeCashSummary(state.transactions, state.debts, state.settings);
  const debt = computeDebtSummary(state.debts);
  const reset = computeResetSummary(state.resetPlan);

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
    setPactTitle('');
    setPactDesc('');
    setAddingPact(false);
  };

  const breakdownRows = [
    { label: 'Tier Upgrades', amount: cash.upgradeOutflows, color: 'bg-[#1B4332]' },
    { label: 'Fixed & Essentials', amount: cash.essentialOutflows, color: 'bg-[#141311]' },
    { label: 'Unplanned Shocks', amount: cash.shockOutflows, color: 'bg-[#991B1B]' },
    { label: 'Family Support', amount: cash.familyOutflows, color: 'bg-[#9A5012]' },
  ].filter((r) => r.amount > 0);

  return (
    <div className="space-y-5">
      {/* Survival Mode Banner */}
      {cash.isSurvivalMode && (
        <div className="rounded-2xl border border-[#EED3B3] bg-[#FBF1E6] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-4 h-4 text-[#9A5012] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9A5012]">
                Survival Mode Active
              </p>
              <p className="text-sm text-[#4A2B0E] mt-0.5">
                Daily safe ceiling is{' '}
                <span className="font-mono-num font-semibold">
                  {formatCurrency(cash.dailySafeSpend, currency)}
                </span>{' '}
                across {daysLeftInCycle} remaining days. Pause non-essential spend until payday reset.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reset')}
            className="shrink-0 self-start sm:self-center px-3 py-1.5 rounded-lg bg-[#141311] text-[#F8F7F4] text-xs font-semibold hover:bg-[#2A2824]"
          >
            Inspect Reset Plan
          </button>
        </div>
      )}

      {/* Primary Hero Balance Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 pact-card p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A857B]">
                Cash in Hand · Cycle {state.settings.activeCycle}
              </p>
              <h1 className="font-editorial text-5xl sm:text-6xl tracking-tight text-[#141311] mt-2 tabular-nums">
                {formatCurrency(cash.cashInHand, currency)}
              </h1>
            </div>
            <button
              type="button"
              onClick={onOpenQuickLog}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141311] text-[#F8F7F4] text-xs font-semibold hover:bg-[#2A2824] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Entry
            </button>
          </div>

          <div className="mt-6 pt-5 border-t border-[#E5E1D8] grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#8A857B] flex items-center gap-1">
                <ArrowUpRight className="w-3.5 h-3.5 text-[#1B4332]" />
                Inflows
              </p>
              <p className="text-base font-mono-num font-semibold text-[#141311] mt-1">
                {formatCurrency(cash.totalInflows, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#8A857B] flex items-center gap-1">
                <ArrowDownRight className="w-3.5 h-3.5 text-[#991B1B]" />
                Outflows
              </p>
              <p className="text-base font-mono-num font-semibold text-[#141311] mt-1">
                {formatCurrency(cash.totalOutflows, currency)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#8A857B]">
                Cycle Burn
              </p>
              <p className="text-base font-mono-num font-semibold text-[#141311] mt-1">
                {cash.burnRatio}%
              </p>
            </div>
          </div>

          {/* Slim Burn Bar */}
          <div className="mt-4 h-1.5 w-full rounded-full bg-[#F1EFEA] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                cash.burnRatio > 95 ? 'bg-[#9A5012]' : 'bg-[#1B4332]'
              }`}
              style={{ width: `${Math.min(100, cash.burnRatio)}%` }}
            />
          </div>
        </div>

        {/* Right Stack: Debt Wipeout & Payday Reset Readiness */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('debt')}
            className="pact-card p-5 text-left hover:border-[#D1CCC0] transition-colors flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A857B]">
                Active Debt Balance
              </span>
              {debt.dailyFeeCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FCECEC] text-[#991B1B]">
                  <AlertTriangle className="w-3 h-3" />
                  Daily Fee
                </span>
              )}
            </div>
            <p className="font-mono-num text-2xl font-semibold text-[#141311] mt-2">
              {formatCurrency(debt.totalRemaining, currency)}
            </p>
            <p className="text-xs text-[#5E5A52] mt-1">
              {debt.activeCount} active {debt.activeCount === 1 ? 'facility' : 'facilities'} · Target
              Day 1 Payday Wipeout
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('reset')}
            className="pact-card p-5 text-left hover:border-[#D1CCC0] transition-colors flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A857B]">
                Next Payday Reset
              </span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                  reset.isZeroBasedBalanced
                    ? 'bg-[#EBF3EE] text-[#1B4332]'
                    : 'bg-[#FBF1E6] text-[#9A5012]'
                }`}
              >
                {reset.isZeroBasedBalanced ? '100% Balanced' : `${reset.percentAllocated}% Assigned`}
              </span>
            </div>
            <p className="font-mono-num text-2xl font-semibold text-[#141311] mt-2">
              {formatCurrency(state.resetPlan.netIncome, currency)}
            </p>
            <p className="text-xs text-[#5E5A52] mt-1">
              {state.resetPlan.title} · Unallocated {formatCurrency(reset.unallocated, currency)}
            </p>
          </button>
        </div>
      </div>

      {/* Outflow Structure & Discipline Pacts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Outflow Composition */}
        <section className="lg:col-span-6 pact-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A857B]">
                Capital Allocation
              </p>
              <h2 className="text-base font-semibold text-[#141311]">Outflow Composition</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ledger')}
              className="text-xs font-semibold text-[#1B4332] hover:underline"
            >
              Full Ledger
            </button>
          </div>

          <div className="space-y-3.5">
            {breakdownRows.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#8A857B]">
                No outflows recorded for this cycle yet. Log an entry to see capital allocation.
              </div>
            ) : (
              breakdownRows.map((row) => {
                const pct =
                  cash.totalOutflows > 0 ? Math.round((row.amount / cash.totalOutflows) * 100) : 0;
                return (
                  <div key={row.label}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-[#141311]">{row.label}</span>
                      <span className="font-mono-num text-[#5E5A52]">
                        {formatCurrency(row.amount, currency)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#F1EFEA] overflow-hidden">
                      <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {cash.shockOutflows > 0 && (
            <div className="mt-5 pt-4 border-t border-[#E5E1D8] text-xs text-[#5E5A52]">
              Unplanned shocks accounted for{' '}
              <span className="font-mono-num font-semibold text-[#991B1B]">
                {formatCurrency(cash.shockOutflows, currency)}
              </span>{' '}
              this cycle — isolated from baseline lifestyle spend.
            </div>
          )}
        </section>

        {/* Discipline Pacts */}
        <section className="lg:col-span-6 pact-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A857B]">
                Behavioral Guardrails
              </p>
              <h2 className="text-base font-semibold text-[#141311]">Active Discipline Pacts</h2>
            </div>
            <button
              type="button"
              onClick={() => setAddingPact((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#141311] px-2.5 py-1 rounded-lg border border-[#E5E1D8] hover:bg-[#F1EFEA]"
            >
              <Plus className="w-3.5 h-3.5" />
              New Pact
            </button>
          </div>

          {addingPact && (
            <form onSubmit={handleAddPact} className="mb-4 p-3.5 rounded-xl bg-[#F8F7F4] border border-[#E5E1D8] space-y-2.5">
              <input
                type="text"
                required
                placeholder="Rule title (e.g. Zero impulse spend above KES 1,500)"
                value={pactTitle}
                onChange={(e) => setPactTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#E5E1D8] rounded-lg focus:outline-none focus:border-[#141311]"
              />
              <input
                type="text"
                placeholder="Enforcement detail"
                value={pactDesc}
                onChange={(e) => setPactDesc(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#E5E1D8] rounded-lg focus:outline-none focus:border-[#141311]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddingPact(false)}
                  className="px-3 py-1.5 text-xs text-[#5E5A52]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-[#141311] text-white text-xs font-semibold"
                >
                  Lock Pact
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {state.pacts.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#8A857B]">
                No discipline pacts set yet. Add a personal financial rule to track your streak.
              </div>
            ) : (
              state.pacts.map((pact) => (
                <div
                  key={pact.id}
                  className="p-3.5 rounded-xl bg-[#F8F7F4] border border-[#E5E1D8] flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Target className="w-3.5 h-3.5 text-[#1B4332] shrink-0" />
                      <p className="text-sm font-semibold text-[#141311] truncate">{pact.title}</p>
                    </div>
                    <p className="text-xs text-[#5E5A52] mt-1 leading-relaxed">{pact.description}</p>
                    <p className="text-[11px] font-mono-num text-[#8A857B] mt-1.5 uppercase tracking-wider">
                      {pact.streakDays}d streak · {pact.cadence}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => checkInPact(pact.id)}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E1D8] text-xs font-semibold text-[#1B4332] hover:bg-[#EBF3EE] hover:border-[#C6DFD0] transition-colors"
                    title="Log daily check-in"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Honor
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
