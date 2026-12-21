'use client';

import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { computeCashSummary, formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';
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

const CLASS_BADGES: Record<TransactionClassification, string> = {
  income: 'bg-[#EBF3EE] text-[#1B4332]',
  debt_draw: 'bg-[#FBF1E6] text-[#9A5012]',
  essential: 'bg-[#F1EFEA] text-[#141311]',
  upgrade: 'bg-[#EBF3EE] text-[#1B4332]',
  shock: 'bg-[#FCECEC] text-[#991B1B]',
  family: 'bg-[#FBF1E6] text-[#9A5012]',
  growth: 'bg-[#F1EFEA] text-[#141311]',
  savings: 'bg-[#EBF3EE] text-[#1B4332]',
  debt_repayment: 'bg-[#EBF3EE] text-[#1B4332]',
  flex: 'bg-[#F1EFEA] text-[#5E5A52]',
};

export function LedgerView({ onOpenQuickLog }: LedgerViewProps) {
  const { state, deleteTransaction } = usePact();
  const { currency } = state.settings;
  const [filter, setFilter] = useState<FilterOption>('all');
  const [query, setQuery] = useState('');

  const summary = computeCashSummary(state.transactions, state.debts, state.settings);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.transactions.filter((tx) => {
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
  }, [state.transactions, filter, query]);

  const filters: { id: FilterOption; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'inflow', label: 'Inflows' },
    { id: 'outflow', label: 'Outflows' },
    { id: 'essential', label: 'Essentials' },
    { id: 'upgrade', label: 'Upgrades' },
    { id: 'shock', label: 'Shocks' },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A857B]">
            Actuals · Cycle {state.settings.activeCycle}
          </p>
          <h1 className="font-editorial text-4xl text-[#141311] mt-1">Cashflow Ledger</h1>
        </div>
        <button
          type="button"
          onClick={onOpenQuickLog}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#141311] text-[#F8F7F4] text-xs font-semibold hover:bg-[#2A2824]"
        >
          <Plus className="w-3.5 h-3.5" />
          Record Movement
        </button>
      </div>

      {/* Strip Totals */}
      <div className="grid grid-cols-3 gap-3">
        <div className="pact-card p-4">
          <p className="text-[11px] uppercase tracking-[0.1em] text-[#8A857B]">Inflows</p>
          <p className="font-mono-num text-sm sm:text-lg font-semibold text-[#1B4332] mt-1">
            {formatCurrency(summary.totalInflows, currency)}
          </p>
        </div>
        <div className="pact-card p-4">
          <p className="text-[11px] uppercase tracking-[0.1em] text-[#8A857B]">Outflows</p>
          <p className="font-mono-num text-sm sm:text-lg font-semibold text-[#141311] mt-1">
            {formatCurrency(summary.totalOutflows, currency)}
          </p>
        </div>
        <div className="pact-card p-4">
          <p className="text-[11px] uppercase tracking-[0.1em] text-[#8A857B]">Net Cash</p>
          <p className="font-mono-num text-sm sm:text-lg font-semibold text-[#141311] mt-1">
            {formatCurrency(summary.cashInHand, currency)}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8A857B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filter entries by title or note..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#E5E1D8] rounded-xl text-[#141311] placeholder:text-[#A39E93] focus:outline-none focus:border-[#141311]"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`shrink-0 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                filter === f.id
                  ? 'bg-[#141311] text-[#F8F7F4] border-[#141311]'
                  : 'bg-white text-[#5E5A52] border-[#E5E1D8] hover:text-[#141311]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Entries List */}
      <div className="pact-card overflow-hidden divide-y divide-[#E5E1D8]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#8A857B]">
            No ledger entries match the current filter.
          </div>
        ) : (
          filtered.map((tx) => (
            <div
              key={tx.id}
              className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAF9F6] transition-colors group"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium text-[#141311] truncate">{tx.title}</p>
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      CLASS_BADGES[tx.classification]
                    }`}
                  >
                    {CLASS_LABELS[tx.classification]}
                  </span>
                </div>
                <p className="text-xs text-[#8A857B] mt-0.5 truncate">
                  <span className="font-mono-num">{tx.occurredOn}</span>
                  {tx.notes ? ` · ${tx.notes}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <p
                  className={`font-mono-num text-sm font-semibold ${
                    tx.kind === 'inflow' ? 'text-[#1B4332]' : 'text-[#141311]'
                  }`}
                >
                  {tx.kind === 'inflow' ? '+' : '-'}
                  {formatCurrency(tx.amount, currency)}
                </p>
                <button
                  type="button"
                  onClick={() => deleteTransaction(tx.id)}
                  className="p-1.5 rounded-lg text-[#A39E93] hover:text-[#991B1B] hover:bg-[#FCECEC] sm:opacity-0 sm:group-hover:opacity-100 transition-all"
                  aria-label={`Delete ${tx.title}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
