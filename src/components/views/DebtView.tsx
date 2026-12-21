'use client';

import React, { useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import {
  computeDebtSummary,
  computeWalletBalances,
  formatCurrency,
  resolveEndpointName,
} from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { DebtItem } from '@/lib/types';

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
  const walletSummary = computeWalletBalances(state.wallets, state.transactions);

  const [tab, setTab] = useState<'debts' | 'cooldown'>('debts');
  const [showAdd, setShowAdd] = useState(false);

  // Add debt form
  const [creditor, setCreditor] = useState('');
  const [principal, setPrincipal] = useState('');
  const [dueLabel, setDueLabel] = useState('Next payday');
  const [hasDailyFee, setHasDailyFee] = useState(false);

  // Single Pay Debt Sheet
  const [payingDebt, setPayingDebt] = useState<DebtItem | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payWalletId, setPayWalletId] = useState<string>(state.wallets[0]?.id ?? 'w-mpesa');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Batch Pay Sheet
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchAmounts, setBatchAmounts] = useState<Record<string, number>>({});

  // Cooldown form
  const [coolTitle, setCoolTitle] = useState('');
  const [coolAmount, setCoolAmount] = useState('');
  const [coolHours, setCoolHours] = useState<24 | 48 | 72>(48);

  const mask = (amount: number, compact = false) =>
    hideBalances ? `${currency} •••••` : formatCurrency(amount, currency, compact);

  const activeDebts = summary.prioritizedDebts.filter(
    (d) => d.status === 'active' && d.principal - d.paidAmount > 0
  );

  const openPaySheet = (debt: DebtItem) => {
    const remaining = Math.max(0, Number((debt.principal - debt.paidAmount).toFixed(2)));
    setPayingDebt(debt);
    setPayAmount(remaining > 0 ? String(remaining) : '');
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayWalletId(state.wallets[0]?.id ?? 'w-mpesa');
  };

  const openBatchSheet = () => {
    const initial: Record<string, number> = {};
    for (const d of activeDebts) {
      initial[d.id] = Math.max(0, Number((d.principal - d.paidAmount).toFixed(2)));
    }
    setBatchAmounts(initial);
    setPayDate(new Date().toISOString().slice(0, 10));
    setBatchOpen(true);
  };

  const handleSubmitSinglePay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingDebt) return;
    const remaining = Math.max(0, Number((payingDebt.principal - payingDebt.paidAmount).toFixed(2)));
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;

    const applied = Math.min(remaining, amt);
    const fromName = resolveEndpointName(state.wallets, payWalletId);
    logDebtPayment(payingDebt.id, applied, payWalletId, payDate);
    toast({
      title: applied >= remaining ? 'Debt cleared' : 'Payment recorded',
      description: `${payingDebt.creditor} · ${formatCurrency(applied, currency)} from ${fromName}`,
      tone: 'success',
    });
    setPayingDebt(null);
  };

  const batchEntries = Object.entries(batchAmounts).filter(([, amt]) => amt > 0);
  const batchTotal = batchEntries.reduce((sum, [, amt]) => sum + amt, 0);

  const handleSubmitBatchPay = () => {
    if (batchEntries.length === 0) return;
    const fromName = resolveEndpointName(state.wallets, payWalletId);
    logBatchDebtPayments(
      batchEntries.map(([debtId, amount]) => ({ debtId, amount })),
      payWalletId,
      payDate
    );
    toast({
      title: 'Batch payment recorded',
      description: `${batchEntries.length} debts · ${formatCurrency(batchTotal, currency)} from ${fromName}`,
      tone: 'success',
    });
    setBatchOpen(false);
    setBatchAmounts({});
  };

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
              onClick={openBatchSheet}
              className="h-9 px-3.5 rounded-full bg-white border border-slate-200/80 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Pay Multiple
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

          {/* Clean Debt List — Tap Row or Pay Pill */}
          <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
            {summary.prioritizedDebts.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-400">
                No open debts. Tap + to track a loan or overdraft.
              </div>
            ) : (
              summary.prioritizedDebts.map((debt) => {
                const remaining = Math.max(0, Number((debt.principal - debt.paidAmount).toFixed(2)));
                const cleared = debt.status === 'cleared' || remaining <= 0;

                return (
                  <div
                    key={debt.id}
                    onClick={() => openPaySheet(debt)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') openPaySheet(debt);
                    }}
                    className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{debt.creditor}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {cleared
                          ? 'Paid off'
                          : `${debt.paidAmount > 0 ? `Paid ${mask(debt.paidAmount, true)} · ` : ''}${debt.dueLabel}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`font-mono-num text-sm font-semibold ${
                          cleared ? 'text-emerald-600' : 'text-slate-900'
                        }`}
                      >
                        {mask(remaining)}
                      </span>
                      {cleared ? (
                        <span className="h-8 px-2.5 rounded-full bg-emerald-50 text-emerald-600 text-xs font-semibold inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          Paid
                        </span>
                      ) : (
                        <span className="h-8 px-3.5 rounded-full bg-[#0B0F17] text-white text-xs font-semibold inline-flex items-center">
                          Pay
                        </span>
                      )}
                    </div>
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
                      {mask(item.amount)} ·{' '}
                      {item.status === 'cooling' ? `${item.cooldownHours}h pause` : item.status}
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

      {/* Spacious Single Pay Debt Sheet */}
      {payingDebt && (() => {
        const remaining = Math.max(
          0,
          Number((payingDebt.principal - payingDebt.paidAmount).toFixed(2))
        );
        const cleared = payingDebt.status === 'cleared' || remaining <= 0;
        const parsedAmt = Number(payAmount) || 0;
        const willClear = parsedAmt >= remaining && remaining > 0;

        return (
          <div
            className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-slate-950/50 backdrop-blur-[3px] pt-12 px-3 pb-4 sm:p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={`Pay ${payingDebt.creditor}`}
            onClick={() => setPayingDebt(null)}
          >
            <div
              className="w-full sm:max-w-md bg-white rounded-[28px] overflow-hidden shadow-2xl animate-pact-in"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900 truncate">
                    {payingDebt.creditor}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {cleared ? 'Paid in full' : `${mask(remaining)} remaining`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayingDebt(null)}
                  className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!cleared ? (
                <form onSubmit={handleSubmitSinglePay} className="p-5 space-y-5">
                  {/* Amount + Quick Split Chips */}
                  <div className="space-y-2.5">
                    <label className="block text-xs font-medium text-slate-500">
                      How much did you pay?
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      required
                      min="1"
                      max={remaining}
                      step="0.01"
                      placeholder={`0.00 ${currency}`}
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="w-full px-4 py-3.5 text-2xl font-mono-num font-bold bg-slate-50 rounded-2xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                    />
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: '25%', val: Math.round(remaining * 0.25) },
                        { label: '50%', val: Math.round(remaining * 0.5) },
                        { label: '75%', val: Math.round(remaining * 0.75) },
                        { label: 'Full', val: remaining },
                      ].map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => setPayAmount(String(Math.max(1, chip.val)))}
                          className={`py-2 rounded-xl text-xs font-semibold transition-colors ${
                            Number(payAmount) === chip.val
                              ? 'bg-[#0B0F17] text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                          }`}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Paid From Wallet */}
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-slate-500">Paid from</label>
                    <div className="grid grid-cols-2 gap-2">
                      {walletSummary.items.map(({ wallet, liquidBalance }) => (
                        <button
                          key={wallet.id}
                          type="button"
                          onClick={() => setPayWalletId(wallet.id)}
                          className={`px-3.5 py-2.5 rounded-2xl border text-left transition-all ${
                            payWalletId === wallet.id
                              ? 'bg-[#0B0F17] text-white border-[#0B0F17]'
                              : 'bg-slate-50 text-slate-800 border-transparent hover:bg-slate-100'
                          }`}
                        >
                          <p className="text-xs font-semibold truncate">{wallet.name}</p>
                          <p
                            className={`text-[11px] font-mono-num mt-0.5 ${
                              payWalletId === wallet.id ? 'text-slate-300' : 'text-slate-400'
                            }`}
                          >
                            {mask(liquidBalance, true)}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Date */}
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-xs font-medium text-slate-500">Date paid</label>
                    <input
                      type="date"
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="px-3 py-2 text-xs font-mono-num bg-slate-50 rounded-xl text-slate-900 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className={`w-full py-3.5 rounded-2xl text-white text-sm font-bold tracking-tight active:scale-[0.99] transition-all ${
                      willClear ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-[#0B0F17] hover:bg-slate-800'
                    }`}
                  >
                    {willClear
                      ? `Clear Debt · ${formatCurrency(remaining, currency)}`
                      : `Record Payment · ${formatCurrency(parsedAmt, currency)}`}
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Remove debt?',
                        description: `Delete "${payingDebt.creditor}" from your tracker?`,
                        confirmLabel: 'Remove',
                        tone: 'danger',
                      });
                      if (!ok) return;
                      deleteDebt(payingDebt.id);
                      setPayingDebt(null);
                      toast({ title: 'Debt removed', tone: 'info' });
                    }}
                    className="w-full py-1.5 text-xs font-semibold text-rose-500"
                  >
                    Delete Debt
                  </button>
                </form>
              ) : (
                <div className="p-5 space-y-4 text-center">
                  <p className="text-sm text-emerald-600 font-semibold">
                    This debt is completely paid off.
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Remove cleared debt?',
                        description: `Remove "${payingDebt.creditor}" from your list?`,
                        confirmLabel: 'Remove',
                        tone: 'danger',
                      });
                      if (!ok) return;
                      deleteDebt(payingDebt.id);
                      setPayingDebt(null);
                      toast({ title: 'Removed', tone: 'info' });
                    }}
                    className="w-full py-3 rounded-2xl bg-slate-100 text-xs font-semibold text-rose-600"
                  >
                    Remove from List
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Clean Batch Pay Sheet */}
      {batchOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-slate-950/50 backdrop-blur-[3px] pt-12 px-3 pb-4 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Pay Multiple Debts"
          onClick={() => setBatchOpen(false)}
        >
          <div
            className="w-full sm:max-w-md max-h-[84dvh] bg-white rounded-[28px] overflow-hidden flex flex-col shadow-2xl animate-pact-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-base font-bold text-slate-900">Pay Multiple Debts</h2>
                <p className="text-xs text-slate-400">
                  Total selected: <span className="font-mono-num font-semibold text-slate-700">{mask(batchTotal)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBatchOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Select debts */}
              <div className="space-y-2">
                {activeDebts.map((debt) => {
                  const remaining = Math.max(0, Number((debt.principal - debt.paidAmount).toFixed(2)));
                  const checked = debt.id in batchAmounts;
                  return (
                    <div
                      key={debt.id}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors ${
                        checked ? 'bg-slate-50 border-slate-900/20' : 'bg-white border-slate-200/70'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setBatchAmounts((prev) => {
                            const next = { ...prev };
                            if (debt.id in next) delete next[debt.id];
                            else next[debt.id] = remaining;
                            return next;
                          })
                        }
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <span
                          className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {debt.creditor}
                          </p>
                          <p className="text-[11px] font-mono-num text-slate-400">
                            Owed {mask(remaining)}
                          </p>
                        </div>
                      </button>

                      {checked && (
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
                          className="w-24 px-2.5 py-1.5 text-right text-xs font-mono-num bg-white border border-slate-200 rounded-xl shrink-0"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Wallet picker */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500">Paid from</p>
                <div className="grid grid-cols-2 gap-2">
                  {walletSummary.items.map(({ wallet, liquidBalance }) => (
                    <button
                      key={wallet.id}
                      type="button"
                      onClick={() => setPayWalletId(wallet.id)}
                      className={`px-3.5 py-2.5 rounded-2xl border text-left transition-all ${
                        payWalletId === wallet.id
                          ? 'bg-[#0B0F17] text-white border-[#0B0F17]'
                          : 'bg-slate-50 text-slate-800 border-transparent'
                      }`}
                    >
                      <p className="text-xs font-semibold truncate">{wallet.name}</p>
                      <p
                        className={`text-[11px] font-mono-num mt-0.5 ${
                          payWalletId === wallet.id ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {mask(liquidBalance, true)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={batchEntries.length === 0}
                onClick={handleSubmitBatchPay}
                className="w-full py-3.5 rounded-2xl bg-emerald-600 text-white text-sm font-bold disabled:opacity-40"
              >
                Pay {batchEntries.length} Selected · {formatCurrency(batchTotal, currency)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
