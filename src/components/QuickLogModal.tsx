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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141311]/40 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Log Entry"
    >
      <div className="w-full sm:max-w-md bg-white border-t sm:border border-[#E5E1D8] rounded-t-2xl sm:rounded-2xl overflow-hidden safe-bottom">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E1D8]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A857B]">
              Ledger Entry
            </p>
            <h2 className="text-base font-semibold text-[#141311]">Record Movement</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full flex items-center justify-center text-[#5E5A52] hover:bg-[#F1EFEA] transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Segmented Control */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F1EFEA] border border-[#E5E1D8]">
            <button
              type="button"
              onClick={() => handleKindChange('outflow')}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                kind === 'outflow'
                  ? 'bg-white text-[#141311] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#5E5A52] hover:text-[#141311]'
              }`}
            >
              Outflow
            </button>
            <button
              type="button"
              onClick={() => handleKindChange('inflow')}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                kind === 'inflow'
                  ? 'bg-white text-[#1B4332] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#5E5A52] hover:text-[#141311]'
              }`}
            >
              Inflow
            </button>
          </div>

          {/* Amount */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A857B] mb-1.5">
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
              className="w-full px-3.5 py-3 text-2xl font-mono-num font-medium bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl text-[#141311] placeholder:text-[#B6B1A6] focus:outline-none focus:border-[#141311]"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A857B] mb-1.5">
              Description
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Groceries, Rent, Medical, Salary"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5E1D8] rounded-xl text-[#141311] placeholder:text-[#A39E93] focus:outline-none focus:border-[#141311]"
            />
          </div>

          {/* Classification & Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A857B] mb-1.5">
                Classification
              </label>
              <select
                value={classification}
                onChange={(e) => setClassification(e.target.value as TransactionClassification)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#E5E1D8] rounded-xl text-[#141311] focus:outline-none focus:border-[#141311]"
              >
                {classOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A857B] mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={occurredOn}
                onChange={(e) => setOccurredOn(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono-num bg-white border border-[#E5E1D8] rounded-xl text-[#141311] focus:outline-none focus:border-[#141311]"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A857B] mb-1.5">
              Note (Optional)
            </label>
            <input
              type="text"
              placeholder="Context, tier, or deferral note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5E1D8] rounded-xl text-[#141311] placeholder:text-[#A39E93] focus:outline-none focus:border-[#141311]"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#141311] text-[#F8F7F4] text-sm font-semibold tracking-tight hover:bg-[#2A2824] active:scale-[0.99] transition-all"
          >
            Commit to Ledger
          </button>
        </form>
      </div>
    </div>
  );
}
