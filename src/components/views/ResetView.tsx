'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Lock, Unlock } from 'lucide-react';
import { computeResetSummary, formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';

export function ResetView() {
  const {
    state,
    updateResetIncome,
    updateBucketBudget,
    toggleResetLock,
    executeResetPlan,
  } = usePact();
  const { currency } = state.settings;
  const plan = state.resetPlan;
  const summary = computeResetSummary(plan);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A857B]">
            Zero-Based Allocation · {plan.cycleKey}
          </p>
          <h1 className="font-editorial text-4xl text-[#141311] mt-1">{plan.title}</h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleResetLock}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5E1D8] bg-white text-xs font-semibold text-[#141311] hover:bg-[#F1EFEA]"
          >
            {plan.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            {plan.isLocked ? 'Unlock Edits' : 'Lock Plan'}
          </button>
          <button
            type="button"
            onClick={executeResetPlan}
            disabled={!summary.isZeroBasedBalanced}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-semibold hover:bg-[#143326] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {plan.executedAt ? 'Reset Executed' : 'Execute Reset'}
          </button>
        </div>
      </div>

      {/* Zero-Based Summary Card */}
      <div className="pact-card p-5 grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A857B]">
            Net Payday Income ({currency})
          </label>
          {plan.isLocked ? (
            <p className="font-mono-num text-2xl font-semibold text-[#141311] mt-1">
              {formatCurrency(plan.netIncome, currency)}
            </p>
          ) : (
            <input
              type="number"
              min={0}
              step={500}
              value={plan.netIncome}
              onChange={(e) => updateResetIncome(Number(e.target.value) || 0)}
              className="mt-1.5 w-full px-3 py-2 font-mono-num text-lg font-semibold bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
            />
          )}
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A857B]">
            Allocated Across P1–P5
          </p>
          <p className="font-mono-num text-2xl font-semibold text-[#141311] mt-1">
            {formatCurrency(summary.totalAllocated, currency)}
          </p>
          <p className="text-xs text-[#5E5A52] mt-0.5">{summary.percentAllocated}% assigned</p>
        </div>

        <div
          className={`p-3.5 rounded-xl border ${
            summary.isZeroBasedBalanced
              ? 'bg-[#EBF3EE] border-[#C6DFD0] text-[#1B4332]'
              : summary.isOverAllocated
                ? 'bg-[#FCECEC] border-[#F0CACA] text-[#991B1B]'
                : 'bg-[#FBF1E6] border-[#EED3B3] text-[#9A5012]'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">
            Unallocated Remainder
          </p>
          <p className="font-mono-num text-xl font-semibold mt-0.5">
            {formatCurrency(summary.unallocated, currency)}
          </p>
          <p className="text-[11px] mt-0.5">
            {summary.isZeroBasedBalanced
              ? 'Every shilling assigned. Ready to execute.'
              : summary.isOverAllocated
                ? 'Over-allocated. Trim lower priority buckets.'
                : 'Assign remaining balance to hit 100%.'}
          </p>
        </div>
      </div>

      {/* Priority Stack P1 -> P5 */}
      <div className="space-y-3">
        {plan.buckets.map((bucket) => {
          const share =
            plan.netIncome > 0 ? Math.round((bucket.budgetAmount / plan.netIncome) * 100) : 0;
          const variance = summary.bucketVariances[bucket.id];
          const hasVariance = variance && Math.abs(variance.variance) > 0.01;

          return (
            <div key={bucket.id} className="pact-card p-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono-num font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#141311] text-[#F8F7F4]">
                      {bucket.priorityLabel}
                    </span>
                    <span className="text-xs font-mono-num text-[#8A857B]">{share}% of net</span>
                  </div>
                  <h2 className="text-base font-semibold text-[#141311]">{bucket.name}</h2>
                  <p className="text-xs text-[#5E5A52]">{bucket.details}</p>
                </div>

                <div className="sm:text-right shrink-0">
                  {plan.isLocked ? (
                    <p className="font-mono-num text-xl font-semibold text-[#141311]">
                      {formatCurrency(bucket.budgetAmount, currency)}
                    </p>
                  ) : (
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={bucket.budgetAmount}
                      onChange={(e) =>
                        updateBucketBudget(bucket.id, Number(e.target.value) || 0)
                      }
                      className="w-40 px-3 py-1.5 text-right font-mono-num text-base font-semibold bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
                    />
                  )}
                </div>
              </div>

              {/* Line items */}
              {bucket.lineItems.length > 0 && (
                <div className="mt-4 pt-3.5 border-t border-[#E5E1D8] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {bucket.lineItems.map((li) => (
                    <div
                      key={li.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F8F7F4] text-xs"
                    >
                      <span className="text-[#5E5A52] truncate pr-2">{li.label}</span>
                      <span className="font-mono-num font-medium text-[#141311] shrink-0">
                        {formatCurrency(li.amount, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Automatic Sub-item Variance Detector */}
              {hasVariance && (
                <div className="mt-3 flex items-center gap-2 text-xs text-[#9A5012] bg-[#FBF1E6] border border-[#EED3B3] rounded-xl px-3 py-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Line items sum to{' '}
                    <strong className="font-mono-num">
                      {formatCurrency(variance.lineItemSum, currency)}
                    </strong>{' '}
                    ({variance.variance > 0 ? '+' : ''}
                    <strong className="font-mono-num">
                      {formatCurrency(variance.variance, currency)}
                    </strong>{' '}
                    vs locked bucket target).
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
