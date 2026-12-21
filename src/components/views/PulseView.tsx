'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Check,
  CreditCard,
  Layers,
  Plus,
  Smartphone,
  Trash2,
  Vault,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import {
  computeCashSummary,
  computeDebtSummary,
  computeResetSummary,
  computeWalletBalances,
  formatCurrency,
} from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { NavTab, TransactionKind, Wallet, WalletType } from '@/lib/types';

interface PulseViewProps {
  onNavigate: (tab: NavTab) => void;
  onOpenQuickLog: (kind?: TransactionKind, walletId?: string) => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function WalletTypeIcon({ type, className = 'w-4 h-4' }: { type: WalletType; className?: string }) {
  if (type === 'mpesa') return <Smartphone className={className} />;
  if (type === 'cash') return <Banknote className={className} />;
  if (type === 'bank') return <Building2 className={className} />;
  if (type === 'mmf') return <Vault className={className} />;
  return <WalletIcon className={className} />;
}

export function PulseView({ onNavigate, onOpenQuickLog }: PulseViewProps) {
  const {
    state,
    user,
    checkInPact,
    addDisciplinePact,
    deleteDisciplinePact,
    addWallet,
    updateWallet,
    deleteWallet,
  } = usePact();
  const { toast, confirm } = useFeedback();
  const { currency, daysLeftInCycle, activeCycle, hideBalances } = state.settings;

  const cash = computeCashSummary(state.transactions, state.debts, state.settings);
  const debt = computeDebtSummary(state.debts);
  const reset = computeResetSummary(state.resetPlan);
  const walletSummary = computeWalletBalances(state.wallets, state.transactions);

  const walletMap = useMemo(
    () => new Map(state.wallets.map((w) => [w.id, w.name])),
    [state.wallets]
  );

  const recentTx = useMemo(
    () => state.transactions.filter((t) => t.cycleKey === activeCycle).slice(0, 5),
    [state.transactions, activeCycle]
  );

  const [addingPact, setAddingPact] = useState(false);
  const [pactTitle, setPactTitle] = useState('');

  // Wallet sheet state
  const [walletSheetOpen, setWalletSheetOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [wName, setWName] = useState('');
  const [wType, setWType] = useState<WalletType>('bank');
  const [wOpening, setWOpening] = useState('');

  const mask = (amount: number, compact = false) =>
    hideBalances ? `${currency} •••••` : formatCurrency(amount, currency, compact);

  const firstName = user?.email ? user.email.split('@')[0] : null;

  const openAddWallet = () => {
    setEditingWallet(null);
    setWName('');
    setWType('bank');
    setWOpening('0');
    setWalletSheetOpen(true);
  };

  const openEditWallet = (wallet: Wallet) => {
    setEditingWallet(wallet);
    setWName(wallet.name);
    setWType(wallet.type);
    setWOpening(String(wallet.openingBalance));
    setWalletSheetOpen(true);
  };

  const handleSaveWallet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) return;
    const opening = Number(wOpening) || 0;
    if (editingWallet) {
      updateWallet(editingWallet.id, {
        name: wName.trim(),
        type: wType,
        openingBalance: opening,
      });
      toast({ title: 'Wallet updated', description: wName.trim(), tone: 'success' });
    } else {
      addWallet({
        name: wName.trim(),
        type: wType,
        openingBalance: opening,
      });
      toast({ title: 'Wallet added', description: wName.trim(), tone: 'success' });
    }
    setWalletSheetOpen(false);
  };

  const handleAddPact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pactTitle.trim()) return;
    addDisciplinePact({
      title: pactTitle.trim(),
      description: '',
      cadence: 'monthly',
      streakDays: 0,
      status: 'active',
    });
    toast({ title: 'Rule added', description: pactTitle.trim(), tone: 'success' });
    setPactTitle('');
    setAddingPact(false);
  };

  return (
    <div className="space-y-6 max-w-xl mx-auto lg:max-w-3xl">
      {/* Warm, Calm Greeting */}
      <div className="px-1">
        <p className="text-xs font-medium text-slate-400">{getGreeting()}</p>
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900 mt-0.5">
          {firstName ? firstName : 'Your Money'}
        </h1>
      </div>

      {/* Calm Total Balance Card */}
      <section className="pact-metal p-6 text-white">
        <p className="text-xs font-medium text-slate-400">Total balance across wallets</p>
        <p className="font-mono-num text-[32px] sm:text-4xl font-bold tracking-tight text-white mt-1.5">
          {mask(walletSummary.totalBalance)}
        </p>

        <div className="mt-6 pt-4 border-t border-white/10 grid grid-cols-3 gap-2 text-xs">
          <div>
            <p className="text-[11px] text-slate-400">In</p>
            <p className="font-mono-num font-semibold text-emerald-400 mt-0.5">
              {mask(cash.totalInflows, true)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Out</p>
            <p className="font-mono-num font-semibold text-white mt-0.5">
              {mask(cash.totalOutflows, true)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Per day ({daysLeftInCycle}d)</p>
            <p className="font-mono-num font-semibold text-slate-200 mt-0.5">
              {mask(cash.dailySafeSpend, true)}
            </p>
          </div>
        </div>
      </section>

      {/* Horizontal Wallet Strip (M-Pesa, Cash, Bank, MMF) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-2">
          <p className="text-xs font-semibold text-slate-500">Wallets</p>
          <button
            type="button"
            onClick={openAddWallet}
            className="text-xs font-semibold text-emerald-600"
          >
            Add
          </button>
        </div>

        <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
          {walletSummary.items.map(({ wallet, balance }) => (
            <button
              key={wallet.id}
              type="button"
              onClick={() => openEditWallet(wallet)}
              className="shrink-0 min-w-[132px] bg-white rounded-[20px] border border-slate-200/70 shadow-xs p-3.5 text-left active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center gap-2 text-slate-500">
                <span className="h-7 w-7 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                  <WalletTypeIcon type={wallet.type} className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-medium text-slate-600 truncate">{wallet.name}</span>
              </div>
              <p className="font-mono-num text-sm font-bold text-slate-900 mt-2.5">
                {mask(balance, true)}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* 4 Clean Circular Quick Actions */}
      <div className="grid grid-cols-4 gap-3 px-1">
        <button
          type="button"
          onClick={() => onOpenQuickLog('outflow')}
          className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
        >
          <span className="h-12 w-12 rounded-full bg-[#0B0F17] text-white shadow-sm flex items-center justify-center">
            <Plus className="w-5 h-5" />
          </span>
          <span className="text-xs font-medium text-slate-600">Add</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenQuickLog('transfer')}
          className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
        >
          <span className="h-12 w-12 rounded-full bg-white border border-slate-200/80 shadow-xs text-slate-700 flex items-center justify-center">
            <ArrowLeftRight className="w-5 h-5" />
          </span>
          <span className="text-xs font-medium text-slate-600">Move</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reset')}
          className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
        >
          <span className="h-12 w-12 rounded-full bg-white border border-slate-200/80 shadow-xs text-slate-700 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </span>
          <span className="text-xs font-medium text-slate-600">Plan</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('debt')}
          className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
        >
          <span className="h-12 w-12 rounded-full bg-white border border-slate-200/80 shadow-xs text-slate-700 flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </span>
          <span className="text-xs font-medium text-slate-600">Debts</span>
        </button>
      </div>

      {/* Quiet 2-Item Overview Row */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('reset')}
          className="bg-white rounded-[22px] border border-slate-200/70 p-4 text-left shadow-xs active:scale-[0.98] transition-transform"
        >
          <p className="text-xs font-medium text-slate-500">Monthly plan</p>
          <p className="font-mono-num text-base font-bold text-slate-900 mt-1">
            {mask(state.resetPlan.netIncome, true)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {reset.isZeroBasedBalanced ? 'Fully assigned' : `${reset.percentAllocated}% assigned`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('debt')}
          className="bg-white rounded-[22px] border border-slate-200/70 p-4 text-left shadow-xs active:scale-[0.98] transition-transform"
        >
          <p className="text-xs font-medium text-slate-500">Open debts</p>
          <p className="font-mono-num text-base font-bold text-slate-900 mt-1">
            {mask(debt.totalRemaining, true)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {debt.activeCount === 0 ? 'All clear' : `${debt.activeCount} active`}
          </p>
        </button>
      </div>

      {/* Recent Activity */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-2">
          <p className="text-xs font-semibold text-slate-500">Recent activity</p>
          <button
            type="button"
            onClick={() => onNavigate('ledger')}
            className="text-xs font-semibold text-emerald-600"
          >
            See all
          </button>
        </div>

        <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
          {recentTx.length === 0 ? (
            <button
              type="button"
              onClick={() => onOpenQuickLog('outflow')}
              className="w-full py-8 px-4 text-center"
            >
              <p className="text-sm font-medium text-slate-700">No transactions yet</p>
              <p className="text-xs text-slate-400 mt-0.5">Tap to record your first entry.</p>
            </button>
          ) : (
            recentTx.map((tx) => {
              const wLabel = tx.walletId ? walletMap.get(tx.walletId) : state.wallets[0]?.name;
              const destLabel = tx.toWalletId ? walletMap.get(tx.toWalletId) : null;
              return (
                <div key={tx.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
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
                        · <span className="font-mono-num">{tx.occurredOn}</span>
                      </p>
                    </div>
                  </div>
                  <p
                    className={`font-mono-num text-sm font-semibold shrink-0 ${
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
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Personal Rules */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-2">
          <p className="text-xs font-semibold text-slate-500">Personal rules</p>
          <button
            type="button"
            onClick={() => setAddingPact((v) => !v)}
            className="text-xs font-semibold text-emerald-600"
          >
            {addingPact ? 'Cancel' : 'Add'}
          </button>
        </div>

        {addingPact && (
          <form
            onSubmit={handleAddPact}
            className="bg-white rounded-[22px] border border-slate-200/70 p-3.5 flex items-center gap-2 shadow-xs"
          >
            <input
              type="text"
              required
              placeholder="e.g. No overdraft this month"
              value={pactTitle}
              onChange={(e) => setPactTitle(e.target.value)}
              className="flex-1 px-3 py-2 text-sm bg-slate-50 rounded-xl focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              Save
            </button>
          </form>
        )}

        <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
          {state.pacts.length === 0 ? (
            <div className="py-7 px-4 text-center text-xs text-slate-400">
              Add a simple monthly money rule to keep yourself grounded.
            </div>
          ) : (
            state.pacts.map((pact) => (
              <div key={pact.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{pact.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {pact.streakDays} {pact.streakDays === 1 ? 'day' : 'days'} kept
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      checkInPact(pact.id);
                      toast({
                        title: 'Rule kept',
                        description: `${pact.title} (${pact.streakDays + 1}d)`,
                        tone: 'success',
                      });
                    }}
                    className="h-8 px-3 rounded-full bg-slate-100 hover:bg-emerald-50 text-xs font-semibold text-slate-700 hover:text-emerald-700 inline-flex items-center gap-1 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Keep
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Remove rule?',
                        description: `Remove "${pact.title}"?`,
                        confirmLabel: 'Remove',
                        tone: 'danger',
                      });
                      if (!ok) return;
                      deleteDisciplinePact(pact.id);
                      toast({ title: 'Rule removed', tone: 'info' });
                    }}
                    className="p-1.5 text-slate-300 hover:text-rose-500"
                    aria-label={`Delete ${pact.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Wallet Edit / Create Bottom Sheet */}
      {walletSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[3px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingWallet ? 'Edit Wallet' : 'Add Wallet'}
          onClick={() => setWalletSheetOpen(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-white rounded-t-[28px] sm:rounded-[28px] overflow-hidden shadow-2xl safe-bottom animate-pact-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingWallet ? editingWallet.name : 'New Wallet'}
              </h2>
              <button
                type="button"
                onClick={() => setWalletSheetOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveWallet} className="p-5 space-y-4">
              {editingWallet && (
                <button
                  type="button"
                  onClick={() => {
                    const sourceId = editingWallet.id;
                    setWalletSheetOpen(false);
                    onOpenQuickLog('transfer', sourceId);
                  }}
                  className="w-full py-2.5 px-4 rounded-2xl bg-emerald-50 text-emerald-700 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-emerald-100 transition-colors"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Move money from {editingWallet.name}
                </button>
              )}

              <input
                type="text"
                required
                placeholder="Wallet name (e.g. M-Pesa, Equity Bank, Cash)"
                value={wName}
                onChange={(e) => setWName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={wType}
                  onChange={(e) => setWType(e.target.value as WalletType)}
                  className="px-3 py-2.5 text-sm bg-slate-50 rounded-xl"
                >
                  <option value="mpesa">M-Pesa / Mobile</option>
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                  <option value="mmf">MMF / Vault</option>
                  <option value="other">Other</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  placeholder={`Opening (${currency})`}
                  value={wOpening}
                  onChange={(e) => setWOpening(e.target.value)}
                  className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-[#0B0F17] text-white text-sm font-bold"
              >
                {editingWallet ? 'Save Changes' : 'Add Wallet'}
              </button>

              {editingWallet && state.wallets.length > 1 && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await confirm({
                      title: `Delete "${editingWallet.name}"?`,
                      description: 'Existing transactions remain in your ledger.',
                      confirmLabel: 'Delete',
                      tone: 'danger',
                    });
                    if (!ok) return;
                    deleteWallet(editingWallet.id);
                    setWalletSheetOpen(false);
                    toast({ title: 'Wallet removed', tone: 'info' });
                  }}
                  className="w-full py-2.5 rounded-xl text-xs font-semibold text-rose-600"
                >
                  Delete Wallet
                </button>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
