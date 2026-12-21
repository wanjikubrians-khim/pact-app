'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { TransactionClassification, TransactionKind, TransactionStatus } from '@/lib/types';

interface QuickLogModalProps {
  open: boolean;
  onClose: () => void;
}

const OUTFLOW_CLASSES: { value: TransactionClassification; label: string }[] = [
  { value: 'essential', label: 'Essential' },
  { value: 'upgrade', label: 'Tier Upgrade' },
  { value: 'shock', label: 'Unplanned Shock' },
  { value: 'family', label: 'Family Support' },
  { value: 'growth', label: 'Launch / Growth' },
  { value: 'savings', label: 'Vault / MMF' },
  { value: 'debt_repayment', label: 'Debt Repayment' },
  { value: 'flex', label: 'Flex / Lifestyle' },
];

const INFLOW_CLASSES: { value: TransactionClassification; label: string }[] = [
  { value: 'income', label: 'Salary / Income' },
  { value: 'debt_draw', label: 'Loan / Overdraft' },
];

export function QuickLogModal({ open, onClose }: QuickLogModalProps) {
  const { state, addTransaction } = usePact();
  const { toast } = useFeedback();
  const [kind, setKind] = useState<TransactionKind>('outflow');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [classification, setClassification] = useState<TransactionClassification>('essential');
  const [status, setStatus] = useState<TransactionStatus>('paid');
  const [occurredOn, setOccurredOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  if (!open) return null;

  const classOptions = kind === 'outflow' ? OUTFLOW_CLASSES : INFLOW_CLASSES;

  const handleKindChange = (nextKind: TransactionKind) => {
    setKind(nextKind);
    setClassification(nextKind === 'outflow' ? 'essential' : 'income');
    setStatus(nextKind === 'outflow' ? 'paid' : 'confirmed');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) return;

    addTransaction({
      cycleKey: state.settings.activeCycle,
      kind,
      title: title.trim(),
      amount: numericAmount,
      classification,
      status,
      occurredOn,
      notes: notes.trim() || undefined,
    });

    toast({
      title: kind === 'inflow' ? 'Inflow recorded' : 'Outflow recorded',
      description: `${title.trim()} · ${formatCurrency(numericAmount, state.settings.currency)}`,
      tone: 'success',
    });

    setTitle('');
    setAmount('');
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
        className="w-full sm:max-w-md bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl safe-bottom animate-pact-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-600">
              Ledger Entry
            </p>
            <h2 className="text-base font-bold text-slate-900">Record Movement</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100">
            <button
              type="button"
              onClick={() => handleKindChange('outflow')}
              className={`py-2 text-xs font-bold rounded-xl transition-all ${
                kind === 'outflow' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              Outflow
            </button>
            <button
              type="button"
              onClick={() => handleKindChange('inflow')}
              className={`py-2 text-xs font-bold rounded-xl transition-all ${
                kind === 'inflow' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'
              }`}
            >
              Inflow
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Amount ({state.settings.currency})
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              required
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-4 py-3 text-2xl font-mono-num font-bold bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Description
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Groceries, Rent, Salary"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Classification
              </label>
              <select
                value={classification}
                onChange={(e) => setClassification(e.target.value as TransactionClassification)}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-slate-900"
              >
                {classOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono-num bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Note (Optional)
            </label>
            <input
              type="text"
              placeholder="Context or deferral note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-[#0B0F17] text-white text-sm font-bold tracking-tight hover:bg-slate-800 active:scale-[0.99] transition-all shadow-lg shadow-slate-900/15"
          >
            Commit to Ledger
          </button>
        </form>
      </div>
    </div>
  );
}
