'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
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
  parseCsvToTransactions,
} from '@/lib/finance';
import { formatCycleLabel } from '@/lib/seed';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { TransactionClassification } from '@/lib/types';

interface LedgerViewProps {
  onOpenQuickLog: () => void;
}

type FilterOption = 'all' | 'inflow' | 'outflow' | 'shock' | 'upgrade' | 'essential';

const CLASS_LABELS: Record<TransactionClassification, string> = {
  income: 'Income',
  debt_draw: 'Debt Draw',
  essential: 'Essential',
  upgrade: 'Tier Upgrade',
  shock: 'Shock',
  family: 'Family',
  growth: 'Growth',
  savings: 'Vault',
  debt_repayment: 'Debt Pay',
  flex: 'Flex',
};

const CLASS_DOTS: Record<TransactionClassification, string> = {
  income: 'bg-emerald-500',
  debt_draw: 'bg-amber-500',
  essential: 'bg-slate-800',
  upgrade: 'bg-indigo-500',
  shock: 'bg-rose-500',
  family: 'bg-amber-500',
  growth: 'bg-indigo-600',
  savings: 'bg-emerald-600',
  debt_repayment: 'bg-teal-500',
  flex: 'bg-slate-400',
};

export function LedgerView({ onOpenQuickLog }: LedgerViewProps) {
  const {
    state,
    deleteTransaction,
    importTransactions,
    addRecurringBill,
    markBillPaid,
    deleteRecurringBill,
  } = usePact();
  const { toast, confirm } = useFeedback();
  const { currency, activeCycle } = state.settings;

  const [subTab, setSubTab] = useState<'movements' | 'recurring'>('movements');
  const [filter, setFilter] = useState<FilterOption>('all');
  const [query, setQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Recurring bill form state
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState('5');
  const [billClass, setBillClass] = useState<TransactionClassification>('essential');

  const summary = computeCashSummary(state.transactions, state.debts, state.settings);

  const cycleTransactions = useMemo(
    () => state.transactions.filter((t) => t.cycleKey === activeCycle),
    [state.transactions, activeCycle]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cycleTransactions.filter((tx) => {
      if (filter === 'inflow' && tx.kind !== 'inflow') return false;
      if (filter === 'outflow' && tx.kind !== 'outflow') return false;
      if (filter === 'shock' && tx.classification !== 'shock') return false;
      if (filter === 'upgrade' && tx.classification !== 'upgrade') return false;
      if (filter === 'essential' && tx.classification !== 'essential') return false;
      if (q) {
        const hay = `${tx.title} ${tx.notes ?? ''} ${tx.classification}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cycleTransactions, filter, query]);

  const handleExportCsv = () => {
    const csv = exportTransactionsToCsv(cycleTransactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pact-ledger-${activeCycle}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({
      title: 'Ledger exported',
      description: `Saved ${cycleTransactions.length} entries to pact-ledger-${activeCycle}.csv.`,
      tone: 'success',
    });
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsvToTransactions(text, activeCycle);
    e.target.value = '';
    if (parsed.length === 0) {
      toast({
        title: 'Import skipped',
        description: 'No valid rows found. Use Date,Title,Amount,Kind or Pact CSV format.',
        tone: 'error',
      });
      return;
    }
    const ok = await confirm({
      title: `Import ${parsed.length} ledger entries?`,
      description: `Found ${parsed.length} valid rows in "${file.name}". Import them into ${formatCycleLabel(activeCycle)}?`,
      confirmLabel: `Import ${parsed.length} Rows`,
      tone: 'emerald',
    });
    if (!ok) return;
    importTransactions(parsed);
    toast({
      title: 'CSV imported',
      description: `Added ${parsed.length} entries to ${formatCycleLabel(activeCycle)}.`,
      tone: 'success',
    });
  };

  const handleAddBill = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(billAmount);
    if (!billTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    addRecurringBill({
      title: billTitle.trim(),
      amount: amt,
      dueDay: Math.max(1, Math.min(31, Number(billDueDay) || 1)),
      classification: billClass,
      lastPaidCycle: null,
    });
    toast({
      title: 'Recurring bill added',
      description: `${billTitle.trim()} · ${formatCurrency(amt, currency)} (due day ${billDueDay}).`,
      tone: 'success',
    });
    setBillTitle('');
    setBillAmount('');
  };

  const filters: { id: FilterOption; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'inflow', label: 'Inflows' },
    { id: 'outflow', label: 'Outflows' },
    { id: 'essential', label: 'Essentials' },
    { id: 'upgrade', label: 'Upgrades' },
    { id: 'shock', label: 'Shocks' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-600">
            {formatCycleLabel(activeCycle)}
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Cashflow Ledger
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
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
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={cycleTransactions.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={onOpenQuickLog}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Record
          </button>
        </div>
      </div>

      {/* Segmented Switch: Movements vs Recurring Bills */}
      <div className="inline-flex p-1 rounded-2xl bg-slate-200/70">
        <button
          type="button"
          onClick={() => setSubTab('movements')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            subTab === 'movements' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          Movements ({cycleTransactions.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('recurring')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
            subTab === 'recurring' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          <CalendarClock className="w-3.5 h-3.5" />
          Recurring Bills ({state.recurringBills.length})
        </button>
      </div>

      {subTab === 'movements' ? (
        <>
          {/* Totals */}
          <div className="grid grid-cols-3 gap-3">
            <div className="pact-card p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Inflows
              </p>
              <p className="font-mono-num text-sm sm:text-lg font-bold text-emerald-600 mt-1">
                {formatCurrency(summary.totalInflows, currency)}
              </p>
            </div>
            <div className="pact-card p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Outflows
              </p>
              <p className="font-mono-num text-sm sm:text-lg font-bold text-slate-900 mt-1">
                {formatCurrency(summary.totalOutflows, currency)}
              </p>
            </div>
            <div className="pact-card p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Net Cash
              </p>
              <p className="font-mono-num text-sm sm:text-lg font-bold text-slate-900 mt-1">
                {formatCurrency(summary.cashInHand, currency)}
              </p>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search title, note, or category..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`shrink-0 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    filter === f.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Movements List */}
          <div className="pact-card overflow-hidden divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">
                  No movements recorded for {formatCycleLabel(activeCycle)}
                </p>
                <p className="text-xs text-slate-400">
                  Log your first inflow or outflow, or import a CSV bank/M-Pesa sheet.
                </p>
              </div>
            ) : (
              filtered.map((tx) => (
                <div
                  key={tx.id}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      className={`h-2.5 w-2.5 rounded-full shrink-0 ${CLASS_DOTS[tx.classification]}`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-slate-900 truncate">{tx.title}</p>
                        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {CLASS_LABELS[tx.classification]}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 truncate">
                        <span className="font-mono-num">{tx.occurredOn}</span>
                        {tx.notes ? ` · ${tx.notes}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <p
                      className={`font-mono-num text-sm font-bold ${
                        tx.kind === 'inflow' ? 'text-emerald-600' : 'text-slate-900'
                      }`}
                    >
                      {tx.kind === 'inflow' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: 'Delete ledger entry?',
                          description: `Remove "${tx.title}" (${formatCurrency(tx.amount, currency)}) from your ledger?`,
                          confirmLabel: 'Delete',
                          tone: 'danger',
                        });
                        if (!ok) return;
                        deleteTransaction(tx.id);
                        toast({ title: 'Entry deleted', description: tx.title, tone: 'info' });
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 sm:opacity-0 sm:group-hover:opacity-100 transition-all"
                      aria-label={`Delete ${tx.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        /* Recurring Bills Guard */
        <div className="space-y-4">
          <form onSubmit={handleAddBill} className="pact-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Add Recurring Monthly Commitment</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Bill name (e.g. Rent, Fiber, VPS)"
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                className="sm:col-span-2 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
              />
              <input
                type="number"
                required
                min="1"
                step="0.01"
                placeholder={`Amount (${currency})`}
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min="1"
                  max="31"
                  placeholder="Day"
                  value={billDueDay}
                  onChange={(e) => setBillDueDay(e.target.value)}
                  className="w-20 px-3 py-2.5 text-sm font-mono-num bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
                  title="Due day of month"
                />
                <select
                  value={billClass}
                  onChange={(e) => setBillClass(e.target.value as TransactionClassification)}
                  className="flex-1 px-2.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <option value="essential">Essential</option>
                  <option value="family">Family</option>
                  <option value="growth">Growth</option>
                  <option value="savings">Vault</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                Save Commitment
              </button>
            </div>
          </form>

          <div className="pact-card overflow-hidden divide-y divide-slate-100">
            {state.recurringBills.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                No recurring bills added yet. Track rent, Wi-Fi, family support, and subscriptions
                for one-tap monthly settlement.
              </div>
            ) : (
              state.recurringBills.map((bill) => {
                const paid = bill.lastPaidCycle === activeCycle;
                return (
                  <div
                    key={bill.id}
                    className="px-5 py-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{bill.title}</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Due day {bill.dueDay} · {CLASS_LABELS[bill.classification]}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num text-sm font-bold text-slate-900">
                        {formatCurrency(bill.amount, currency)}
                      </span>
                      {paid ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Paid
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirm({
                              title: `Mark "${bill.title}" paid?`,
                              description: `Logs ${formatCurrency(bill.amount, currency)} as an outflow in ${formatCycleLabel(activeCycle)}.`,
                              confirmLabel: 'Mark Paid',
                              tone: 'emerald',
                            });
                            if (!ok) return;
                            markBillPaid(bill.id);
                            toast({
                              title: 'Recurring bill paid',
                              description: `${bill.title} logged to ledger.`,
                              tone: 'success',
                            });
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-emerald-600 transition-colors"
                        >
                          Mark Paid
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirm({
                            title: 'Delete recurring bill?',
                            description: `Stop tracking "${bill.title}" as a recurring monthly commitment?`,
                            confirmLabel: 'Delete',
                            tone: 'danger',
                          });
                          if (!ok) return;
                          deleteRecurringBill(bill.id);
                          toast({ title: 'Recurring bill removed', description: bill.title, tone: 'info' });
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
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
