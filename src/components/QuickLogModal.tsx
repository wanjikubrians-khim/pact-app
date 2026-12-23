'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Check, ChevronDown, ChevronRight, X } from 'lucide-react';
import {
  computeWalletBalances,
  findDuplicateTransaction,
  formatCurrency,
  getLocalTimeHHMM,
  makeSubEndpointId,
  resolveEndpointName,
} from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { TransactionClassification, TransactionKind, TransactionStatus } from '@/lib/types';

interface QuickLogModalProps {
  open: boolean;
  onClose: () => void;
  initialKind?: TransactionKind;
  initialWalletId?: string;
  initialToWalletId?: string;
}

const OUTFLOW_CLASSES: { value: TransactionClassification; label: string }[] = [
  { value: 'essential', label: 'Essential' },
  { value: 'upgrade', label: 'Upgrade' },
  { value: 'shock', label: 'Emergency' },
  { value: 'family', label: 'Family' },
  { value: 'growth', label: 'Growth' },
  { value: 'savings', label: 'Savings' },
  { value: 'debt_repayment', label: 'Debt Payment' },
  { value: 'fees', label: 'Fees & Charges' },
  { value: 'flex', label: 'Personal' },
];

const INFLOW_CLASSES: { value: TransactionClassification; label: string }[] = [
  { value: 'income', label: 'Salary / Income' },
  { value: 'debt_draw', label: 'Loan / Overdraft' },
];

export function QuickLogModal({
  open,
  onClose,
  initialKind = 'outflow',
  initialWalletId,
  initialToWalletId,
}: QuickLogModalProps) {
  const { state, addTransaction } = usePact();
  const { toast, confirm } = useFeedback();

  const defaultFrom = initialWalletId ?? state.wallets[0]?.id ?? 'w-mpesa';
  const defaultTo =
    state.wallets.find((w) => w.id !== defaultFrom)?.id ?? state.wallets[0]?.id ?? 'w-cash';

  const [kind, setKind] = useState<TransactionKind>(initialKind);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [transferFee, setTransferFee] = useState('');
  const [walletId, setWalletId] = useState<string>(defaultFrom);
  const [toWalletId, setToWalletId] = useState<string>(defaultTo);
  const [classification, setClassification] = useState<TransactionClassification>('essential');
  const [status, setStatus] = useState<TransactionStatus>('paid');
  const [occurredOn, setOccurredOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [occurredTime, setOccurredTime] = useState(() => getLocalTimeHHMM());
  const [notes, setNotes] = useState('');
  const [openPicker, setOpenPicker] = useState<'from' | 'to' | null>(null);
  const [expandedGroup, setExpandedGroup] = useState<string>('wallets');

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setOpenPicker(null);
    setOccurredTime(getLocalTimeHHMM());
    const nextFrom = initialWalletId ?? state.wallets[0]?.id ?? 'w-mpesa';
    const parentMpesa = state.wallets.find((w) => w.id === nextFrom && w.type === 'mpesa');
    const firstMpesaSub = parentMpesa?.subAccounts?.find((s) => s.kind !== 'loan');
    const nextTo =
      initialToWalletId ??
      (initialKind === 'transfer' && parentMpesa && firstMpesaSub
        ? makeSubEndpointId(parentMpesa.id, firstMpesaSub.id)
        : state.wallets.find((w) => w.id !== nextFrom)?.id ?? state.wallets[0]?.id ?? 'w-cash');
    setWalletId(nextFrom);
    setToWalletId(nextTo);
  }, [open, initialKind, initialWalletId, initialToWalletId, state.wallets]);

  if (!open) return null;

  const walletBalances = computeWalletBalances(state.wallets, state.transactions);
  const fromBalance = walletBalances.endpointBalances[walletId] ?? 0;
  const toBalance = walletBalances.endpointBalances[toWalletId] ?? 0;

  const pickerGroups = [
    {
      id: 'wallets',
      label: 'Wallets',
      options: state.wallets.map((w) => ({
        id: w.id,
        name: w.subAccounts && w.subAccounts.length > 0 ? `${w.name} (Main)` : w.name,
        balance: walletBalances.endpointBalances[w.id] ?? 0,
      })),
    },
    ...state.wallets
      .filter((w) => (w.subAccounts ?? []).some((s) => s.kind !== 'loan'))
      .map((w) => ({
        id: `grp-${w.id}`,
        label: w.type === 'bank' ? `${w.name} Accounts` : `${w.name} Services`,
        options: (w.subAccounts ?? [])
          .filter((s) => s.kind !== 'loan')
          .map((s) => {
            const ep = makeSubEndpointId(w.id, s.id);
            return {
              id: ep,
              name: s.name,
              balance: walletBalances.endpointBalances[ep] ?? 0,
            };
          }),
      })),
  ];

  const activePickerValue = openPicker === 'from' ? walletId : toWalletId;
  const handleSelectEndpoint = (epId: string) => {
    if (openPicker === 'from') setWalletId(epId);
    if (openPicker === 'to') setToWalletId(epId);
    setOpenPicker(null);
  };

  const classOptions = kind === 'outflow' ? OUTFLOW_CLASSES : INFLOW_CLASSES;

  const handleKindChange = (nextKind: TransactionKind) => {
    setKind(nextKind);
    if (nextKind === 'outflow') {
      setClassification('essential');
      setStatus('paid');
    } else if (nextKind === 'inflow') {
      setClassification('income');
      setStatus('confirmed');
    } else {
      setClassification('savings');
      setStatus('confirmed');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return;

    const fromWallet = state.wallets.find((w) => w.id === walletId) ?? state.wallets[0];

    if (kind === 'transfer') {
      if (!walletId || !toWalletId || walletId === toWalletId) {
        toast({
          title: 'Choose two different accounts',
          description: 'Select a different source and destination.',
          tone: 'warning',
        });
        return;
      }

      const fromName = resolveEndpointName(state.wallets, walletId);
      const destName = resolveEndpointName(state.wallets, toWalletId);
      const fee = Math.max(0, Number(transferFee) || 0);
      const label = title.trim() || `${fromName} to ${destName}`;

      const dup = findDuplicateTransaction(state.transactions, {
        kind: 'transfer',
        title: label,
        amount: numericAmount,
        occurredOn,
      });
      if (dup) {
        const proceed = await confirm({
          title: 'Possible duplicate transfer',
          description: `Matches "${dup.match.title}" (${formatCurrency(dup.match.amount, state.settings.currency)}) on ${dup.match.occurredOn}. Record it anyway?`,
          confirmLabel: 'Record Anyway',
        });
        if (!proceed) return;
      }

      addTransaction({
        cycleKey: state.settings.activeCycle,
        kind: 'transfer',
        title: label,
        amount: numericAmount,
        classification: 'savings',
        status: 'confirmed',
        occurredOn,
        occurredTime,
        walletId,
        toWalletId,
        transferFee: fee > 0 ? fee : undefined,
        notes: notes.trim() || undefined,
      });

      toast({
        title: 'Transfer recorded',
        description: `${fromName} to ${destName} · ${formatCurrency(numericAmount, state.settings.currency)}${fee > 0 ? ` (+${formatCurrency(fee, state.settings.currency)} fee)` : ''}`,
        tone: 'success',
      });
    } else {
      if (!title.trim()) return;
      const fee = kind === 'outflow' ? Math.max(0, Number(transferFee) || 0) : 0;

      const dup = findDuplicateTransaction(state.transactions, {
        kind,
        title: title.trim(),
        amount: numericAmount,
        occurredOn,
      });
      if (dup) {
        const proceed = await confirm({
          title: 'Possible duplicate entry',
          description: `Matches "${dup.match.title}" (${formatCurrency(dup.match.amount, state.settings.currency)}) on ${dup.match.occurredOn}. Record it anyway?`,
          confirmLabel: 'Record Anyway',
        });
        if (!proceed) return;
      }

      addTransaction({
        cycleKey: state.settings.activeCycle,
        kind,
        title: title.trim(),
        amount: numericAmount,
        classification,
        status,
        occurredOn,
        occurredTime,
        walletId: fromWallet?.id,
        fee: fee > 0 ? fee : undefined,
        notes: notes.trim() || undefined,
      });

      toast({
        title: kind === 'inflow' ? 'Inflow recorded' : 'Outflow recorded',
        description: `${title.trim()} (${fromWallet?.name ?? 'Wallet'}) · ${formatCurrency(numericAmount, state.settings.currency)}${fee > 0 ? ` (+${formatCurrency(fee, state.settings.currency)} fee)` : ''}`,
        tone: 'success',
      });
    }

    setTitle('');
    setAmount('');
    setTransferFee('');
    setNotes('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Record Movement"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white border-t sm:border border-slate-200 rounded-t-[28px] sm:rounded-[28px] overflow-hidden shadow-2xl safe-bottom animate-pact-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Record</h2>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* 3-Way Segmented Control */}
          <div className="grid grid-cols-3 p-1 rounded-2xl bg-slate-100">
            {(['outflow', 'inflow', 'transfer'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => handleKindChange(k)}
                className={`py-2 text-xs font-semibold rounded-xl capitalize transition-all ${
                  kind === k ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                {k === 'outflow' ? 'Spend' : k === 'inflow' ? 'Income' : 'Transfer'}
              </button>
            ))}
          </div>

          {/* Amount */}
          <div>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              required
              placeholder={`0.00 ${state.settings.currency}`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-4 py-3.5 text-2xl font-mono-num font-bold bg-slate-50 rounded-2xl text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          {/* Wallet Selector */}
          {kind === 'transfer' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOpenPicker((p) => (p === 'from' ? null : 'from'))}
                  className={`text-left px-3 py-2 rounded-xl border transition-colors ${
                    openPicker === 'from'
                      ? 'bg-white border-slate-900'
                      : 'bg-slate-50 border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {resolveEndpointName(state.wallets, walletId)}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </div>
                  <p className="text-[11px] font-mono-num text-slate-400 mt-0.5">
                    {formatCurrency(fromBalance, state.settings.currency, true)}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setWalletId(toWalletId);
                    setToWalletId(walletId);
                    setOpenPicker(null);
                  }}
                  className="h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 active:scale-95 transition-transform"
                  aria-label="Swap source and destination accounts"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setOpenPicker((p) => (p === 'to' ? null : 'to'))}
                  className={`text-left px-3 py-2 rounded-xl border transition-colors ${
                    openPicker === 'to'
                      ? 'bg-white border-slate-900'
                      : 'bg-slate-50 border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {resolveEndpointName(state.wallets, toWalletId)}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </div>
                  <p className="text-[11px] font-mono-num text-slate-400 mt-0.5">
                    {formatCurrency(toBalance, state.settings.currency, true)}
                  </p>
                </button>
              </div>

              {/* Compact Collapsible Category Dropdown */}
              {openPicker && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 divide-y divide-slate-200/70 max-h-56 overflow-y-auto">
                  {pickerGroups.map((group) => {
                    const isExpanded = expandedGroup === group.id;
                    return (
                      <div key={group.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedGroup((prev) => (prev === group.id ? '' : group.id))
                          }
                          className="w-full px-3.5 py-2 flex items-center justify-between text-xs font-semibold text-slate-600 hover:bg-slate-100/80"
                        >
                          <span>{group.label}</span>
                          <ChevronRight
                            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                              isExpanded ? 'rotate-90' : ''
                            }`}
                          />
                        </button>
                        {isExpanded && (
                          <div className="bg-white divide-y divide-slate-100">
                            {group.options.map((opt) => {
                              const selected = activePickerValue === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleSelectEndpoint(opt.id)}
                                  className="w-full px-3.5 py-2 flex items-center justify-between text-left hover:bg-slate-50"
                                >
                                  <span className="text-xs font-medium text-slate-900">
                                    {opt.name}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-mono-num text-slate-400">
                                      {formatCurrency(opt.balance, state.settings.currency, true)}
                                    </span>
                                    {selected && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={occurredOn}
                  onChange={(e) => setOccurredOn(e.target.value)}
                  className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                />
                <input
                  type="time"
                  value={occurredTime}
                  onChange={(e) => setOccurredTime(e.target.value)}
                  className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={`Fee (${state.settings.currency}, opt)`}
                  value={transferFee}
                  onChange={(e) => setTransferFee(e.target.value)}
                  className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Note (optional)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <>
              {/* Wallet Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {state.wallets.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setWalletId(w.id)}
                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      walletId === w.id
                        ? 'bg-[#0B0F17] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                    }`}
                  >
                    {w.name}
                  </button>
                ))}
              </div>

              <input
                type="text"
                required
                placeholder="Description (e.g. Groceries, Rent, Salary)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={occurredOn}
                  onChange={(e) => setOccurredOn(e.target.value)}
                  className="px-3 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl text-slate-900 focus:outline-none"
                />
                <input
                  type="time"
                  value={occurredTime}
                  onChange={(e) => setOccurredTime(e.target.value)}
                  className="px-3 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl text-slate-900 focus:outline-none"
                />
              </div>
              <select
                value={classification}
                onChange={(e) => setClassification(e.target.value as TransactionClassification)}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 rounded-xl text-slate-900 focus:outline-none"
              >
                {classOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                {kind === 'outflow' && (
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder={`Tx fee (${state.settings.currency}, opt)`}
                    value={transferFee}
                    onChange={(e) => setTransferFee(e.target.value)}
                    className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                )}
                <input
                  type="text"
                  placeholder="Note (optional)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={`${kind === 'outflow' ? '' : 'col-span-2 '}px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none`}
                />
              </div>
            </>
          )}

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-[#0B0F17] text-white text-sm font-bold tracking-tight hover:bg-slate-800 active:scale-[0.99] transition-all"
          >
            {kind === 'transfer' ? 'Move Money' : 'Save'}
          </button>
        </form>
      </div>
    </div>
  );
}
