'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { computeDebtSummary, formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';

export function DebtView() {
  const {
    state,
    addDebt,
    logDebtPayment,
    deleteDebt,
    addCooldownItem,
    resolveCooldownItem,
    deleteCooldownItem,
  } = usePact();
  const { toast, confirm } = useFeedback();
  const { currency } = state.settings;
  const summary = computeDebtSummary(state.debts);

  const [subTab, setSubTab] = useState<'debts' | 'cooldown'>('debts');

  // Debt form
  const [showAdd, setShowAdd] = useState(false);
  const [creditor, setCreditor] = useState('');
  const [principal, setPrincipal] = useState('');
  const [interestTerms, setInterestTerms] = useState('0% Interest');
  const [dueLabel, setDueLabel] = useState('Next Payday');
  const [hasDailyFee, setHasDailyFee] = useState(false);

  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');

  // Cooldown form
  const [coolTitle, setCoolTitle] = useState('');
  const [coolAmount, setCoolAmount] = useState('');
  const [coolHours, setCoolHours] = useState<24 | 48 | 72>(48);
  const [coolReason, setCoolReason] = useState('');

  const moneyDefended = state.cooldowns
    .filter((c) => c.status === 'defended')
    .reduce((sum, c) => sum + c.amount, 0);

  const handleAddDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(principal);
    if (!creditor.trim() || !Number.isFinite(numeric) || numeric <= 0) return;

    addDebt({
      creditor: creditor.trim(),
      principal: numeric,
      paidAmount: 0,
      interestTerms: interestTerms.trim() || '0% Interest',
      hasDailyFee,
      dueLabel: dueLabel.trim() || 'Next Payday',
      status: 'active',
    });
    toast({
      title: 'Debt facility tracked',
      description: `${creditor.trim()} · ${formatCurrency(numeric, currency)}.`,
      tone: hasDailyFee ? 'warning' : 'info',
    });

    setCreditor('');
    setPrincipal('');
    setHasDailyFee(false);
    setShowAdd(false);
  };

  const handleConfirmPayment = (debtId: string, creditorName: string, remaining: number) => {
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const applied = Math.min(remaining, amt);
    logDebtPayment(debtId, applied);
    toast({
      title: applied >= remaining ? 'Facility cleared in full' : 'Debt payment logged',
      description: `${creditorName} · ${formatCurrency(applied, currency)} recorded to ledger.`,
      tone: 'success',
    });
    setPayingId(null);
    setPayAmount('');
  };

  const handleAddCooldown = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(coolAmount);
    if (!coolTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    addCooldownItem({
      title: coolTitle,
      amount: amt,
      cooldownHours: coolHours,
      reason: coolReason,
    });
    toast({
      title: `Locked in ${coolHours}h cooldown vault`,
      description: `${coolTitle.trim()} · ${formatCurrency(amt, currency)}.`,
      tone: 'info',
    });
    setCoolTitle('');
    setCoolAmount('');
    setCoolReason('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-rose-600">
            Capital Defense
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Debt & Cooldowns
          </h1>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-slate-200/70">
          <button
            type="button"
            onClick={() => setSubTab('debts')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              subTab === 'debts' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Debt Wipeout ({summary.activeCount})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('cooldown')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
              subTab === 'cooldown' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Impulse Vault ({state.cooldowns.filter((c) => c.status === 'cooling').length})
          </button>
        </div>
      </div>

      {subTab === 'debts' ? (
        <>
          {/* Summary Card */}
          <div className="pact-card p-6 grid grid-cols-1 sm:grid-cols-3 gap-5 items-center">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Remaining Debt
              </p>
              <p className="font-mono-num text-3xl font-extrabold text-slate-900 mt-1">
                {formatCurrency(summary.totalRemaining, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Cleared So Far
              </p>
              <p className="font-mono-num text-xl font-bold text-emerald-600 mt-1">
                {formatCurrency(summary.totalPaid, currency)}
              </p>
              <div className="mt-2 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${summary.progressPercent}%` }}
                />
              </div>
            </div>
            <div className="sm:text-right flex sm:flex-col items-center sm:items-end justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Progress
                </p>
                <p className="font-mono-num text-2xl font-bold text-slate-900 mt-0.5">
                  {summary.progressPercent}%
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdd((v) => !v)}
                className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Facility
              </button>
            </div>
          </div>

          {/* Add Debt Form */}
          {showAdd && (
            <form onSubmit={handleAddDebt} className="pact-card p-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Track Creditor or Overdraft</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Creditor / Facility (e.g. Fuliza, Personal Loan)"
                  value={creditor}
                  onChange={(e) => setCreditor(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
                />
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  placeholder={`Principal (${currency})`}
                  value={principal}
                  onChange={(e) => setPrincipal(e.target.value)}
                  className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
                />
                <input
                  type="text"
                  placeholder="Interest / Terms"
                  value={interestTerms}
                  onChange={(e) => setInterestTerms(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
                />
                <input
                  type="text"
                  placeholder="Target Due Date"
                  value={dueLabel}
                  onChange={(e) => setDueLabel(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasDailyFee}
                  onChange={(e) => setHasDailyFee(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Accrues daily maintenance fee (pin to top of wipeout queue)
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                >
                  Save Facility
                </button>
              </div>
            </form>
          )}

          {/* Debt List */}
          <div className="space-y-3">
            {summary.prioritizedDebts.length === 0 ? (
              <div className="pact-card p-12 text-center space-y-2">
                <p className="text-sm font-bold text-slate-800">Zero active debts tracked</p>
                <p className="text-xs text-slate-400">
                  Add a loan or overdraft facility whenever you need a structured Day 1 wipeout
                  plan.
                </p>
              </div>
            ) : (
              summary.prioritizedDebts.map((debt) => {
                const remaining = Math.max(0, Number((debt.principal - debt.paidAmount).toFixed(2)));
                const pct =
                  debt.principal > 0
                    ? Math.min(100, Math.round((debt.paidAmount / debt.principal) * 100))
                    : 100;
                const isCleared = debt.status === 'cleared' || remaining <= 0;

                return (
                  <div key={debt.id} className="pact-card p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-base font-bold text-slate-900">{debt.creditor}</h2>
                          {isCleared ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" />
                              Cleared
                            </span>
                          ) : debt.hasDailyFee ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200/70">
                              <AlertTriangle className="w-3 h-3" />
                              Daily Fee Bleed
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {debt.interestTerms} · Due {debt.dueLabel}
                        </p>
                      </div>

                      <div className="sm:text-right shrink-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Remaining
                        </p>
                        <p className="font-mono-num text-2xl font-bold text-slate-900">
                          {formatCurrency(remaining, currency)}
                        </p>
                        <p className="text-[11px] font-mono-num text-slate-400">
                          of {formatCurrency(debt.principal, currency)}
                        </p>
                      </div>
                    </div>

                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isCleared
                            ? 'bg-emerald-500'
                            : debt.hasDailyFee
                              ? 'bg-rose-500'
                              : 'bg-slate-900'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {!isCleared ? (
                        payingId === debt.id ? (
                          <div className="flex items-center gap-2 flex-wrap">
                            <input
                              type="number"
                              min="1"
                              max={remaining}
                              step="0.01"
                              placeholder={`Amount (max ${remaining})`}
                              value={payAmount}
                              onChange={(e) => setPayAmount(e.target.value)}
                              className="w-40 px-3 py-1.5 text-xs font-mono-num bg-slate-50 border border-slate-200 rounded-xl"
                            />
                            <button
                              type="button"
                              onClick={() => handleConfirmPayment(debt.id, debt.creditor, remaining)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setPayingId(null)}
                              className="px-2 py-1.5 text-xs text-slate-500"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setPayingId(debt.id);
                                setPayAmount(String(remaining));
                              }}
                              className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                            >
                              Log Payment
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await confirm({
                                  title: `Clear "${debt.creditor}" in full?`,
                                  description: `Logs a ${formatCurrency(remaining, currency)} debt repayment outflow in your ledger and marks this facility cleared.`,
                                  confirmLabel: 'Clear in Full',
                                  tone: 'emerald',
                                });
                                if (!ok) return;
                                logDebtPayment(debt.id, remaining);
                                toast({
                                  title: 'Debt wiped out',
                                  description: `${debt.creditor} cleared in full.`,
                                  tone: 'success',
                                });
                              }}
                              className="px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                            >
                              Clear in Full
                            </button>
                          </div>
                        )
                      ) : (
                        <span className="text-xs font-semibold text-emerald-700">
                          Settled and logged to ledger.
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirm({
                            title: 'Remove debt facility?',
                            description: `Delete "${debt.creditor}" from your debt tracker?`,
                            confirmLabel: 'Remove',
                            tone: 'danger',
                          });
                          if (!ok) return;
                          deleteDebt(debt.id);
                          toast({ title: 'Facility removed', description: debt.creditor, tone: 'info' });
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        aria-label={`Remove ${debt.creditor}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        /* Impulse Cooldown Vault */
        <div className="space-y-5">
          <div className="pact-metal p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-400">
                Money Defended
              </p>
              <p className="font-mono-num text-3xl sm:text-4xl font-bold mt-1">
                {formatCurrency(moneyDefended, currency)}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Capital protected by pausing non-essential purchases for 24–72 hours.
              </p>
            </div>
            <ShieldCheck className="w-10 h-10 text-emerald-400 shrink-0 hidden sm:block" />
          </div>

          <form onSubmit={handleAddCooldown} className="pact-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Park an Impulse Purchase</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Item you want to buy..."
                value={coolTitle}
                onChange={(e) => setCoolTitle(e.target.value)}
                className="sm:col-span-2 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
              />
              <input
                type="number"
                required
                min="1"
                step="0.01"
                placeholder={`Cost (${currency})`}
                value={coolAmount}
                onChange={(e) => setCoolAmount(e.target.value)}
                className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
              />
              <select
                value={coolHours}
                onChange={(e) => setCoolHours(Number(e.target.value) as 24 | 48 | 72)}
                className="px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value={24}>24h Cooldown</option>
                <option value={48}>48h Cooldown</option>
                <option value={72}>72h Cooldown</option>
              </select>
              <input
                type="text"
                placeholder="Why wait? (optional)"
                value={coolReason}
                onChange={(e) => setCoolReason(e.target.value)}
                className="sm:col-span-3 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                Lock in Vault
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {state.cooldowns.length === 0 ? (
              <div className="pact-card p-10 text-center text-xs text-slate-400">
                No items in cooldown. Whenever you feel an impulse buy coming, lock it here for 48
                hours first.
              </div>
            ) : (
              state.cooldowns.map((item) => {
                const unlockDate = new Date(item.unlocksAt);
                const isCooling = item.status === 'cooling';
                return (
                  <div
                    key={item.id}
                    className="pact-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900">{item.title}</p>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            item.status === 'defended'
                              ? 'bg-emerald-50 text-emerald-700'
                              : item.status === 'purchased'
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {item.status === 'cooling'
                            ? `${item.cooldownHours}h Lock`
                            : item.status === 'defended'
                              ? 'Defended'
                              : 'Purchased'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        <span className="font-mono-num font-semibold text-slate-800">
                          {formatCurrency(item.amount, currency)}
                        </span>
                        {isCooling
                          ? ` · Unlocks ${unlockDate.toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : ''}
                        {item.reason ? ` · ${item.reason}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isCooling && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              resolveCooldownItem(item.id, 'defended');
                              toast({
                                title: 'Capital defended',
                                description: `Skipped "${item.title}" · +${formatCurrency(item.amount, currency)} defended.`,
                                tone: 'success',
                              });
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500"
                          >
                            Skip & Defend
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await confirm({
                                title: `Purchase "${item.title}"?`,
                                description: `Release from cooldown and log ${formatCurrency(item.amount, currency)} as a flex outflow?`,
                                confirmLabel: 'Buy & Log',
                              });
                              if (!ok) return;
                              resolveCooldownItem(item.id, 'purchased');
                              toast({
                                title: 'Purchase logged',
                                description: `${item.title} · ${formatCurrency(item.amount, currency)}.`,
                                tone: 'info',
                              });
                            }}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
                          >
                            Buy & Log
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteCooldownItem(item.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
