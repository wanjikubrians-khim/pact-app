'use client';

import React, { useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Compass,
  CreditCard,
  Eye,
  EyeOff,
  Layers,
  Plus,
  ReceiptText,
  User,
} from 'lucide-react';
import {
  computeCashSummary,
  computeDebtSummary,
  computeDisciplineScore,
  computeResetSummary,
} from '@/lib/finance';
import { formatCycleLabel } from '@/lib/seed';
import { usePact } from '@/lib/store';
import type { NavTab, TransactionKind } from '@/lib/types';
import { PulseView } from './views/PulseView';
import { LedgerView } from './views/LedgerView';
import { ResetView } from './views/ResetView';
import { DebtView } from './views/DebtView';
import { VisionView } from './views/VisionView';
import { QuickLogModal } from './QuickLogModal';
import { AccountModal } from './AccountModal';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'pulse', label: 'Home', icon: Activity },
  { id: 'ledger', label: 'Ledger', icon: ReceiptText },
  { id: 'reset', label: 'Reset', icon: Layers },
  { id: 'debt', label: 'Debt', icon: CreditCard },
  { id: 'vision', label: 'Vision', icon: Compass },
];

export function PactShell() {
  const { state, user, cloudSyncStatus, shiftActiveCycle, updateSettings } = usePact();
  const [activeTab, setActiveTab] = useState<NavTab>('pulse');
  const [ledgerWalletFilter, setLedgerWalletFilter] = useState<string>('all');
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [quickLogKind, setQuickLogKind] = useState<TransactionKind>('outflow');
  const [quickLogWalletId, setQuickLogWalletId] = useState<string | undefined>(undefined);
  const [quickLogToWalletId, setQuickLogToWalletId] = useState<string | undefined>(undefined);
  const [accountOpen, setAccountOpen] = useState(false);

  const openQuickLog = (
    kind: TransactionKind = 'outflow',
    walletId?: string,
    toWalletId?: string
  ) => {
    setQuickLogKind(kind);
    setQuickLogWalletId(walletId);
    setQuickLogToWalletId(toWalletId);
    setQuickLogOpen(true);
  };

  const cash = computeCashSummary(state.transactions, state.debts, state.settings);
  const reset = computeResetSummary(state.resetPlan);
  const debt = computeDebtSummary(state.debts);
  const discipline = computeDisciplineScore(cash, reset, debt, state.pacts, state.cooldowns);
  const cycleLabel = formatCycleLabel(state.settings.activeCycle);

  const userInitial = (user?.email?.[0] ?? '').toUpperCase();

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-[#F2F4F7] text-slate-900">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-slate-200/80 bg-white px-4 py-6 justify-between">
        <div className="space-y-6">
          <div className="px-2 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#0B0F17] flex items-center justify-center shadow-sm">
                <span className="text-base font-extrabold tracking-tight text-white">P</span>
              </div>
              <div>
                <p className="text-base font-bold tracking-tight text-slate-900 leading-none">
                  Pact
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-600 mt-1">
                  Discipline OS
                </p>
              </div>
            </div>
            {discipline.score > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-mono-num text-[11px] font-bold border border-emerald-200/70">
                {discipline.score}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => openQuickLog('outflow')}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-slate-800 active:scale-[0.98] transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Record Movement
          </button>

          <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <button
              type="button"
              onClick={() => shiftActiveCycle(-1)}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white transition-colors"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold text-slate-700">{cycleLabel}</span>
            <button
              type="button"
              onClick={() => shiftActiveCycle(1)}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white transition-colors"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => setAccountOpen(true)}
          className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 flex items-center gap-3 text-left transition-colors"
        >
          <div className="h-9 w-9 rounded-full bg-[#0B0F17] text-white flex items-center justify-center shrink-0 text-xs font-bold">
            {userInitial || <User className="w-4 h-4" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {user ? user.email : 'Settings & Sign In'}
            </p>
            <p className="text-[10px] font-medium text-slate-500 flex items-center gap-1 mt-0.5">
              {cloudSyncStatus === 'synced' ? (
                <>
                  <Cloud className="w-3 h-3 text-emerald-600" />
                  <span className="text-emerald-700">Cloud synced</span>
                </>
              ) : cloudSyncStatus === 'syncing' ? (
                <>
                  <Cloud className="w-3 h-3 text-indigo-500 animate-pulse" />
                  <span>Syncing...</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-3 h-3 text-slate-400" />
                  <span>{state.settings.currency} · Local</span>
                </>
              )}
            </p>
          </div>
        </button>
      </aside>

      {/* Mobile Clean iOS Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#F2F4F7]/85 backdrop-blur-xl safe-top">
        <div className="px-4 h-14 flex items-center justify-between gap-2">
          {/* Month Pill */}
          <div className="inline-flex items-center gap-1 bg-white rounded-full px-2 py-1 shadow-[0_1px_3px_rgba(15,23,42,0.06)] border border-slate-200/70">
            <button
              type="button"
              onClick={() => shiftActiveCycle(-1)}
              className="h-7 w-7 rounded-full flex items-center justify-center text-slate-500 active:bg-slate-100"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold tracking-tight text-slate-900 px-1.5">
              {cycleLabel}
            </span>
            <button
              type="button"
              onClick={() => shiftActiveCycle(1)}
              className="h-7 w-7 rounded-full flex items-center justify-center text-slate-500 active:bg-slate-100"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Right Controls: Privacy Mask + Avatar */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => updateSettings({ hideBalances: !state.settings.hideBalances })}
              className="h-9 w-9 rounded-full bg-white border border-slate-200/70 shadow-[0_1px_3px_rgba(15,23,42,0.06)] flex items-center justify-center text-slate-600 active:scale-95 transition-transform"
              aria-label={state.settings.hideBalances ? 'Show balances' : 'Hide balances'}
            >
              {state.settings.hideBalances ? (
                <EyeOff className="w-4 h-4 text-slate-900" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className="h-9 w-9 rounded-full bg-[#0B0F17] text-white shadow-[0_2px_8px_rgba(11,15,23,0.22)] flex items-center justify-center text-xs font-bold active:scale-95 transition-transform"
              aria-label="Settings and Account"
            >
              {userInitial || <User className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 lg:pl-64 pb-32 lg:pb-12">
        <div key={activeTab} className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-6 lg:py-6 animate-pact-in">
          {activeTab === 'pulse' && (
            <PulseView
              onNavigate={(tab) => {
                if (tab === 'ledger') setLedgerWalletFilter('all');
                setActiveTab(tab);
              }}
              onOpenWalletLedger={(walletId) => {
                setLedgerWalletFilter(walletId);
                setActiveTab('ledger');
              }}
              onOpenQuickLog={(kind, walletId, toWalletId) =>
                openQuickLog(kind, walletId, toWalletId)
              }
            />
          )}
          {activeTab === 'ledger' && (
            <LedgerView
              initialWalletFilter={ledgerWalletFilter}
              onOpenQuickLog={() => openQuickLog('outflow')}
            />
          )}
          {activeTab === 'reset' && <ResetView />}
          {activeTab === 'debt' && <DebtView />}
          {activeTab === 'vision' && <VisionView />}
        </div>
      </main>

      {/* Mobile Floating iOS Frosted Capsule Tab Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 pointer-events-none px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <nav
          className="pointer-events-auto max-w-md mx-auto h-[64px] rounded-[32px] bg-white/88 backdrop-blur-2xl border border-white/90 shadow-[0_12px_36px_-8px_rgba(15,23,42,0.18),0_1px_2px_rgba(15,23,42,0.06)] grid grid-cols-5 items-center px-2"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-all active:scale-95 ${
                  active ? 'bg-slate-100/90 text-slate-900' : 'text-slate-400'
                }`}
              >
                <Icon
                  className={`w-[19px] h-[19px] ${
                    active ? 'text-emerald-600 stroke-[2.25]' : 'stroke-[1.8]'
                  }`}
                />
                <span
                  className={`text-[10px] tracking-tight ${
                    active ? 'font-bold text-slate-900' : 'font-medium text-slate-400'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Modals */}
      <QuickLogModal
        open={quickLogOpen}
        initialKind={quickLogKind}
        initialWalletId={quickLogWalletId}
        initialToWalletId={quickLogToWalletId}
        onClose={() => setQuickLogOpen(false)}
      />
      <AccountModal open={accountOpen} onClose={() => setAccountOpen(false)} />
    </div>
  );
}
