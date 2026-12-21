'use client';

import React, { useState } from 'react';
import { ChevronRight, Lock, Plus, Trash2, Unlock, X } from 'lucide-react';
import { computeResetSummary, formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';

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
  } = usePact();
  const { toast, confirm } = useFeedback();
  const { currency, hideBalances } = state.settings;
  const plan = state.resetPlan;
  const summary = computeResetSummary(plan);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [bucketName, setBucketName] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');

  const [lineLabel, setLineLabel] = useState('');
  const [lineAmount, setLineAmount] = useState('');

  const mask = (amount: number, compact = false) =>
    hideBalances ? `${currency} •••••` : formatCurrency(amount, currency, compact);

  const handleAddBucket = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(budgetAmount);
    if (!bucketName.trim() || !Number.isFinite(amt) || amt < 0) return;
    addResetBucket({
      priorityRank: plan.buckets.length + 1,
      priorityLabel: `P${plan.buckets.length + 1}`,
      name: bucketName.trim(),
      budgetAmount: amt,
      details: '',
      lineItems: [],
    });
    toast({ title: 'Bucket added', description: bucketName.trim(), tone: 'success' });
    setBucketName('');
    setBudgetAmount('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-5 max-w-xl mx-auto lg:max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between px-1">
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Monthly Plan</h1>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleResetLock}
            className="h-9 px-3 rounded-full bg-white border border-slate-200/80 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
          >
            {plan.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            {plan.isLocked ? 'Locked' : 'Edit'}
          </button>
          {!plan.isLocked && (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="h-9 w-9 rounded-full bg-[#0B0F17] text-white flex items-center justify-center"
              aria-label="Add bucket"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Calm Income & Allocation Card */}
      <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-400">Net income</p>
            {plan.isLocked ? (
              <p className="font-mono-num text-2xl font-bold text-slate-900 mt-0.5">
                {mask(plan.netIncome)}
              </p>
            ) : (
              <input
                type="number"
                min={0}
                step={500}
                value={plan.netIncome || ''}
                placeholder="0.00"
                onChange={(e) => updateResetIncome(Number(e.target.value) || 0)}
                className="mt-1 w-44 px-3 py-1.5 font-mono-num text-lg font-bold bg-slate-50 rounded-xl focus:outline-none"
              />
            )}
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-400">Unassigned</p>
            <p
              className={`font-mono-num text-base font-bold mt-0.5 ${
                summary.isZeroBasedBalanced
                  ? 'text-emerald-600'
                  : summary.isOverAllocated
                    ? 'text-rose-600'
                    : 'text-slate-900'
              }`}
            >
              {mask(summary.unallocated)}
            </p>
          </div>
        </div>

        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              summary.isOverAllocated ? 'bg-rose-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${Math.min(100, summary.percentAllocated)}%` }}
          />
        </div>
      </div>

      {/* Add Bucket Sheet */}
      {showAdd && !plan.isLocked && (
        <form
          onSubmit={handleAddBucket}
          className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-3 shadow-xs"
        >
          <input
            type="text"
            required
            placeholder="Category (e.g. Essentials, Debt, Savings)"
            value={bucketName}
            onChange={(e) => setBucketName(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl focus:outline-none"
          />
          <input
            type="number"
            required
            min="0"
            step="100"
            placeholder={`Amount (${currency})`}
            value={budgetAmount}
            onChange={(e) => setBudgetAmount(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
          >
            Add to Plan
          </button>
        </form>
      )}

      {/* Grouped Buckets List */}
      <section className="space-y-2">
        <p className="px-2 text-xs font-semibold text-slate-500">Allocations</p>
        <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
          {plan.buckets.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-slate-400">
              Tap Edit, enter your income, and add your monthly categories.
            </div>
          ) : (
            plan.buckets.map((bucket) => {
              const isOpen = expandedId === bucket.id;
              const variance = summary.bucketVariances[bucket.id];
              const hasDiff = variance && Math.abs(variance.variance) > 0.01;

              return (
                <div key={bucket.id}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : bucket.id)}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{bucket.name}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {bucket.lineItems.length} {bucket.lineItems.length === 1 ? 'item' : 'items'}
                        {hasDiff ? ` · Diff ${formatCurrency(variance.variance, currency, true)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-sm font-semibold text-slate-900">
                        {mask(bucket.budgetAmount)}
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 text-slate-300 transition-transform ${
                          isOpen ? 'rotate-90' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-2 bg-slate-50/70 space-y-3 border-t border-slate-100">
                      {!plan.isLocked && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-500">Target budget</span>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              step={100}
                              value={bucket.budgetAmount}
                              onChange={(e) =>
                                updateBucketBudget(bucket.id, Number(e.target.value) || 0)
                              }
                              className="w-32 px-2.5 py-1 text-right font-mono-num text-xs font-semibold bg-white border border-slate-200 rounded-lg"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await confirm({
                                  title: 'Remove bucket?',
                                  description: `Delete "${bucket.name}" from your plan?`,
                                  confirmLabel: 'Remove',
                                  tone: 'danger',
                                });
                                if (!ok) return;
                                deleteResetBucket(bucket.id);
                                toast({ title: 'Bucket removed', tone: 'info' });
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600"
                              aria-label="Delete bucket"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {bucket.lineItems.length > 0 && (
                        <div className="space-y-1.5">
                          {bucket.lineItems.map((li) => (
                            <div
                              key={li.id}
                              className="flex items-center justify-between text-xs bg-white px-3 py-2 rounded-xl"
                            >
                              <span className="text-slate-600 truncate pr-2">{li.label}</span>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono-num font-medium text-slate-900">
                                  {mask(li.amount)}
                                </span>
                                {!plan.isLocked && (
                                  <button
                                    type="button"
                                    onClick={() => deleteBucketLineItem(bucket.id, li.id)}
                                    className="text-slate-300 hover:text-rose-500"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {!plan.isLocked && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Add item"
                            value={lineLabel}
                            onChange={(e) => setLineLabel(e.target.value)}
                            className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                          />
                          <input
                            type="number"
                            min="1"
                            placeholder="Amount"
                            value={lineAmount}
                            onChange={(e) => setLineAmount(e.target.value)}
                            className="w-24 px-2.5 py-1.5 text-xs font-mono-num bg-white border border-slate-200 rounded-xl"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const amt = Number(lineAmount);
                              if (!lineLabel.trim() || !Number.isFinite(amt) || amt <= 0) return;
                              addBucketLineItem(bucket.id, lineLabel, amt);
                              setLineLabel('');
                              setLineAmount('');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                          >
                            Add
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
