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
  MessageSquareText,
  Plus,
  SlidersHorizontal,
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
  findDuplicateTransaction,
  formatCurrency,
  formatTransactionTimestamp,
  makeSubEndpointId,
  parseSubEndpointId,
  resolveEndpointName,
  sortTransactionsNewestFirst,
} from '@/lib/finance';
import { parseMpesaSms } from '@/lib/mpesa';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { NavTab, TransactionKind, Wallet, WalletSubAccount, WalletType } from '@/lib/types';

interface PulseViewProps {
  onNavigate: (tab: NavTab) => void;
  onOpenWalletLedger: (walletId: string) => void;
  onOpenQuickLog: (kind?: TransactionKind, walletId?: string, toWalletId?: string) => void;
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

export function PulseView({ onNavigate, onOpenWalletLedger, onOpenQuickLog }: PulseViewProps) {
  const {
    state,
    user,
    checkInPact,
    addDisciplinePact,
    deleteDisciplinePact,
    addWallet,
    updateWallet,
    deleteWallet,
    addTransaction,
    updateTransaction,
  } = usePact();
  const { toast, confirm } = useFeedback();
  const { currency, daysLeftInCycle, activeCycle, hideBalances } = state.settings;

  const cash = computeCashSummary(state.transactions, state.debts, state.settings);
  const debt = computeDebtSummary(state.debts);
  const reset = computeResetSummary(state.resetPlan);
  const walletSummary = computeWalletBalances(state.wallets, state.transactions);

  const recentTx = useMemo(
    () =>
      sortTransactionsNewestFirst(
        state.transactions.filter((t) => t.cycleKey === activeCycle)
      ).slice(0, 5),
    [state.transactions, activeCycle]
  );

  const [addingPact, setAddingPact] = useState(false);
  const [pactTitle, setPactTitle] = useState('');

  // Wallet sheet state
  const [walletSheetOpen, setWalletSheetOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [walletEditMode, setWalletEditMode] = useState(false);
  const [wName, setWName] = useState('');
  const [wType, setWType] = useState<WalletType>('bank');
  const [wOpening, setWOpening] = useState('');

  // M-Pesa sub-account & SMS paste state
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [subBalanceInput, setSubBalanceInput] = useState('');
  const [addingSub, setAddingSub] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubKind, setNewSubKind] = useState<'savings' | 'loan'>('savings');
  const [smsOpen, setSmsOpen] = useState(false);
  const [smsText, setSmsText] = useState('');

  const mask = (amount: number, compact = false) =>
    hideBalances ? `${currency} •••••` : formatCurrency(amount, currency, compact);

  const firstName = user?.email ? user.email.split('@')[0] : null;

  const openAddWallet = () => {
    setEditingWallet(null);
    setWalletEditMode(true);
    setWName('');
    setWType('bank');
    setWOpening('0');
    setWalletSheetOpen(true);
  };

  const openInspectWallet = (wallet: Wallet) => {
    setEditingWallet(wallet);
    setWalletEditMode(false);
    setEditingSubId(null);
    setAddingSub(false);
    setSmsOpen(false);
    setSmsText('');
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
              onClick={() => openInspectWallet(wallet)}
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
              const wLabel = resolveEndpointName(state.wallets, tx.walletId);
              const destLabel = tx.toWalletId
                ? resolveEndpointName(state.wallets, tx.toWalletId)
                : null;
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
                        · <span className="font-mono-num">{formatTransactionTimestamp(tx)}</span>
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

      {/* Interactive Wallet Detail & Edit Bottom Sheet */}
      {walletSheetOpen && (() => {
        const liveWallet = editingWallet
          ? state.wallets.find((w) => w.id === editingWallet.id) ?? editingWallet
          : null;
        const walletMetrics = liveWallet
          ? walletSummary.items.find((i) => i.wallet.id === liveWallet.id)
          : undefined;
        const liveBalance = walletMetrics?.balance ?? 0;
        const liveLiquid = walletMetrics?.liquidBalance ?? 0;
        const liveSubSavings = walletMetrics?.subSavingsTotal ?? 0;
        const supportsSubAccounts =
          liveWallet?.type === 'mpesa' || liveWallet?.type === 'bank';
        const walletTx = liveWallet
          ? sortTransactionsNewestFirst(
              state.transactions.filter((tx) => {
                const srcRaw = tx.walletId ?? state.wallets[0]?.id;
                const srcParent = parseSubEndpointId(srcRaw)?.walletId ?? srcRaw;
                const dstParent = parseSubEndpointId(tx.toWalletId)?.walletId ?? tx.toWalletId;
                return srcParent === liveWallet.id || dstParent === liveWallet.id;
              })
            ).slice(0, 6)
          : [];

        const fulizaDebt = state.debts.find(
          (d) => d.status === 'active' && d.creditor.toLowerCase().includes('fuliza')
        );
        const fulizaRemaining = fulizaDebt
          ? Math.max(0, fulizaDebt.principal - fulizaDebt.paidAmount)
          : null;

        const handleSaveSubBalance = (sub: WalletSubAccount) => {
          if (!liveWallet) return;
          const nextVal = Math.max(0, Number(subBalanceInput) || 0);
          const nextSubs = (liveWallet.subAccounts ?? []).map((s) =>
            s.id === sub.id ? { ...s, balance: nextVal } : s
          );
          updateWallet(liveWallet.id, { subAccounts: nextSubs });
          toast({
            title: `${sub.name} updated`,
            description: formatCurrency(nextVal, currency),
            tone: 'success',
          });
          setEditingSubId(null);
        };

        const handleAddSubAccount = (e: React.FormEvent) => {
          e.preventDefault();
          if (!liveWallet || !newSubName.trim()) return;
          const clean = newSubName.trim();
          const duplicate = (liveWallet.subAccounts ?? []).some(
            (s) => s.name.trim().toLowerCase() === clean.toLowerCase()
          );
          if (duplicate) {
            toast({
              title: 'Already exists',
              description: `"${clean}" is already in ${liveWallet.name}.`,
              tone: 'warning',
            });
            return;
          }
          const nextSub: WalletSubAccount = {
            id: `sub-${Date.now()}`,
            name: clean,
            kind: newSubKind,
            balance: 0,
          };
          updateWallet(liveWallet.id, {
            subAccounts: [...(liveWallet.subAccounts ?? []), nextSub],
          });
          toast({ title: 'Service added', description: nextSub.name, tone: 'success' });
          setNewSubName('');
          setAddingSub(false);
        };

        const parsedSmsPreview = smsText.trim() ? parseMpesaSms(smsText) : null;
        const smsDuplicate = parsedSmsPreview
          ? findDuplicateTransaction(state.transactions, {
              kind: parsedSmsPreview.kind,
              title: parsedSmsPreview.title,
              amount: parsedSmsPreview.amount,
              occurredOn: parsedSmsPreview.occurredOn ?? new Date().toISOString().slice(0, 10),
              reference: parsedSmsPreview.reference,
            })
          : null;

        const handleLinkSmsToExisting = () => {
          if (!parsedSmsPreview || !smsDuplicate) return;
          const existing = smsDuplicate.match;
          const nextNotes = [
            existing.notes,
            parsedSmsPreview.reference ? `Ref ${parsedSmsPreview.reference}` : null,
            parsedSmsPreview.fee > 0 ? `Fee KES ${parsedSmsPreview.fee}` : null,
          ]
            .filter(Boolean)
            .join(' · ');

          updateTransaction(existing.id, {
            reference: parsedSmsPreview.reference ?? existing.reference,
            occurredTime: parsedSmsPreview.occurredTime ?? existing.occurredTime,
            fee:
              existing.kind !== 'transfer' && parsedSmsPreview.fee > 0
                ? parsedSmsPreview.fee
                : existing.fee,
            transferFee:
              existing.kind === 'transfer' && parsedSmsPreview.fee > 0
                ? parsedSmsPreview.fee
                : existing.transferFee,
            notes: nextNotes || existing.notes,
          });
          toast({
            title: 'Reconciled without double entry',
            description: `Linked SMS${parsedSmsPreview.fee > 0 ? ` & KES ${parsedSmsPreview.fee} fee` : ''} to "${existing.title}".`,
            tone: 'success',
          });
          setSmsText('');
          setSmsOpen(false);
        };

        const handleImportSms = (forceNew = false) => {
          if (!liveWallet) return;
          const parsed = parseMpesaSms(smsText);
          if (!parsed || parsed.amount <= 0) {
            toast({
              title: 'Could not read M-Pesa SMS',
              description: 'Paste the full Safaricom confirmation text.',
              tone: 'error',
            });
            return;
          }
          const occurredOn = parsed.occurredOn ?? new Date().toISOString().slice(0, 10);
          const dup = findDuplicateTransaction(state.transactions, {
            kind: parsed.kind,
            title: parsed.title,
            amount: parsed.amount,
            occurredOn,
            reference: parsed.reference,
          });
          if (dup && (dup.reason === 'reference' || !forceNew)) {
            toast({
              title: dup.reason === 'reference' ? 'Duplicate blocked' : 'Matches existing entry',
              description:
                dup.reason === 'reference'
                  ? `M-Pesa Ref ${parsed.reference} is already in your ledger.`
                  : `Matches "${dup.match.title}" (${formatCurrency(dup.match.amount, currency)}). Tap Link Ref & Fee instead.`,
              tone: 'warning',
            });
            return;
          }

          addTransaction({
            cycleKey: occurredOn.slice(0, 7) || activeCycle,
            kind: parsed.kind,
            title: parsed.title,
            amount: parsed.amount,
            classification: parsed.classification,
            status: parsed.kind === 'outflow' ? 'paid' : 'confirmed',
            occurredOn,
            occurredTime: parsed.occurredTime,
            walletId: parsed.walletId,
            toWalletId: parsed.toWalletId,
            fee: parsed.kind !== 'transfer' && parsed.fee > 0 ? parsed.fee : undefined,
            transferFee: parsed.kind === 'transfer' && parsed.fee > 0 ? parsed.fee : undefined,
            reference: parsed.reference,
            notes: parsed.notes,
          });
          const actionLabel =
            parsed.kind === 'transfer'
              ? 'In-app transfer logged'
              : parsed.kind === 'inflow'
                ? 'Inflow logged'
                : 'Outflow logged';
          toast({
            title: actionLabel,
            description: `${parsed.title} · ${formatCurrency(parsed.amount, currency)}${parsed.fee > 0 ? ` (+${formatCurrency(parsed.fee, currency)} fee)` : ''}`,
            tone: 'success',
          });
          setSmsText('');
          setSmsOpen(false);
        };

        const CORE_SUB_IDS = new Set([
          'sub-mshwari',
          'sub-ziidi',
          'sub-kcb-mpesa',
          'sub-kcb',
          'sub-fuliza',
        ]);

        const handleDeleteSubAccount = (subId: string) => {
          if (!liveWallet || CORE_SUB_IDS.has(subId)) return;
          updateWallet(liveWallet.id, {
            subAccounts: (liveWallet.subAccounts ?? []).filter((s) => s.id !== subId),
          });
          setEditingSubId(null);
          toast({ title: 'Removed', tone: 'info' });
        };

        return (
          <div
            className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-slate-950/50 backdrop-blur-[3px] pt-12 px-3 pb-4 sm:p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={liveWallet ? liveWallet.name : 'Add Wallet'}
            onClick={() => setWalletSheetOpen(false)}
          >
            <div
              className="w-full sm:max-w-md max-h-[84dvh] bg-[#F2F4F7] rounded-[28px] overflow-hidden flex flex-col shadow-2xl animate-pact-in"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="px-5 py-4 bg-white border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  {liveWallet && (
                    <span className="h-8 w-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                      <WalletTypeIcon type={liveWallet.type} className="w-4 h-4" />
                    </span>
                  )}
                  <h2 className="text-base font-bold text-slate-900">
                    {liveWallet ? liveWallet.name : 'New Wallet'}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5">
                  {liveWallet && (
                    <button
                      type="button"
                      onClick={() => setWalletEditMode((v) => !v)}
                      className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1 ${
                        walletEditMode
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      {walletEditMode ? 'Done' : 'Edit'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setWalletSheetOpen(false)}
                    className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 safe-bottom">
                {liveWallet && !walletEditMode ? (
                  <>
                    {/* Balance Hero */}
                    <div className="pact-metal p-5 text-white">
                      <p className="text-xs text-slate-400">
                        {liveSubSavings > 0 ? `Total in ${liveWallet.name}` : 'Current balance'}
                      </p>
                      <p className="font-mono-num text-3xl font-bold tracking-tight text-white mt-1">
                        {mask(liveBalance)}
                      </p>
                      {liveSubSavings > 0 ? (
                        <p className="text-[11px] text-slate-300 mt-2">
                          Main: <span className="font-mono-num">{mask(liveLiquid, true)}</span> ·{' '}
                          {liveWallet.type === 'bank' ? 'Accounts' : 'Savings'}:{' '}
                          <span className="font-mono-num text-emerald-400">
                            {mask(liveSubSavings, true)}
                          </span>
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-400 mt-2">
                          Opening balance:{' '}
                          <span className="font-mono-num">{mask(liveWallet.openingBalance)}</span>
                        </p>
                      )}
                    </div>

                    {/* 3 Direct Actions for This Wallet */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setWalletSheetOpen(false);
                          onOpenQuickLog('outflow', liveWallet.id);
                        }}
                        className="bg-white rounded-2xl border border-slate-200/70 py-3 px-2 flex flex-col items-center gap-1.5 shadow-xs active:scale-95 transition-transform"
                      >
                        <span className="h-9 w-9 rounded-full bg-slate-100 text-slate-800 flex items-center justify-center">
                          <ArrowUpRight className="w-4 h-4" />
                        </span>
                        <span className="text-xs font-semibold text-slate-700">Spend</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setWalletSheetOpen(false);
                          onOpenQuickLog('inflow', liveWallet.id);
                        }}
                        className="bg-white rounded-2xl border border-slate-200/70 py-3 px-2 flex flex-col items-center gap-1.5 shadow-xs active:scale-95 transition-transform"
                      >
                        <span className="h-9 w-9 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                          <ArrowDownLeft className="w-4 h-4" />
                        </span>
                        <span className="text-xs font-semibold text-slate-700">Income</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setWalletSheetOpen(false);
                          onOpenQuickLog('transfer', liveWallet.id);
                        }}
                        className="bg-white rounded-2xl border border-slate-200/70 py-3 px-2 flex flex-col items-center gap-1.5 shadow-xs active:scale-95 transition-transform"
                      >
                        <span className="h-9 w-9 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
                          <ArrowLeftRight className="w-4 h-4" />
                        </span>
                        <span className="text-xs font-semibold text-slate-700">Move</span>
                      </button>
                    </div>

                    {/* Ecosystem Sub-Accounts (M-Pesa Services or Bank Accounts) */}
                    {supportsSubAccounts && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <p className="text-xs font-semibold text-slate-500">
                            {liveWallet.type === 'bank' ? 'Bank Accounts' : 'M-Pesa Services'}
                          </p>
                          <div className="flex items-center gap-3">
                            {liveWallet.type === 'mpesa' && (
                              <button
                                type="button"
                                onClick={() => setSmsOpen((v) => !v)}
                                className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1"
                              >
                                <MessageSquareText className="w-3.5 h-3.5" />
                                Paste SMS
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setAddingSub((v) => !v)}
                              className="text-xs font-semibold text-emerald-600 inline-flex items-center gap-0.5"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Add
                            </button>
                          </div>
                        </div>

                        {smsOpen && liveWallet.type === 'mpesa' && (
                          <div className="bg-white rounded-[20px] border border-slate-200/70 p-3.5 space-y-2.5">
                            <textarea
                              rows={3}
                              placeholder="Paste Safaricom M-Pesa confirmation SMS here..."
                              value={smsText}
                              onChange={(e) => setSmsText(e.target.value)}
                              className="w-full px-3 py-2 text-xs bg-slate-50 rounded-xl focus:outline-none resize-none"
                            />
                            {parsedSmsPreview && (
                              <div className="px-3 py-2 rounded-xl bg-slate-50 space-y-1 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <span
                                      className={`inline-block text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full mr-1.5 ${
                                        smsDuplicate
                                          ? 'bg-amber-100 text-amber-800'
                                          : parsedSmsPreview.kind === 'transfer'
                                            ? 'bg-indigo-50 text-indigo-700'
                                            : parsedSmsPreview.kind === 'inflow'
                                              ? 'bg-emerald-50 text-emerald-700'
                                              : 'bg-slate-200 text-slate-700'
                                      }`}
                                    >
                                      {smsDuplicate
                                        ? 'Already Logged'
                                        : parsedSmsPreview.kind === 'transfer'
                                          ? 'Transfer'
                                          : parsedSmsPreview.kind === 'inflow'
                                            ? 'Added'
                                            : 'Spent'}
                                    </span>
                                    <span className="font-semibold text-slate-900 truncate">
                                      {parsedSmsPreview.title}
                                    </span>
                                  </div>
                                  <span className="font-mono-num font-bold text-slate-900 shrink-0">
                                    {formatCurrency(parsedSmsPreview.amount, currency)}
                                  </span>
                                </div>
                                {parsedSmsPreview.fee > 0 && (
                                  <p className="text-[11px] font-mono-num text-amber-700">
                                    Transaction cost: {formatCurrency(parsedSmsPreview.fee, currency)}
                                  </p>
                                )}
                                {smsDuplicate && (
                                  <p className="text-[11px] text-amber-800 pt-0.5">
                                    Matches &ldquo;{smsDuplicate.match.title}&rdquo; ({smsDuplicate.match.occurredOn})
                                  </p>
                                )}
                              </div>
                            )}
                            <div className="flex flex-wrap justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setSmsOpen(false)}
                                className="px-3 py-1.5 text-xs text-slate-500"
                              >
                                Cancel
                              </button>
                              {smsDuplicate && smsDuplicate.reason !== 'reference' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleImportSms(true)}
                                    className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold"
                                  >
                                    Log Separate
                                  </button>
                                  <button
                                    type="button"
                                    onClick={handleLinkSmsToExisting}
                                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                                  >
                                    Link Ref & Fee
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={smsDuplicate?.reason === 'reference'}
                                  onClick={() => handleImportSms(false)}
                                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold disabled:opacity-40"
                                >
                                  Log SMS
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {addingSub && (
                          <form
                            onSubmit={handleAddSubAccount}
                            className="bg-white rounded-[20px] border border-slate-200/70 p-3.5 space-y-2.5"
                          >
                            <input
                              type="text"
                              required
                              placeholder={
                                liveWallet.type === 'bank'
                                  ? 'Bank name (e.g. Co-op, NCBA, Absa)'
                                  : 'Service name (e.g. Pochi, Hustler Fund)'
                              }
                              value={newSubName}
                              onChange={(e) => setNewSubName(e.target.value)}
                              className="w-full px-3 py-2.5 text-xs bg-slate-50 rounded-xl focus:outline-none"
                            />
                            <div className="flex items-center gap-2">
                              <select
                                value={newSubKind}
                                onChange={(e) =>
                                  setNewSubKind(e.target.value as 'savings' | 'loan')
                                }
                                className="flex-1 px-3 py-2 text-xs bg-slate-50 rounded-xl"
                              >
                                <option value="savings">
                                  {liveWallet.type === 'bank' ? 'Account' : 'Savings'}
                                </option>
                                <option value="loan">Loan</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => setAddingSub(false)}
                                className="px-3 py-2 text-xs font-medium text-slate-500"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                              >
                                Add
                              </button>
                            </div>
                          </form>
                        )}

                        <div className="grid grid-cols-2 gap-2.5">
                          {(liveWallet.subAccounts ?? []).map((sub) => {
                            const isFuliza = sub.name.toLowerCase().includes('fuliza');
                            const liveSubBal = walletMetrics?.subBalances[sub.id] ?? sub.balance;
                            const displayBal =
                              isFuliza && fulizaRemaining !== null ? fulizaRemaining : liveSubBal;
                            const isSelected = editingSubId === sub.id;

                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  if (isFuliza && fulizaRemaining !== null) {
                                    setWalletSheetOpen(false);
                                    onNavigate('debt');
                                    return;
                                  }
                                  if (isSelected) {
                                    setEditingSubId(null);
                                  } else {
                                    setEditingSubId(sub.id);
                                    setSubBalanceInput(String(sub.balance));
                                  }
                                }}
                                className={`text-left bg-white rounded-[20px] border p-3.5 shadow-xs transition-all active:scale-[0.98] ${
                                  isSelected
                                    ? 'border-slate-900 ring-1 ring-slate-900'
                                    : 'border-slate-200/70'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-semibold text-slate-800 truncate">
                                    {sub.name}
                                  </span>
                                  <span
                                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                                      sub.kind === 'loan'
                                        ? 'bg-rose-50 text-rose-600'
                                        : 'bg-emerald-50 text-emerald-700'
                                    }`}
                                  >
                                    {sub.kind === 'loan'
                                      ? 'Loan'
                                      : liveWallet.type === 'bank'
                                        ? 'Bank'
                                        : 'Save'}
                                  </span>
                                </div>

                                <p
                                  className={`font-mono-num text-sm font-bold mt-2 ${
                                    sub.kind === 'loan' && displayBal > 0
                                      ? 'text-rose-600'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {mask(displayBal, true)}
                                </p>
                                <p className="text-[10px] text-slate-400 mt-0.5">
                                  {isFuliza && fulizaRemaining !== null
                                    ? 'Pay in Debts'
                                    : isSelected
                                      ? 'Selected'
                                      : 'Tap to manage'}
                                </p>
                              </button>
                            );
                          })}
                        </div>

                        {/* Dedicated Popup Modal for Selected Sub-Account */}
                        {editingSubId && (() => {
                          const activeSub = (liveWallet.subAccounts ?? []).find(
                            (s) => s.id === editingSubId
                          );
                          if (!activeSub) return null;
                          const subEp = makeSubEndpointId(liveWallet.id, activeSub.id);
                          const liveSubBal =
                            walletMetrics?.subBalances[activeSub.id] ?? activeSub.balance;

                          const subNameLower = activeSub.name.toLowerCase();
                          const subFirstWord = subNameLower.split(/\s+/)[0];
                          const subHistory = sortTransactionsNewestFirst(
                            state.transactions.filter((tx) => {
                              if (tx.walletId === subEp || tx.toWalletId === subEp) return true;
                              // Also match orphaned transfers by sub-account name (e.g. "Ziidi mmf")
                              const srcSub = parseSubEndpointId(tx.walletId);
                              const dstSub = parseSubEndpointId(tx.toWalletId);
                              const lowerTitle = tx.title.toLowerCase();
                              const titleMatches =
                                lowerTitle.includes(subNameLower) ||
                                (subFirstWord.length >= 4 && lowerTitle.includes(subFirstWord));
                              if (
                                titleMatches &&
                                (srcSub?.walletId === liveWallet.id ||
                                  dstSub?.walletId === liveWallet.id)
                              ) {
                                return true;
                              }
                              return false;
                            })
                          ).slice(0, 8);

                          return (
                            <div
                              className="fixed inset-0 z-[70] flex items-start sm:items-center justify-center bg-slate-950/55 backdrop-blur-[3px] pt-14 px-4 pb-4 sm:p-4 overflow-y-auto"
                              role="dialog"
                              aria-modal="true"
                              aria-label={activeSub.name}
                              onClick={() => setEditingSubId(null)}
                            >
                              <div
                                className="w-full max-w-sm max-h-[82dvh] bg-white rounded-[26px] border border-slate-200/80 overflow-hidden flex flex-col shadow-2xl animate-pact-in"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
                                  <div className="min-w-0">
                                    <p className="text-base font-bold text-slate-900 truncate">
                                      {activeSub.name}
                                    </p>
                                    <p className="text-xs font-mono-num text-emerald-600 font-semibold mt-0.5">
                                      {mask(liveSubBal)}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setEditingSubId(null)}
                                    className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0"
                                    aria-label="Close popup"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>

                                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                                  {activeSub.kind !== 'loan' && (
                                    <div className="grid grid-cols-2 gap-2.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSubId(null);
                                          setWalletSheetOpen(false);
                                          onOpenQuickLog('transfer', liveWallet.id, subEp);
                                        }}
                                        className="py-2.5 px-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 transition-colors"
                                      >
                                        Deposit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSubId(null);
                                          setWalletSheetOpen(false);
                                          onOpenQuickLog('transfer', subEp, liveWallet.id);
                                        }}
                                        className="py-2.5 px-3 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200/80 transition-colors"
                                      >
                                        Withdraw
                                      </button>
                                    </div>
                                  )}

                                  {/* Sub-Account Transaction History */}
                                  <div className="space-y-2">
                                    <p className="text-xs font-semibold text-slate-500">
                                      Transaction history
                                    </p>
                                    <div className="rounded-2xl bg-slate-50 border border-slate-100 divide-y divide-slate-100 overflow-hidden">
                                      {subHistory.length === 0 ? (
                                        <p className="py-5 px-3 text-center text-xs text-slate-400">
                                          No movements recorded for {activeSub.name} yet.
                                        </p>
                                      ) : (
                                        subHistory.map((tx) => {
                                          const isDeposit =
                                            tx.kind === 'inflow' ||
                                            tx.toWalletId === subEp ||
                                            (tx.kind === 'transfer' &&
                                              tx.walletId !== subEp &&
                                              tx.toWalletId?.startsWith(`sub:${liveWallet.id}:`));
                                          return (
                                            <div
                                              key={tx.id}
                                              className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white"
                                            >
                                              <div className="min-w-0">
                                                <p className="text-xs font-medium text-slate-900 truncate">
                                                  {tx.title}
                                                </p>
                                                <p className="text-[10px] font-mono-num text-slate-400">
                                                  {formatTransactionTimestamp(tx)}
                                                </p>
                                              </div>
                                              <span
                                                className={`font-mono-num text-xs font-semibold shrink-0 ${
                                                  isDeposit ? 'text-emerald-600' : 'text-slate-900'
                                                }`}
                                              >
                                                {isDeposit ? '+' : '-'}
                                                {mask(tx.amount)}
                                              </span>
                                            </div>
                                          );
                                        })
                                      )}
                                    </div>
                                  </div>

                                  <div className="pt-3 border-t border-slate-100 space-y-2">
                                    <label className="block text-xs font-medium text-slate-500">
                                      Starting / Reconciled Balance ({currency})
                                    </label>
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={subBalanceInput}
                                        onChange={(e) => setSubBalanceInput(e.target.value)}
                                        className="min-w-0 flex-1 px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleSaveSubBalance(activeSub)}
                                        className="shrink-0 px-4 py-2.5 rounded-xl bg-[#0B0F17] text-white text-xs font-semibold"
                                      >
                                        Save
                                      </button>
                                    </div>
                                  </div>

                                  {!CORE_SUB_IDS.has(activeSub.id) && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSubAccount(activeSub.id)}
                                      className="w-full py-2 text-xs font-semibold text-rose-600"
                                    >
                                      Remove {activeSub.name}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* Wallet Activity */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <p className="text-xs font-semibold text-slate-500">
                          {liveWallet.name} activity
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setWalletSheetOpen(false);
                            onOpenWalletLedger(liveWallet.id);
                          }}
                          className="text-xs font-semibold text-emerald-600"
                        >
                          See all
                        </button>
                      </div>

                      <div className="bg-white rounded-[22px] border border-slate-200/70 overflow-hidden divide-y divide-slate-100">
                        {walletTx.length === 0 ? (
                          <div className="py-8 px-4 text-center text-xs text-slate-400">
                            No activity on {liveWallet.name} yet.
                          </div>
                        ) : (
                          walletTx.map((tx) => {
                            const incomingTransfer =
                              tx.kind === 'transfer' && tx.toWalletId === liveWallet.id;
                            const isPositive = tx.kind === 'inflow' || incomingTransfer;
                            return (
                              <div
                                key={tx.id}
                                className="px-4 py-3 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-slate-900 truncate">
                                    {tx.title}
                                  </p>
                                  <p className="text-[11px] font-mono-num text-slate-400">
                                    {formatTransactionTimestamp(tx)}
                                  </p>
                                </div>
                                <p
                                  className={`font-mono-num text-sm font-semibold shrink-0 ${
                                    isPositive ? 'text-emerald-600' : 'text-slate-900'
                                  }`}
                                >
                                  {isPositive ? '+' : '-'}
                                  {mask(tx.amount)}
                                </p>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <form
                    onSubmit={handleSaveWallet}
                    className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-4"
                  >
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-500">Wallet name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. M-Pesa, Equity Bank, Cash"
                        value={wName}
                        onChange={(e) => setWName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-500">Type</label>
                        <select
                          value={wType}
                          onChange={(e) => setWType(e.target.value as WalletType)}
                          className="w-full px-3 py-2.5 text-sm bg-slate-50 rounded-xl"
                        >
                          <option value="mpesa">M-Pesa / Mobile</option>
                          <option value="cash">Cash</option>
                          <option value="bank">Bank</option>
                          <option value="mmf">MMF / Vault</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-500">
                          Opening ({currency})
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={wOpening}
                          onChange={(e) => setWOpening(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 rounded-2xl bg-[#0B0F17] text-white text-sm font-bold"
                    >
                      {liveWallet ? 'Save Changes' : 'Add Wallet'}
                    </button>

                    {liveWallet && state.wallets.length > 1 && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirm({
                            title: `Delete "${liveWallet.name}"?`,
                            description: 'Existing transactions remain in your ledger.',
                            confirmLabel: 'Delete',
                            tone: 'danger',
                          });
                          if (!ok) return;
                          deleteWallet(liveWallet.id);
                          setWalletSheetOpen(false);
                          toast({ title: 'Wallet removed', tone: 'info' });
                        }}
                        className="w-full py-2 rounded-xl text-xs font-semibold text-rose-600"
                      >
                        Delete Wallet
                      </button>
                    )}
                  </form>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
