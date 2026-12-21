'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { computeDebtSummary, formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';

export function DebtView() {
  const { state, addDebt, logDebtPayment, deleteDebt } = usePact();
  const { currency } = state.settings;
  const summary = computeDebtSummary(state.debts);

  const [showAdd, setShowAdd] = useState(false);
  const [creditor, setCreditor] = useState('');
  const [principal, setPrincipal] = useState('');
  const [interestTerms, setInterestTerms] = useState('0% Interest');
  const [dueLabel, setDueLabel] = useState('Next Payday');
  const [hasDailyFee, setHasDailyFee] = useState(false);

  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');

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

    setCreditor('');
    setPrincipal('');
    setHasDailyFee(false);
    setShowAdd(false);
  };

  const handleConfirmPayment = (debtId: string, remaining: number) => {
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    logDebtPayment(debtId, Math.min(remaining, amt));
    setPayingId(null);
    setPayAmount('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A857B]">
            Zero-Debt Target · Day 1 Payday
          </p>
          <h1 className="font-editorial text-4xl text-[#141311] mt-1">Debt Wipeout</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#141311] text-[#F8F7F4] text-xs font-semibold hover:bg-[#2A2824]"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Facility
        </button>
      </div>

      {/* Summary Banner */}
      <div className="pact-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A857B]">
            Remaining Debt
          </p>
          <p className="font-editorial text-4xl text-[#141311] tabular-nums mt-1">
            {formatCurrency(summary.totalRemaining, currency)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A857B]">
            Cleared So Far
          </p>
          <p className="font-mono-num text-xl font-semibold text-[#1B4332] mt-1">
            {formatCurrency(summary.totalPaid, currency)}
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-[#F1EFEA] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#1B4332] transition-all"
              style={{ width: `${summary.progressPercent}%` }}
            />
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A857B]">
            Wipeout Progress
          </p>
          <p className="font-mono-num text-2xl font-semibold text-[#141311] mt-1">
            {summary.progressPercent}%
          </p>
          <p className="text-xs text-[#5E5A52]">
            {summary.activeCount === 0
              ? 'Zero active debt.'
              : `${summary.activeCount} active · ${summary.dailyFeeCount} daily-fee`}
          </p>
        </div>
      </div>

      {/* Add Debt Form */}
      {showAdd && (
        <form onSubmit={handleAddDebt} className="pact-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#141311]">Track Creditor or Overdraft</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Creditor / Facility (e.g. Fuliza, Personal Loan)"
              value={creditor}
              onChange={(e) => setCreditor(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
            />
            <input
              type="number"
              required
              min="1"
              step="0.01"
              placeholder={`Principal (${currency})`}
              value={principal}
              onChange={(e) => setPrincipal(e.target.value)}
              className="px-3.5 py-2.5 text-sm font-mono-num bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
            />
            <input
              type="text"
              placeholder="Interest / Terms"
              value={interestTerms}
              onChange={(e) => setInterestTerms(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
            />
            <input
              type="text"
              placeholder="Target Due Date"
              value={dueLabel}
              onChange={(e) => setDueLabel(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#5E5A52] cursor-pointer">
            <input
              type="checkbox"
              checked={hasDailyFee}
              onChange={(e) => setHasDailyFee(e.target.checked)}
              className="rounded border-[#D1CCC0]"
            />
            Accrues daily maintenance fee (pin to top of wipeout queue)
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#5E5A52]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#141311] text-white text-xs font-semibold"
            >
              Save Facility
            </button>
          </div>
        </form>
      )}

      {/* Prioritized Debt Cards */}
      <div className="space-y-3">
        {summary.prioritizedDebts.length === 0 ? (
          <div className="pact-card p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#141311]">No active debts tracked.</p>
            <p className="text-xs text-[#8A857B]">
              Add a creditor or overdraft facility if you need a structured wipeout plan.
            </p>
          </div>
        ) : (
          summary.prioritizedDebts.map((debt) => {
          const remaining = Math.max(0, Number((debt.principal - debt.paidAmount).toFixed(2)));
          const pct = debt.principal > 0 ? Math.min(100, Math.round((debt.paidAmount / debt.principal) * 100)) : 100;
          const isCleared = debt.status === 'cleared' || remaining <= 0;

          return (
            <div key={debt.id} className="pact-card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-semibold text-[#141311]">{debt.creditor}</h2>
                    {isCleared ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#EBF3EE] text-[#1B4332]">
                        <CheckCircle2 className="w-3 h-3" />
                        Cleared
                      </span>
                    ) : debt.hasDailyFee ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FCECEC] text-[#991B1B]">
                        <AlertTriangle className="w-3 h-3" />
                        Daily Fee Bleed
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F1EFEA] text-[#5E5A52]">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5E5A52]">
                    {debt.interestTerms} · Due {debt.dueLabel}
                  </p>
                  {debt.notes && <p className="text-xs text-[#8A857B]">{debt.notes}</p>}
                </div>

                <div className="sm:text-right shrink-0">
                  <p className="text-[11px] uppercase tracking-wider text-[#8A857B]">Remaining</p>
                  <p className="font-mono-num text-2xl font-semibold text-[#141311]">
                    {formatCurrency(remaining, currency)}
                  </p>
                  <p className="text-[11px] font-mono-num text-[#8A857B]">
                    of {formatCurrency(debt.principal, currency)}
                  </p>
                </div>
              </div>

              <div className="h-1.5 rounded-full bg-[#F1EFEA] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    isCleared ? 'bg-[#1B4332]' : debt.hasDailyFee ? 'bg-[#991B1B]' : 'bg-[#141311]'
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
                        className="w-40 px-3 py-1.5 text-xs font-mono-num bg-[#F8F7F4] border border-[#E5E1D8] rounded-lg focus:outline-none focus:border-[#141311]"
                      />
                      <button
                        type="button"
                        onClick={() => handleConfirmPayment(debt.id, remaining)}
                        className="px-3 py-1.5 rounded-lg bg-[#1B4332] text-white text-xs font-semibold"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayingId(null)}
                        className="px-2 py-1.5 text-xs text-[#5E5A52]"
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
                        className="px-3.5 py-1.5 rounded-lg bg-[#141311] text-white text-xs font-semibold hover:bg-[#2A2824]"
                      >
                        Log Payment
                      </button>
                      <button
                        type="button"
                        onClick={() => logDebtPayment(debt.id, remaining)}
                        className="px-3 py-1.5 rounded-lg border border-[#C6DFD0] bg-[#EBF3EE] text-[#1B4332] text-xs font-semibold hover:bg-[#DCECE2]"
                      >
                        Clear in Full
                      </button>
                    </div>
                  )
                ) : (
                  <span className="text-xs font-medium text-[#1B4332]">
                    Paid in full and logged to ledger.
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => deleteDebt(debt.id)}
                  className="p-1.5 rounded-lg text-[#A39E93] hover:text-[#991B1B] hover:bg-[#FCECEC]"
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
    </div>
  );
}
