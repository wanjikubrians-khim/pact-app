'use client';

import React, { useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Coins,
  Download,
  EyeOff,
  Link2,
  LogIn,
  LogOut,
  ShieldAlert,
  Trash2,
  User,
  UserX,
} from 'lucide-react';
import { exportTransactionsToCsv, formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import { AuthScreen } from './AuthScreen';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
}

type ExpandedRow = 'currency' | 'threshold' | 'days' | null;

export function AccountModal({ open, onClose }: AccountModalProps) {
  const {
    state,
    user,
    cloudSyncStatus,
    signOut,
    updateSettings,
    clearLocalData,
    deleteAccountData,
  } = usePact();
  const { toast, confirm } = useFeedback();

  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [expanded, setExpanded] = useState<ExpandedRow>(null);

  if (!open) return null;

  const openAuth = (mode: 'signin' | 'signup') => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  const handleExportAll = () => {
    if (state.transactions.length === 0) {
      toast({
        title: 'Nothing to export',
        description: 'Record at least one movement before exporting.',
        tone: 'info',
      });
      return;
    }
    const csv = exportTransactionsToCsv(state.transactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pact-full-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({
      title: 'Data exported',
      description: `Downloaded ${state.transactions.length} ledger records.`,
      tone: 'success',
    });
  };

  const handleDeleteAccount = async () => {
    const ok = await confirm({
      title: 'Delete Pact account data?',
      description: user
        ? `This permanently deletes all Pact cloud records for ${user.email}, clears this device, and signs you out. Your separate Synk calendar data will not be touched.`
        : 'This permanently wipes all local Pact data on this device.',
      confirmLabel: 'Delete Permanently',
      tone: 'danger',
    });
    if (!ok) return;

    const err = await deleteAccountData();
    if (err) {
      toast({ title: 'Deletion failed', description: err, tone: 'error' });
      return;
    }
    toast({
      title: 'Account data deleted',
      description: 'All Pact data has been removed.',
      tone: 'warning',
    });
    onClose();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center bg-slate-950/45 backdrop-blur-[3px] sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        onClick={onClose}
      >
        <div
          className="w-full sm:max-w-[440px] h-dvh sm:h-auto sm:max-h-[88dvh] bg-[#F2F4F7] sm:rounded-[28px] overflow-hidden flex flex-col shadow-2xl animate-pact-in"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Native iOS Top Bar */}
          <header className="shrink-0 bg-[#F2F4F7]/95 backdrop-blur-md px-4 pt-10 sm:pt-5 pb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="h-9 w-9 rounded-full bg-white border border-slate-200/80 shadow-xs flex items-center justify-center text-slate-700 hover:bg-slate-50 active:scale-95 transition-all"
              aria-label="Close Settings"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="text-base font-bold tracking-tight text-slate-900">Settings</h2>
            <div className="w-9" />
          </header>

          {/* Scrollable Grouped iOS Sections */}
          <div className="flex-1 overflow-y-auto px-4 pb-10 space-y-6 safe-bottom">
            {/* Account */}
            <section className="space-y-2">
              <p className="px-2 text-xs font-semibold text-slate-500">Account</p>
              <div className="bg-white rounded-[22px] border border-slate-200/70 divide-y divide-slate-100 overflow-hidden shadow-xs">
                {user ? (
                  <>
                    <div className="px-4 py-3.5 flex items-center gap-3">
                      <div className="h-11 w-11 rounded-full bg-[#0B0F17] text-white flex items-center justify-center text-sm font-bold shrink-0">
                        {(user.email?.[0] ?? 'P').toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{user.email}</p>
                        <p className="text-[11px] font-medium text-emerald-600 flex items-center gap-1 mt-0.5">
                          <Cloud className="w-3 h-3" />
                          {cloudSyncStatus === 'syncing' ? 'Syncing cloud...' : 'Cloud synced'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: 'Sign out of Pact?',
                          description: 'Cloud sync will pause until you sign back in.',
                          confirmLabel: 'Sign Out',
                        });
                        if (!ok) return;
                        await signOut();
                        toast({
                          title: 'Signed out',
                          description: 'Switched back to local mode.',
                          tone: 'info',
                        });
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                          <LogOut className="w-4 h-4" />
                        </div>
                        <span className="text-sm font-medium text-slate-900">Sign Out</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openAuth('signin')}
                      className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl bg-[#0B0F17] text-emerald-400 flex items-center justify-center">
                          <LogIn className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">Sign In to Pact</p>
                          <p className="text-[11px] text-slate-400">
                            Sync across devices · works with Synk ID
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openAuth('signup')}
                      className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                          <User className="w-4 h-4" />
                        </div>
                        <span className="text-sm font-medium text-slate-900">Create Account</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300" />
                    </button>
                  </>
                )}
              </div>
            </section>

            {/* General */}
            <section className="space-y-2">
              <p className="px-2 text-xs font-semibold text-slate-500">General</p>
              <div className="bg-white rounded-[22px] border border-slate-200/70 divide-y divide-slate-100 overflow-hidden shadow-xs">
                {/* Currency */}
                <div>
                  <button
                    type="button"
                    onClick={() => setExpanded((v) => (v === 'currency' ? null : 'currency'))}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                        <Coins className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium text-slate-900">Currency</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono-num font-semibold text-slate-500">
                        {state.settings.currency}
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 text-slate-300 transition-transform ${
                          expanded === 'currency' ? 'rotate-90' : ''
                        }`}
                      />
                    </div>
                  </button>
                  {expanded === 'currency' && (
                    <div className="px-4 pb-3.5 pt-1 flex flex-wrap gap-2 bg-slate-50/70">
                      {(['KES', 'USD', 'EUR', 'GBP'] as const).map((cur) => (
                        <button
                          key={cur}
                          type="button"
                          onClick={() => {
                            updateSettings({ currency: cur });
                            setExpanded(null);
                            toast({ title: 'Currency updated', description: cur, tone: 'success' });
                          }}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                            state.settings.currency === cur
                              ? 'bg-slate-900 text-white'
                              : 'bg-white border border-slate-200 text-slate-600'
                          }`}
                        >
                          {cur}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Survival Trigger */}
                <div>
                  <button
                    type="button"
                    onClick={() => setExpanded((v) => (v === 'threshold' ? null : 'threshold'))}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                        <ShieldAlert className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium text-slate-900">Survival Trigger</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono-num font-semibold text-slate-500">
                        {formatCurrency(state.settings.survivalThreshold, state.settings.currency, true)}
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 text-slate-300 transition-transform ${
                          expanded === 'threshold' ? 'rotate-90' : ''
                        }`}
                      />
                    </div>
                  </button>
                  {expanded === 'threshold' && (
                    <div className="px-4 pb-3.5 pt-1 bg-slate-50/70">
                      <input
                        type="number"
                        min={0}
                        step={100}
                        value={state.settings.survivalThreshold}
                        onChange={(e) =>
                          updateSettings({
                            survivalThreshold: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-3.5 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
                      />
                    </div>
                  )}
                </div>

                {/* Days Left */}
                <div>
                  <button
                    type="button"
                    onClick={() => setExpanded((v) => (v === 'days' ? null : 'days'))}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium text-slate-900">Days Left in Cycle</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono-num font-semibold text-slate-500">
                        {state.settings.daysLeftInCycle}d
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 text-slate-300 transition-transform ${
                          expanded === 'days' ? 'rotate-90' : ''
                        }`}
                      />
                    </div>
                  </button>
                  {expanded === 'days' && (
                    <div className="px-4 pb-3.5 pt-1 bg-slate-50/70">
                      <input
                        type="number"
                        min={1}
                        max={31}
                        value={state.settings.daysLeftInCycle}
                        onChange={(e) =>
                          updateSettings({
                            daysLeftInCycle: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full px-3.5 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
                      />
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Security & Connected Apps */}
            <section className="space-y-2">
              <p className="px-2 text-xs font-semibold text-slate-500">Privacy & Integrations</p>
              <div className="bg-white rounded-[22px] border border-slate-200/70 divide-y divide-slate-100 overflow-hidden shadow-xs">
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                      <EyeOff className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-slate-900">Hide Balances</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={state.settings.hideBalances}
                    onClick={() => {
                      const next = !state.settings.hideBalances;
                      updateSettings({ hideBalances: next });
                      toast({
                        title: next ? 'Privacy mode on' : 'Privacy mode off',
                        description: next
                          ? 'Balances are masked on Home.'
                          : 'Balances are visible.',
                        tone: 'info',
                      });
                    }}
                    className={`shrink-0 h-7 w-12 rounded-full transition-colors p-0.5 ${
                      state.settings.hideBalances ? 'bg-emerald-500' : 'bg-slate-200'
                    }`}
                    aria-label="Toggle Hide Balances"
                  >
                    <span
                      className={`block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                        state.settings.hideBalances ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                      <Link2 className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-slate-900">Synk Wishlist Bridge</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={state.settings.synkBridgeEnabled}
                    onClick={() => {
                      const next = !state.settings.synkBridgeEnabled;
                      updateSettings({ synkBridgeEnabled: next });
                      toast({
                        title: next ? 'Synk Bridge enabled' : 'Synk Bridge disabled',
                        description: next
                          ? 'Inspect and import Synk wishlists from Vision Board.'
                          : 'Running completely standalone.',
                        tone: 'info',
                      });
                    }}
                    className={`shrink-0 h-7 w-12 rounded-full transition-colors p-0.5 ${
                      state.settings.synkBridgeEnabled ? 'bg-emerald-500' : 'bg-slate-200'
                    }`}
                    aria-label="Toggle Synk Bridge"
                  >
                    <span
                      className={`block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                        state.settings.synkBridgeEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </section>

            {/* Data & Danger Zone */}
            <section className="space-y-2">
              <p className="px-2 text-xs font-semibold text-slate-500">Data & Account</p>
              <div className="bg-white rounded-[22px] border border-slate-200/70 divide-y divide-slate-100 overflow-hidden shadow-xs">
                <button
                  type="button"
                  onClick={handleExportAll}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                      <Download className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-slate-900">Export All Data (CSV)</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const ok = await confirm({
                      title: 'Clear local cache?',
                      description:
                        'Wipes locally cached data on this device. Cloud data remains untouched if signed in.',
                      confirmLabel: 'Clear Cache',
                      tone: 'danger',
                    });
                    if (!ok) return;
                    clearLocalData();
                    toast({
                      title: 'Local cache cleared',
                      description: 'Device workspace reset.',
                      tone: 'warning',
                    });
                    onClose();
                  }}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                      <Trash2 className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-slate-900">Clear Local Cache</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                </button>

                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-rose-50/60 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
                      <UserX className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-semibold text-rose-600">Delete Account</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-rose-300" />
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>

      <AuthScreen open={authOpen} initialMode={authMode} onClose={() => setAuthOpen(false)} />
    </>
  );
}
