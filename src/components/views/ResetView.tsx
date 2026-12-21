'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, Plus, Trash2, Unlock, X } from 'lucide-react';
import { computeResetSummary, formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import { ProportionalBar } from '@/components/charts/Charts';

const BUCKET_COLORS = ['#059669', '#0F172A', '#4F46E5', '#0D9488', '#D97706', '#E11D48'];

export function ResetView() {
  const {
    state,
    updateResetIncome,
    addResetBucket,
    updateBucketBudget,
    addBucketLineItem,
    deleteBucketLineItem,
    deleteResetBucket,
    toggleResetLock,
    executeResetPlan,
  } = usePact();
  const { toast, confirm } = useFeedback();
  const { currency } = state.settings;
  const plan = state.resetPlan;
  const summary = computeResetSummary(plan);

  const [showAddBucket, setShowAddBucket] = useState(false);
  const [bucketName, setBucketName] = useState('');
  const [priorityLabel, setPriorityLabel] = useState('P1 — Immediate');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [details, setDetails] = useState('');

  const [addingLineFor, setAddingLineFor] = useState<string | null>(null);
  const [lineLabel, setLineLabel] = useState('');
  const [lineAmount, setLineAmount] = useState('');

  const handleAddBucket = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(budgetAmount);
    if (!bucketName.trim() || !Number.isFinite(amt) || amt < 0) return;

    addResetBucket({
      priorityRank: plan.buckets.length + 1,
      priorityLabel: priorityLabel.trim() || `P${plan.buckets.length + 1}`,
      name: bucketName.trim(),
      budgetAmount: amt,
      details: details.trim(),
      lineItems: [],
    });
    toast({
      title: 'Priority bucket added',
      description: `${bucketName.trim()} · ${formatCurrency(amt, currency)}.`,
      tone: 'success',
    });

    setBucketName('');
    setBudgetAmount('');
    setDetails('');
    setPriorityLabel(`P${plan.buckets.length + 2}`);
    setShowAddBucket(false);
  };

  const handleAddLine = (bucketId: string) => {
    const amt = Number(lineAmount);
    if (!lineLabel.trim() || !Number.isFinite(amt) || amt <= 0) return;
    addBucketLineItem(bucketId, lineLabel, amt);
    setLineLabel('');
    setLineAmount('');
    setAddingLineFor(null);
  };

  const barSegments = plan.buckets.map((b, idx) => ({
    id: b.id,
    label: b.name,
    amount: b.budgetAmount,
    color: BUCKET_COLORS[idx % BUCKET_COLORS.length],
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">
            Zero-Based Payday Allocator
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            {plan.title}
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!plan.isLocked && (
            <button
              type="button"
              onClick={() => setShowAddBucket((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Bucket
            </button>
          )}
          <button
            type="button"
            onClick={toggleResetLock}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            {plan.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            {plan.isLocked ? 'Unlock' : 'Lock'}
          </button>
          <button
            type="button"
            onClick={async () => {
              const ok = await confirm({
                title: 'Execute Payday Reset?',
                description: `Lock and execute your 100% zero-based plan for ${formatCurrency(plan.netIncome, currency)} across ${plan.buckets.length} priority buckets?`,
                confirmLabel: 'Execute Reset',
                tone: 'emerald',
              });
              if (!ok) return;
              executeResetPlan();
              toast({
                title: 'Payday Reset executed',
                description: `${formatCurrency(plan.netIncome, currency)} locked across P1–P${plan.buckets.length}.`,
                tone: 'success',
              });
            }}
            disabled={!summary.isZeroBasedBalanced}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {plan.executedAt ? 'Executed' : 'Execute Reset'}
          </button>
        </div>
      </div>

      {/* Zero-Based Summary Card with Proportional Bar */}
      <div className="pact-card p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Net Payday Income ({currency})
            </label>
            {plan.isLocked ? (
              <p className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
                {formatCurrency(plan.netIncome, currency)}
              </p>
            ) : (
              <input
                type="number"
                min={0}
                step={500}
                value={plan.netIncome || ''}
                placeholder="0.00"
                onChange={(e) => updateResetIncome(Number(e.target.value) || 0)}
                className="mt-1.5 w-full px-3.5 py-2 font-mono-num text-lg font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
              />
            )}
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Allocated
            </p>
            <p className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
              {formatCurrency(summary.totalAllocated, currency)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{summary.percentAllocated}% assigned</p>
          </div>

          <div
            className={`p-4 rounded-2xl border ${
              summary.isZeroBasedBalanced
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : summary.isOverAllocated
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-75">
              Unallocated Remainder
            </p>
            <p className="font-mono-num text-xl font-bold mt-0.5">
              {formatCurrency(summary.unallocated, currency)}
            </p>
            <p className="text-[11px] mt-0.5 opacity-80">
              {plan.netIncome <= 0
                ? 'Enter net income to begin.'
                : summary.isZeroBasedBalanced
                  ? 'Balanced to zero. Ready to execute.'
                  : summary.isOverAllocated
                    ? 'Over-allocated. Trim lower priority tiers.'
                    : 'Assign remaining balance to hit 100%.'}
            </p>
          </div>
        </div>

        <ProportionalBar segments={barSegments} total={Math.max(plan.netIncome, summary.totalAllocated)} />
      </div>

      {/* Add Bucket Form */}
      {showAddBucket && !plan.isLocked && (
        <form onSubmit={handleAddBucket} className="pact-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">New Priority Bucket</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Priority (e.g. P1 — Immediate)"
              value={priorityLabel}
              onChange={(e) => setPriorityLabel(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
            />
            <input
              type="text"
              required
              placeholder="Bucket Name (e.g. Debt Wipeout)"
              value={bucketName}
              onChange={(e) => setBucketName(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
            />
            <input
              type="number"
              required
              min="0"
              step="100"
              placeholder={`Ceiling (${currency})`}
              value={budgetAmount}
              onChange={(e) => setBudgetAmount(e.target.value)}
              className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
            />
            <input
              type="text"
              placeholder="Strategy note (optional)"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="sm:col-span-3 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddBucket(false)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              Save Bucket
            </button>
          </div>
        </form>
      )}

      {/* Priority Stack */}
      {plan.buckets.length === 0 ? (
        <div className="pact-card p-12 text-center space-y-3">
          <p className="text-sm font-bold text-slate-800">Build your zero-based payday stack</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Enter your net salary above, then add priority buckets (P1 Debt, P2 Essentials, P3
            Growth, P4 Safety Vault, P5 Buffer) with line-item ceilings.
          </p>
          {!plan.isLocked && (
            <button
              type="button"
              onClick={() => setShowAddBucket(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First Bucket
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {plan.buckets.map((bucket, idx) => {
            const share =
              plan.netIncome > 0 ? Math.round((bucket.budgetAmount / plan.netIncome) * 100) : 0;
            const variance = summary.bucketVariances[bucket.id];
            const hasVariance = variance && Math.abs(variance.variance) > 0.01;
            const color = BUCKET_COLORS[idx % BUCKET_COLORS.length];

            return (
              <div key={bucket.id} className="pact-card p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <span className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-slate-700">
                        {bucket.priorityLabel}
                      </span>
                      <span className="text-xs font-mono-num text-slate-400">{share}% of net</span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900">{bucket.name}</h2>
                    {bucket.details && <p className="text-xs text-slate-500">{bucket.details}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {plan.isLocked ? (
                      <p className="font-mono-num text-xl font-bold text-slate-900">
                        {formatCurrency(bucket.budgetAmount, currency)}
                      </p>
                    ) : (
                      <>
                        <input
                          type="number"
                          min={0}
                          step={100}
                          value={bucket.budgetAmount}
                          onChange={(e) =>
                            updateBucketBudget(bucket.id, Number(e.target.value) || 0)
                          }
                          className="w-40 px-3 py-1.5 text-right font-mono-num text-base font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Remove priority bucket?',
                              description: `Delete "${bucket.name}" (${formatCurrency(bucket.budgetAmount, currency)}) from your reset plan?`,
                              confirmLabel: 'Remove',
                              tone: 'danger',
                            });
                            if (!ok) return;
                            deleteResetBucket(bucket.id);
                            toast({ title: 'Bucket removed', description: bucket.name, tone: 'info' });
                          }}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          aria-label={`Remove ${bucket.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Line Items */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {bucket.lineItems.map((li) => (
                      <div
                        key={li.id}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 text-xs group"
                      >
                        <span className="text-slate-600 truncate pr-2">{li.label}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono-num font-semibold text-slate-900">
                            {formatCurrency(li.amount, currency)}
                          </span>
                          {!plan.isLocked && (
                            <button
                              type="button"
                              onClick={() => deleteBucketLineItem(bucket.id, li.id)}
                              className="text-slate-400 hover:text-rose-600"
                              aria-label={`Remove ${li.label}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}

                    {!plan.isLocked &&
                      (addingLineFor === bucket.id ? (
                        <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            placeholder="Line item (e.g. Rent)"
                            value={lineLabel}
                            onChange={(e) => setLineLabel(e.target.value)}
                            className="flex-1 min-w-[140px] px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                          />
                          <input
                            type="number"
                            min="1"
                            placeholder="Amount"
                            value={lineAmount}
                            onChange={(e) => setLineAmount(e.target.value)}
                            className="w-28 px-3 py-1.5 text-xs font-mono-num bg-slate-50 border border-slate-200 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddLine(bucket.id)}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingLineFor(null)}
                            className="px-2 py-1.5 text-xs text-slate-500"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAddingLineFor(bucket.id)}
                          className="flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-dashed border-slate-300 text-xs font-semibold text-slate-500 hover:text-slate-900 hover:border-slate-400"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Line Item
                        </button>
                      ))}
                  </div>

                  {hasVariance && (
                    <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                      <span>
                        Line items total{' '}
                        <strong className="font-mono-num">
                          {formatCurrency(variance.lineItemSum, currency)}
                        </strong>{' '}
                        ({variance.variance > 0 ? '+' : ''}
                        <strong className="font-mono-num">
                          {formatCurrency(variance.variance, currency)}
                        </strong>{' '}
                        against locked bucket ceiling).
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
