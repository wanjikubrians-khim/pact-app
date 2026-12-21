'use client';

import React, { useState } from 'react';
import {
  Activity,
  Compass,
  CreditCard,
  Layers,
  Plus,
  ReceiptText,
  User,
} from 'lucide-react';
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
  const { state, user } = usePact();
  const [activeTab, setActiveTab] = useState<NavTab>('pulse');
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-[#F8F7F4] text-[#141311]">
      {/* Desktop Left Architectural Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 border-r border-[#E5E1D8] bg-[#F8F7F4] px-4 py-6 justify-between">
        <div className="space-y-6">
          {/* Brand Wordmark */}
          <div className="px-2 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-[#141311] flex items-center justify-center">
                <span className="font-editorial text-xl leading-none text-[#F8F7F4]">P</span>
              </div>
              <div>
                <p className="text-sm font-semibold tracking-tight text-[#141311]">Pact</p>
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#8A857B]">
                  Discipline Ledger
                </p>
              </div>
            </div>
          </div>

          {/* Primary Log Action */}
          <button
            type="button"
            onClick={() => setQuickLogOpen(true)}
            className="w-full py-2.5 px-3.5 rounded-xl bg-[#141311] text-[#F8F7F4] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#2A2824] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Record Entry
          </button>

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
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-white text-[#141311] border border-[#E5E1D8]'
                      : 'text-[#5E5A52] hover:text-[#141311] hover:bg-[#EFECE5] border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-[#1B4332]' : 'text-[#8A857B]'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account Footer */}
        <button
          type="button"
          onClick={() => setAccountOpen(true)}
          className="w-full p-3 rounded-xl bg-white border border-[#E5E1D8] hover:border-[#D1CCC0] flex items-center gap-2.5 text-left transition-colors"
        >
          <div className="h-8 w-8 rounded-full bg-[#F1EFEA] flex items-center justify-center shrink-0">
            <User className="w-4 h-4 text-[#5E5A52]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#141311] truncate">
              {user ? user.email : 'Local Workspace'}
            </p>
            <p className="text-[10px] text-[#8A857B] truncate">
              {state.settings.currency} · Cycle {state.settings.activeCycle}
            </p>
          </div>
        </button>
      </aside>

      {/* Mobile Top Bar (Apple HIG Clean Header) */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#F8F7F4]/90 backdrop-blur-md border-b border-[#E5E1D8] safe-top">
        <div className="px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-[#141311] flex items-center justify-center">
              <span className="font-editorial text-lg leading-none text-[#F8F7F4]">P</span>
            </div>
            <span className="text-base font-semibold tracking-tight text-[#141311]">Pact</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuickLogOpen(true)}
              className="h-8 px-3 rounded-full bg-[#141311] text-[#F8F7F4] text-xs font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Log
            </button>
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className="h-8 w-8 rounded-full bg-white border border-[#E5E1D8] flex items-center justify-center text-[#5E5A52]"
              aria-label="Account and Preferences"
            >
              <User className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 lg:pl-60 pb-24 lg:pb-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeTab === 'pulse' && (
            <PulseView
              onNavigate={setActiveTab}
              onOpenQuickLog={() => setQuickLogOpen(true)}
            />
          )}
          {activeTab === 'ledger' && (
            <LedgerView onOpenQuickLog={() => setQuickLogOpen(true)} />
          )}
          {activeTab === 'reset' && <ResetView />}
          {activeTab === 'debt' && <DebtView />}
          {activeTab === 'vision' && <VisionView />}
        </div>
      </main>

      {/* Mobile Native-Style Frosted Tab Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/92 backdrop-blur-lg border-t border-[#E5E1D8] safe-bottom"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-15 max-w-lg mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 pt-2 pb-1 transition-colors ${
                  active ? 'text-[#1B4332]' : 'text-[#8A857B]'
                }`}
              >
                <Icon className="w-5 h-5 stroke-[1.75]" />
                <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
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
