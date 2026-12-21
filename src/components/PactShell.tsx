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
import type { NavTab } from '@/lib/types';
import { PulseView } from './views/PulseView';
import { LedgerView } from './views/LedgerView';
import { ResetView } from './views/ResetView';
import { DebtView } from './views/DebtView';
import { VisionView } from './views/VisionView';
import { QuickLogModal } from './QuickLogModal';
import { AccountModal } from './AccountModal';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'pulse', label: 'Pulse', icon: Activity },
  { id: 'ledger', label: 'Ledger', icon: ReceiptText },
  { id: 'reset', label: 'Reset', icon: Layers },
  { id: 'debt', label: 'Debt', icon: CreditCard },
  { id: 'vision', label: 'Vision', icon: Compass },
];

export function PactShell() {
  const { state, user, cloudSyncStatus, shiftActiveCycle } = usePact();
  const [activeTab, setActiveTab] = useState<NavTab>('pulse');
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const cash = computeCashSummary(state.transactions, state.debts, state.settings);
  const reset = computeResetSummary(state.resetPlan);
  const debt = computeDebtSummary(state.debts);
  const discipline = computeDisciplineScore(cash, reset, debt, state.pacts, state.cooldowns);
  const cycleLabel = formatCycleLabel(state.settings.activeCycle);

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-[#F3F5F8] text-slate-900">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-slate-200/80 bg-white px-4 py-6 justify-between">
        <div className="space-y-6">
          {/* Brand */}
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

          {/* Primary Action */}
          <button
            type="button"
            onClick={() => setQuickLogOpen(true)}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-slate-800 active:scale-[0.98] transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Record Movement
          </button>

          {/* Month Cycle Switcher */}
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

          {/* Navigation */}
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

        {/* Account & Sync Pill */}
        <button
          type="button"
          onClick={() => setAccountOpen(true)}
          className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 flex items-center gap-3 text-left transition-colors"
        >
          <div className="h-9 w-9 rounded-full bg-white border border-slate-200 flex items-center justify-center shrink-0">
            <User className="w-4 h-4 text-slate-600" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {user ? user.email : 'Local Mode'}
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
                  <span>{state.settings.currency} · Offline ready</span>
                </>
              )}
            </p>
          </div>
        </button>
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 pact-glass border-b border-slate-200/70 safe-top">
        <div className="px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#0B0F17] flex items-center justify-center">
              <span className="text-sm font-extrabold text-white">P</span>
            </div>
            <div className="flex items-center gap-1 bg-slate-100 rounded-full px-1.5 py-0.5">
              <button
                type="button"
                onClick={() => shiftActiveCycle(-1)}
                className="p-0.5 text-slate-500"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-semibold text-slate-800 px-1">{cycleLabel}</span>
              <button
                type="button"
                onClick={() => shiftActiveCycle(1)}
                className="p-0.5 text-slate-500"
                aria-label="Next month"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuickLogOpen(true)}
              className="h-8 px-3.5 rounded-full bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1 active:scale-95 transition-transform"
            >
              <Plus className="w-3.5 h-3.5" />
              Log
            </button>
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className="h-8 w-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600"
              aria-label="Account and Preferences"
            >
              <User className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 lg:pl-64 pb-28 lg:pb-12">
        <div key={activeTab} className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-pact-in">
          {activeTab === 'pulse' && (
            <PulseView onNavigate={setActiveTab} onOpenQuickLog={() => setQuickLogOpen(true)} />
          )}
          {activeTab === 'ledger' && <LedgerView onOpenQuickLog={() => setQuickLogOpen(true)} />}
          {activeTab === 'reset' && <ResetView />}
          {activeTab === 'debt' && <DebtView />}
          {activeTab === 'vision' && <VisionView />}
        </div>
      </main>

      {/* Mobile Native Frosted Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 pact-glass border-t border-slate-200/80 safe-bottom"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="flex flex-col items-center justify-center gap-1 transition-colors"
              >
                <span
                  className={`flex items-center justify-center h-7 w-12 rounded-full transition-colors ${
                    active ? 'bg-slate-900 text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4 stroke-[2]" />
                </span>
                <span
                  className={`text-[10px] font-semibold tracking-tight ${
                    active ? 'text-slate-900' : 'text-slate-400'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <QuickLogModal open={quickLogOpen} onClose={() => setQuickLogOpen(false)} />
      <AccountModal open={accountOpen} onClose={() => setAccountOpen(false)} />
    </div>
  );
}
