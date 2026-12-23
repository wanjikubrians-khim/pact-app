'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Download,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  computeCashSummary,
  exportTransactionsToCsv,
  formatCurrency,
  formatTransactionTimestamp,
  getTransactionFee,
  parseCsvToTransactions,
  parseSubEndpointId,
  resolveEndpointName,
  sortTransactionsNewestFirst,
} from '@/lib/finance';
import { formatCycleLabel } from '@/lib/seed';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { TransactionClassification } from '@/lib/types';

interface LedgerViewProps {
  onOpenQuickLog: () => void;
  initialWalletFilter?: string;
}

export function LedgerView({ onOpenQuickLog, initialWalletFilter = 'all' }: LedgerViewProps) {
  const {
    state,
    deleteTransaction,
    importTransactions,
    addRecurringBill,
    markBillPaid,
    markBillsPaidBatch,
    deleteRecurringBill,
  } = usePact();
  const { toast, confirm } = useFeedback();
  const { currency, activeCycle, hideBalances } = state.settings;

  const [tab, setTab] = useState<'transactions' | 'bills'>('transactions');
  const [kindFilter, setKindFilter] = useState<'all' | 'inflow' | 'outflow' | 'transfer' | 'fees'>('all');
  const [walletFilter, setWalletFilter] = useState<string>(initialWalletFilter);
  const [query, setQuery] = useState('');

  useEffect(() => {
    setWalletFilter(initialWalletFilter);
  }, [initialWalletFilter]);
  const [showAddBill, setShowAddBill] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState('5');
  const [billWalletId, setBillWalletId] = useState<string>(state.wallets[0]?.id ?? 'w-mpesa');

  const unpaidBills = state.recurringBills.filter((b) => b.lastPaidCycle !== activeCycle);
  const unpaidBillsTotal = unpaidBills.reduce((sum, b) => sum + b.amount, 0);

  const summary = computeCashSummary(state.transactions, state.debts, state.settings);

  const mask = (amount: number, compact = false) =>
    hideBalances ? `${currency} •••••` : formatCurrency(amount, currency, compact);

  const cycleTransactions = useMemo(
    () =>
      sortTransactionsNewestFirst(
        state.transactions.filter((t) => t.cycleKey === activeCycle)
      ),
    [state.transactions, activeCycle]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cycleTransactions.filter((tx) => {
      if (kindFilter === 'fees') {
        if (getTransactionFee(tx) <= 0) return false;
      } else if (kindFilter !== 'all' && tx.kind !== kindFilter) {
        return false;
      }
      if (walletFilter !== 'all') {
        const srcRaw = tx.walletId ?? state.wallets[0]?.id;
        const srcParent = parseSubEndpointId(srcRaw)?.walletId ?? srcRaw;
        const dstParent = parseSubEndpointId(tx.toWalletId)?.walletId ?? tx.toWalletId;
        if (srcParent !== walletFilter && dstParent !== walletFilter) return false;
      }
      if (q && !`${tx.title} ${tx.notes ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [cycleTransactions, kindFilter, walletFilter, query, state.wallets]);

  const handleExportCsv = () => {
    if (cycleTransactions.length === 0) return;
    const csv = exportTransactionsToCsv(cycleTransactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pact-${activeCycle}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Exported CSV', description: `${cycleTransactions.length} entries saved.`, tone: 'success' });
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsvToTransactions(text, activeCycle);
    e.target.value = '';
    if (parsed.length === 0) {
      toast({ title: 'No valid rows found', description: 'Check your CSV format.', tone: 'error' });
      return;
    }
    const ok = await confirm({
      title: `Import ${parsed.length} transactions?`,
      description: `Add ${parsed.length} rows from "${file.name}" into ${formatCycleLabel(activeCycle)}?`,
      confirmLabel: 'Import',
      tone: 'emerald',
    });
    if (!ok) return;
    importTransactions(parsed);
    toast({ title: 'Imported', description: `${parsed.length} entries added.`, tone: 'success' });
  };

  const handleAddBill = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(billAmount);
    if (!billTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    addRecurringBill({
      title: billTitle.trim(),
      amount: amt,
      dueDay: Math.max(1, Math.min(31, Number(billDueDay) || 1)),
      classification: 'essential' as TransactionClassification,
      lastPaidCycle: null,
    });
    toast({ title: 'Bill saved', description: billTitle.trim(), tone: 'success' });
    setBillTitle('');
    setBillAmount('');
    setShowAddBill(false);
  };

  return (
    <div className="space-y-5 max-w-xl mx-auto lg:max-w-3xl">
      {/* Clean Header */}
      <div className="flex items-center justify-between px-1">
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Ledger</h1>
        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-9 w-9 rounded-full bg-white border border-slate-200/80 flex items-center justify-center text-slate-600"
            aria-label="Import CSV"
          >
            <Upload className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={cycleTransactions.length === 0}
            className="h-9 w-9 rounded-full bg-white border border-slate-200/80 flex items-center justify-center text-slate-600 disabled:opacity-35"
            aria-label="Export CSV"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={tab === 'transactions' ? onOpenQuickLog : () => setShowAddBill((v) => !v)}
            className="h-9 w-9 rounded-full bg-[#0B0F17] text-white flex items-center justify-center"
            aria-label={tab === 'transactions' ? 'Add transaction' : 'Add bill'}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Segmented Control */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-200/70">
        <button
          type="button"
          onClick={() => setTab('transactions')}
          className={`py-2 rounded-xl text-xs font-semibold transition-all ${
            tab === 'transactions' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
          }`}
        >
          Transactions
        </button>
        <button
          type="button"
          onClick={() => setTab('bills')}
          className={`py-2 rounded-xl text-xs font-semibold transition-all ${
            tab === 'bills' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
          }`}
        >
          Monthly Bills
        </button>
      </div>

      {tab === 'transactions' ? (
        <>
          {/* Compact Summary Pill with Dedicated Transaction Costs */}
          <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs px-3 py-3.5 grid grid-cols-4 gap-1 text-center">
            <div>
              <p className="text-[11px] text-slate-400">In</p>
              <p className="font-mono-num text-xs sm:text-sm font-semibold text-emerald-600 mt-0.5">
                {mask(summary.totalInflows, true)}
              </p>
            </div>
            <div className="border-l border-slate-100">
              <p className="text-[11px] text-slate-400">Out</p>
              <p className="font-mono-num text-xs sm:text-sm font-semibold text-slate-900 mt-0.5">
                {mask(summary.totalOutflows, true)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setKindFilter((k) => (k === 'fees' ? 'all' : 'fees'))}
              className="border-x border-slate-100 hover:bg-amber-50/60 rounded-lg transition-colors"
              title="Tap to filter all transactions with fees"
            >
              <p className="text-[11px] text-amber-600 font-medium">
                Fees ({summary.feeCount})
              </p>
              <p className="font-mono-num text-xs sm:text-sm font-semibold text-amber-700 mt-0.5">
                {mask(summary.totalFees, true)}
              </p>
            </button>
            <div>
              <p className="text-[11px] text-slate-400">Left</p>
              <p className="font-mono-num text-xs sm:text-sm font-semibold text-slate-900 mt-0.5">
                {mask(summary.cashInHand, true)}
              </p>
            </div>
          </div>

          {/* Wallet Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setWalletFilter('all')}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold ${
                walletFilter === 'all'
                  ? 'bg-[#0B0F17] text-white'
                  : 'bg-white border border-slate-200/80 text-slate-500'
              }`}
            >
              All Wallets
            </button>
            {state.wallets.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setWalletFilter(w.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold ${
                  walletFilter === w.id
                    ? 'bg-[#0B0F17] text-white'
                    : 'bg-white border border-slate-200/80 text-slate-500'
                }`}
              >
                {w.name}
              </button>
            ))}
          </div>

          {/* Quiet Search + Filter */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200/80 rounded-2xl focus:outline-none focus:border-slate-400"
              />
            </div>
            <div className="inline-flex bg-white border border-slate-200/80 rounded-2xl p-1">
              {(['all', 'inflow', 'outflow', 'transfer', 'fees'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`px-2 py-1.5 rounded-xl text-xs font-semibold ${
                    kindFilter === k ? 'bg-slate-900 text-white' : 'text-slate-500'
                  }`}
                >
                  {k === 'all'
                    ? 'All'
                    : k === 'inflow'
                      ? 'In'
                      : k === 'outflow'
                        ? 'Out'
                        : k === 'transfer'
                          ? 'Move'
                          : 'Fees'}
                </button>
              ))}
            </div>
          </div>

          {/* Grouped List */}
          <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-400">
                No transactions for {formatCycleLabel(activeCycle)}.
              </div>
            ) : (
              filtered.map((tx) => {
                const wLabel = resolveEndpointName(state.wallets, tx.walletId);
                const destLabel = tx.toWalletId
                  ? resolveEndpointName(state.wallets, tx.toWalletId)
                  : null;
                return (
                  <div
                    key={tx.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                          tx.kind === 'inflow'
                            ? 'bg-emerald-50 text-emerald-600'
                            : tx.kind === 'transfer'
                              ? 'bg-indigo-50 text-indigo-600'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {tx.kind === 'inflow' ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : tx.kind === 'transfer' ? (
                          <ArrowLeftRight className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{tx.title}</p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {tx.kind === 'transfer' && destLabel
                            ? `${wLabel ?? 'Wallet'} to ${destLabel}`
                            : wLabel ?? 'Wallet'}{' '}
                          · <span className="font-mono-num">{formatTransactionTimestamp(tx)}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <p
                          className={`font-mono-num text-sm font-semibold ${
                            tx.kind === 'inflow'
                              ? 'text-emerald-600'
                              : tx.kind === 'transfer'
                                ? 'text-indigo-600'
                                : 'text-slate-900'
                          }`}
                        >
                          {tx.kind === 'inflow' ? '+' : tx.kind === 'transfer' ? '' : '-'}
                          {mask(tx.amount)}
                        </p>
                        {getTransactionFee(tx) > 0 && tx.classification !== 'fees' && (
                          <p className="text-[10px] font-mono-num text-amber-600">
                            Fee {mask(getTransactionFee(tx))}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirm({
                            title: 'Delete transaction?',
                            description: `Remove "${tx.title}"?`,
                            confirmLabel: 'Delete',
                            tone: 'danger',
                          });
                          if (!ok) return;
                          deleteTransaction(tx.id);
                          toast({ title: 'Deleted', description: tx.title, tone: 'info' });
                        }}
                        className="p-1.5 text-slate-300 hover:text-rose-500"
                        aria-label={`Delete ${tx.title}`}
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
        <div className="space-y-4">
          {unpaidBills.length > 0 && (
            <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-slate-400">Pay from</p>
                  <div className="flex items-center gap-1.5 mt-1.5 overflow-x-auto">
                    {state.wallets.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setBillWalletId(w.id)}
                        className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold ${
                          billWalletId === w.id
                            ? 'bg-[#0B0F17] text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {w.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {unpaidBills.length > 1 && (
                <button
                  type="button"
                  onClick={async () => {
                    const fromName = resolveEndpointName(state.wallets, billWalletId);
                    const ok = await confirm({
                      title: `Pay all ${unpaidBills.length} due bills?`,
                      description: `Logs ${formatCurrency(unpaidBillsTotal, currency)} total from ${fromName} in ${formatCycleLabel(activeCycle)}.`,
                      confirmLabel: `Pay ${formatCurrency(unpaidBillsTotal, currency, true)}`,
                      tone: 'emerald',
                    });
                    if (!ok) return;
                    markBillsPaidBatch(
                      unpaidBills.map((b) => b.id),
                      billWalletId
                    );
                    toast({
                      title: 'All due bills paid',
                      description: `${unpaidBills.length} bills paid from ${fromName}.`,
                      tone: 'success',
                    });
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                >
                  Batch Pay All Due ({unpaidBills.length}) · {mask(unpaidBillsTotal)}
                </button>
              )}
            </div>
          )}

          {showAddBill && (
            <form
              onSubmit={handleAddBill}
              className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-3 shadow-xs"
            >
              <input
                type="text"
                required
                placeholder="Bill name (e.g. Rent, Wi-Fi)"
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  min="1"
                  placeholder={`Amount (${currency})`}
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                />
                <input
                  type="number"
                  min="1"
                  max="31"
                  placeholder="Due day"
                  value={billDueDay}
                  onChange={(e) => setBillDueDay(e.target.value)}
                  className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
              >
                Add Bill
              </button>
            </form>
          )}

          <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
            {state.recurringBills.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-400">
                No monthly bills added yet. Tap + to track recurring essentials.
              </div>
            ) : (
              state.recurringBills.map((bill) => {
                const paid = bill.lastPaidCycle === activeCycle;
                return (
                  <div key={bill.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{bill.title}</p>
                      <p className="text-[11px] text-slate-400">Day {bill.dueDay}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-sm font-semibold text-slate-900">
                        {mask(bill.amount)}
                      </span>
                      {paid ? (
                        <span className="h-8 px-2.5 rounded-full bg-emerald-50 text-emerald-600 text-xs font-semibold inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          Paid
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirm({
                              title: `Mark "${bill.title}" paid?`,
                              description: `Logs ${formatCurrency(bill.amount, currency)} in ${formatCycleLabel(activeCycle)}.`,
                              confirmLabel: 'Mark Paid',
                              tone: 'emerald',
                            });
                            if (!ok) return;
                            markBillPaid(bill.id, billWalletId);
                            toast({
                              title: 'Marked paid',
                              description: `${bill.title} from ${resolveEndpointName(state.wallets, billWalletId)}`,
                              tone: 'success',
                            });
                          }}
                          className="h-8 px-3 rounded-full bg-slate-900 text-white text-xs font-semibold"
                        >
                          Pay
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirm({
                            title: 'Delete bill?',
                            description: `Remove "${bill.title}"?`,
                            confirmLabel: 'Delete',
                            tone: 'danger',
                          });
                          if (!ok) return;
                          deleteRecurringBill(bill.id);
                          toast({ title: 'Bill removed', tone: 'info' });
                        }}
                        className="p-1.5 text-slate-300 hover:text-rose-500"
                        aria-label={`Delete ${bill.title}`}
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
