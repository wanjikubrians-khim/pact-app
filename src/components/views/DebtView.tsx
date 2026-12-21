'use client';

import React, { useState } from 'react';
import { Check, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { computeDebtSummary, formatCurrency, resolveEndpointName } from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';

export function DebtView() {
  const {
    state,
    addDebt,
    logDebtPayment,
    logBatchDebtPayments,
    deleteDebt,
    addCooldownItem,
    resolveCooldownItem,
    deleteCooldownItem,
  } = usePact();
  const { toast, confirm } = useFeedback();
  const { currency, hideBalances } = state.settings;
  const summary = computeDebtSummary(state.debts);

  const [tab, setTab] = useState<'debts' | 'cooldown'>('debts');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [creditor, setCreditor] = useState('');
  const [principal, setPrincipal] = useState('');
  const [dueLabel, setDueLabel] = useState('Next payday');
  const [hasDailyFee, setHasDailyFee] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payWalletId, setPayWalletId] = useState<string>(state.wallets[0]?.id ?? 'w-mpesa');

  // Batch pay mode
  const [batchMode, setBatchMode] = useState(false);
  const [batchAmounts, setBatchAmounts] = useState<Record<string, number>>({});

  const activeDebts = summary.prioritizedDebts.filter(
    (d) => d.status === 'active' && d.principal - d.paidAmount > 0
  );

  const toggleBatchMode = () => {
    if (batchMode) {
      setBatchMode(false);
      setBatchAmounts({});
      return;
    }
    const initial: Record<string, number> = {};
    for (const d of activeDebts) {
      initial[d.id] = Math.max(0, Number((d.principal - d.paidAmount).toFixed(2)));
    }
    setBatchAmounts(initial);
    setExpandedId(null);
    setBatchMode(true);
  };

  const toggleBatchDebt = (debtId: string, remaining: number) => {
    setBatchAmounts((prev) => {
      const next = { ...prev };
      if (debtId in next) {
        delete next[debtId];
      } else {
        next[debtId] = remaining;
      }
      return next;
    });
  };

  const batchSelectedEntries = Object.entries(batchAmounts).filter(([, amt]) => amt > 0);
  const batchTotal = batchSelectedEntries.reduce((sum, [, amt]) => sum + amt, 0);

  const handleConfirmBatchPay = async () => {
    if (batchSelectedEntries.length === 0) return;
    const fromName = resolveEndpointName(state.wallets, payWalletId);
    const ok = await confirm({
      title: `Pay ${batchSelectedEntries.length} debts at once?`,
      description: `Logs ${formatCurrency(batchTotal, currency)} total from ${fromName} across ${batchSelectedEntries.length} facilities.`,
      confirmLabel: `Pay ${formatCurrency(batchTotal, currency, true)}`,
      tone: 'emerald',
    });
    if (!ok) return;
    logBatchDebtPayments(
      batchSelectedEntries.map(([debtId, amount]) => ({ debtId, amount })),
      payWalletId
    );
    toast({
      title: 'Batch payment complete',
      description: `${batchSelectedEntries.length} debts paid (${formatCurrency(batchTotal, currency)}) from ${fromName}.`,
      tone: 'success',
    });
    setBatchMode(false);
    setBatchAmounts({});
  };

  const [coolTitle, setCoolTitle] = useState('');
  const [coolAmount, setCoolAmount] = useState('');
  const [coolHours, setCoolHours] = useState<24 | 48 | 72>(48);

  const mask = (amount: number) =>
    hideBalances ? `${currency} •••••` : formatCurrency(amount, currency);

  const handleAddDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(principal);
    if (!creditor.trim() || !Number.isFinite(num) || num <= 0) return;
    addDebt({
      creditor: creditor.trim(),
      principal: num,
      paidAmount: 0,
      interestTerms: hasDailyFee ? 'Daily fee' : '0% interest',
      hasDailyFee,
      dueLabel: dueLabel.trim() || 'Next payday',
      status: 'active',
    });
    toast({ title: 'Debt added', description: creditor.trim(), tone: 'success' });
    setCreditor('');
    setPrincipal('');
    setHasDailyFee(false);
    setShowAdd(false);
  };

  const handleAddCooldown = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(coolAmount);
    if (!coolTitle.trim() || !Number.isFinite(num) || num <= 0) return;
    addCooldownItem({ title: coolTitle, amount: num, cooldownHours: coolHours });
    toast({ title: `Paused for ${coolHours}h`, description: coolTitle.trim(), tone: 'info' });
    setCoolTitle('');
    setCoolAmount('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-5 max-w-xl mx-auto lg:max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between px-1">
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Debts</h1>
        <div className="flex items-center gap-1.5">
          {tab === 'debts' && activeDebts.length > 1 && (
            <button
              type="button"
              onClick={toggleBatchMode}
              className={`h-9 px-3.5 rounded-full text-xs font-semibold transition-colors ${
                batchMode
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-slate-200/80 text-slate-700'
              }`}
            >
              {batchMode ? 'Done' : 'Batch Pay'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="h-9 w-9 rounded-full bg-[#0B0F17] text-white flex items-center justify-center"
            aria-label="Add item"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Segmented Control */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-200/70">
        <button
          type="button"
          onClick={() => {
            setTab('debts');
            setShowAdd(false);
          }}
          className={`py-2 rounded-xl text-xs font-semibold transition-all ${
            tab === 'debts' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
          }`}
        >
          Balances
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('cooldown');
            setShowAdd(false);
          }}
          className={`py-2 rounded-xl text-xs font-semibold transition-all ${
            tab === 'cooldown' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
          }`}
        >
          Cooldown
        </button>
      </div>

      {tab === 'debts' ? (
        <>
          {/* Calm Total Card */}
          <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs p-5 space-y-3">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="text-xs text-slate-400">Remaining</p>
                <p className="font-mono-num text-2xl font-bold text-slate-900 mt-0.5">
                  {mask(summary.totalRemaining)}
                </p>
              </div>
              <p className="text-xs font-medium text-emerald-600">{summary.progressPercent}% paid</p>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${summary.progressPercent}%` }}
              />
            </div>
          </div>

          {showAdd && (
            <form
              onSubmit={handleAddDebt}
              className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-3 shadow-xs"
            >
              <input
                type="text"
                required
                placeholder="Who or what (e.g. Nick, Fuliza)"
                value={creditor}
                onChange={(e) => setCreditor(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  min="1"
                  placeholder={`Amount (${currency})`}
                  value={principal}
                  onChange={(e) => setPrincipal(e.target.value)}
                  className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Due date"
                  value={dueLabel}
                  onChange={(e) => setDueLabel(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600 px-1">
                <input
                  type="checkbox"
                  checked={hasDailyFee}
                  onChange={(e) => setHasDailyFee(e.target.checked)}
                />
                Daily fee applies
              </label>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
              >
                Save Debt
              </button>
            </form>
          )}

          {/* Batch Pay Controls */}
          {batchMode && (
            <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-3 shadow-xs animate-pact-in">
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-slate-400">Pay selected debts from</p>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {state.wallets.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setPayWalletId(w.id)}
                      className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                        payWalletId === w.id
                          ? 'bg-[#0B0F17] text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {w.name}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                disabled={batchSelectedEntries.length === 0}
                onClick={handleConfirmBatchPay}
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold disabled:opacity-40"
              >
                Pay {batchSelectedEntries.length} Selected · {formatCurrency(batchTotal, currency)}
              </button>
            </div>
          )}

          {/* Grouped Debts Card */}
          <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
            {summary.prioritizedDebts.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-400">
                No open debts. Tap + to track a loan or overdraft.
              </div>
            ) : (
              summary.prioritizedDebts.map((debt) => {
                const remaining = Math.max(0, Number((debt.principal - debt.paidAmount).toFixed(2)));
                const isOpen = !batchMode && expandedId === debt.id;
                const cleared = debt.status === 'cleared' || remaining <= 0;
                const isChecked = debt.id in batchAmounts;

                return (
                  <div key={debt.id}>
                    {batchMode && !cleared ? (
                      <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => toggleBatchDebt(debt.id, remaining)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <span
                            className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              isChecked
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isChecked && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {debt.creditor}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Owed {mask(remaining)}
                            </p>
                          </div>
                        </button>
                        {isChecked && (
                          <input
                            type="number"
                            min="1"
                            max={remaining}
                            value={batchAmounts[debt.id] ?? remaining}
                            onChange={(e) =>
                              setBatchAmounts((prev) => ({
                                ...prev,
                                [debt.id]: Math.min(remaining, Math.max(0, Number(e.target.value) || 0)),
                              }))
                            }
                            className="w-24 px-2.5 py-1.5 text-right text-xs font-mono-num bg-slate-50 border border-slate-200 rounded-xl shrink-0"
                          />
                        )}
                      </div>
                    ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedId(isOpen ? null : debt.id);
                        setPayAmount(String(remaining));
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{debt.creditor}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {cleared ? 'Paid off' : `${debt.interestTerms} · ${debt.dueLabel}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-mono-num text-sm font-semibold ${
                            cleared ? 'text-emerald-600' : 'text-slate-900'
                          }`}
                        >
                          {mask(remaining)}
                        </span>
                        <ChevronRight
                          className={`w-4 h-4 text-slate-300 transition-transform ${
                            isOpen ? 'rotate-90' : ''
                          }`}
                        />
                      </div>
                    </button>
                    )}

                    {isOpen && (
                      <div className="px-4 pb-4 pt-3 bg-slate-50/70 border-t border-slate-100 space-y-3">
                        {!cleared ? (
                          <>
                            {/* Pay from wallet pills */}
                            <div className="space-y-1.5">
                              <p className="text-[11px] font-medium text-slate-400">Paid from</p>
                              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                                {state.wallets.map((w) => (
                                  <button
                                    key={w.id}
                                    type="button"
                                    onClick={() => setPayWalletId(w.id)}
                                    className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                                      payWalletId === w.id
                                        ? 'bg-[#0B0F17] text-white'
                                        : 'bg-white border border-slate-200 text-slate-600'
                                    }`}
                                  >
                                    {w.name}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-1">
                                <input
                                  type="number"
                                  min="1"
                                  max={remaining}
                                  value={payAmount}
                                  onChange={(e) => setPayAmount(e.target.value)}
                                  className="w-28 px-3 py-1.5 text-xs font-mono-num bg-white border border-slate-200 rounded-xl"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const amt = Number(payAmount);
                                    if (!Number.isFinite(amt) || amt <= 0) return;
                                    const applied = Math.min(remaining, amt);
                                    const fromName = resolveEndpointName(state.wallets, payWalletId);
                                    logDebtPayment(debt.id, applied, payWalletId);
                                    toast({
                                      title: 'Payment logged',
                                      description: `${debt.creditor} · ${formatCurrency(applied, currency)} from ${fromName}`,
                                      tone: 'success',
                                    });
                                    setExpandedId(null);
                                  }}
                                  className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                                >
                                  Pay
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const fromName = resolveEndpointName(state.wallets, payWalletId);
                                    const ok = await confirm({
                                      title: `Clear "${debt.creditor}"?`,
                                      description: `Logs ${formatCurrency(remaining, currency)} from ${fromName} in your ledger.`,
                                      confirmLabel: 'Clear',
                                      tone: 'emerald',
                                    });
                                    if (!ok) return;
                                    logDebtPayment(debt.id, remaining, payWalletId);
                                    toast({
                                      title: 'Cleared',
                                      description: `${debt.creditor} paid from ${fromName}`,
                                      tone: 'success',
                                    });
                                    setExpandedId(null);
                                  }}
                                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                                >
                                  Clear
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  const ok = await confirm({
                                    title: 'Remove debt?',
                                    description: `Delete "${debt.creditor}"?`,
                                    confirmLabel: 'Remove',
                                    tone: 'danger',
                                  });
                                  if (!ok) return;
                                  deleteDebt(debt.id);
                                  toast({ title: 'Removed', tone: 'info' });
                                }}
                                className="p-1.5 text-slate-400 hover:text-rose-600"
                                aria-label="Delete debt"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-emerald-600 font-medium">Paid in full</span>
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await confirm({
                                  title: 'Remove debt?',
                                  description: `Delete "${debt.creditor}"?`,
                                  confirmLabel: 'Remove',
                                  tone: 'danger',
                                });
                                if (!ok) return;
                                deleteDebt(debt.id);
                                toast({ title: 'Removed', tone: 'info' });
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600"
                              aria-label="Delete debt"
                            >
                              <Trash2 className="w-4 h-4" />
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
        </>
      ) : (
        <div className="space-y-4">
          {showAdd && (
            <form
              onSubmit={handleAddCooldown}
              className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-3 shadow-xs"
            >
              <input
                type="text"
                required
                placeholder="What do you want to pause?"
                value={coolTitle}
                onChange={(e) => setCoolTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  min="1"
                  placeholder={`Price (${currency})`}
                  value={coolAmount}
                  onChange={(e) => setCoolAmount(e.target.value)}
                  className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                />
                <select
                  value={coolHours}
                  onChange={(e) => setCoolHours(Number(e.target.value) as 24 | 48 | 72)}
                  className="px-3 py-2.5 text-sm bg-slate-50 rounded-xl"
                >
                  <option value={24}>24 hours</option>
                  <option value={48}>48 hours</option>
                  <option value={72}>72 hours</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
              >
                Start Cooldown
              </button>
            </form>
          )}

          <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
            {state.cooldowns.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-400">
                Park impulse buys here for 48 hours before deciding.
              </div>
            ) : (
              state.cooldowns.map((item) => (
                <div key={item.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{item.title}</p>
                    <p className="text-[11px] text-slate-400 font-mono-num">
                      {mask(item.amount)} · {item.status === 'cooling' ? `${item.cooldownHours}h pause` : item.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.status === 'cooling' && (
                      <button
                        type="button"
                        onClick={() => {
                          resolveCooldownItem(item.id, 'defended');
                          toast({ title: 'Skipped & saved', description: item.title, tone: 'success' });
                        }}
                        className="h-8 px-3 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold"
                      >
                        Skip
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteCooldownItem(item.id)}
                      className="p-1.5 text-slate-300 hover:text-rose-500"
                      aria-label="Delete cooldown"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
