'use client';

import React, { useState } from 'react';
import { Check, Link2, LogOut, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
}

export function AccountModal({ open, onClose }: AccountModalProps) {
  const {
    state,
    user,
    supabaseReady,
    signInWithPassword,
    signUpWithPassword,
    signOut,
    updateSettings,
    clearLocalData,
  } = usePact();
  const { toast, confirm } = useFeedback();

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    setSubmitting(true);

    const err =
      authMode === 'signin'
        ? await signInWithPassword(email, password)
        : await signUpWithPassword(email, password, username);

    setSubmitting(false);
    if (err) {
      setAuthError(err);
      toast({ title: 'Authentication failed', description: err, tone: 'error' });
    } else {
      const msg =
        authMode === 'signin'
          ? 'Signed in. Syncing your cloud workspace.'
          : 'Account created. Check your email if verification is required.';
      setAuthSuccess(msg);
      toast({ title: authMode === 'signin' ? 'Signed in' : 'Account created', description: msg, tone: 'success' });
      setPassword('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141311]/40 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account and Preferences"
    >
      <div className="w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto bg-white border-t sm:border border-[#E5E1D8] rounded-t-2xl sm:rounded-2xl safe-bottom">
        <div className="sticky top-0 bg-white flex items-center justify-between px-5 py-4 border-b border-[#E5E1D8]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A857B]">
              Identity & System
            </p>
            <h2 className="text-base font-semibold text-[#141311]">Account & Preferences</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full flex items-center justify-center text-[#5E5A52] hover:bg-[#F1EFEA]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Shared Supabase Auth Section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#1B4332]" />
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5E5A52]">
                  Unified Account (Pact & Synk)
                </h3>
              </div>
              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                  user
                    ? 'bg-[#EBF3EE] text-[#1B4332] border-[#C6DFD0]'
                    : supabaseReady
                      ? 'bg-[#F1EFEA] text-[#5E5A52] border-[#E5E1D8]'
                      : 'bg-[#FBF1E6] text-[#9A5012] border-[#EED3B3]'
                }`}
              >
                {user ? 'Connected' : supabaseReady ? 'Signed Out' : 'Local-First Mode'}
              </span>
            </div>

            {user ? (
              <div className="p-4 rounded-xl bg-[#F8F7F4] border border-[#E5E1D8] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#141311] truncate">{user.email}</p>
                  <p className="text-xs text-[#5E5A52]">
                    Same Supabase identity works across Pact and Synk independently.
                  </p>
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
                    toast({ title: 'Signed out', description: 'Switched to local mode.', tone: 'info' });
                  }}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#141311] hover:bg-[#F1EFEA]"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            ) : supabaseReady ? (
              <form onSubmit={handleAuth} className="p-4 rounded-xl bg-[#F8F7F4] border border-[#E5E1D8] space-y-3">
                <div className="grid grid-cols-2 p-1 rounded-lg bg-[#EAE7E0]">
                  <button
                    type="button"
                    onClick={() => setAuthMode('signin')}
                    className={`py-1.5 text-xs font-semibold rounded-md ${
                      authMode === 'signin' ? 'bg-white text-[#141311]' : 'text-[#5E5A52]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('signup')}
                    className={`py-1.5 text-xs font-semibold rounded-md ${
                      authMode === 'signup' ? 'bg-white text-[#141311]' : 'text-[#5E5A52]'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                {authMode === 'signup' && (
                  <input
                    type="text"
                    required
                    placeholder="Username (shared with Synk)"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E5E1D8] rounded-lg focus:outline-none focus:border-[#141311]"
                  />
                )}
                <input
                  type="email"
                  required
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E5E1D8] rounded-lg focus:outline-none focus:border-[#141311]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E5E1D8] rounded-lg focus:outline-none focus:border-[#141311]"
                />

                {authError && <p className="text-xs text-[#991B1B]">{authError}</p>}
                {authSuccess && <p className="text-xs text-[#1B4332]">{authSuccess}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-[#141311] text-white text-xs font-semibold hover:bg-[#2A2824] disabled:opacity-50"
                >
                  {submitting
                    ? 'Authenticating...'
                    : authMode === 'signin'
                      ? 'Sign In with Pact / Synk Account'
                      : 'Create Unified Account'}
                </button>
              </form>
            ) : (
              <div className="p-4 rounded-xl bg-[#F8F7F4] border border-[#E5E1D8] text-xs text-[#5E5A52] leading-relaxed">
                Running in local-first mode. Set{' '}
                <code className="font-mono-num text-[#141311]">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
                <code className="font-mono-num text-[#141311]">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>{' '}
                to the same Supabase project as Synk to enable single-account sign-in and cloud sync.
              </div>
            )}
          </section>

          {/* Preferences */}
          <section className="space-y-3 pt-4 border-t border-[#E5E1D8]">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5E5A52]">
              Cycle & Discipline Thresholds
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#8A857B] mb-1">
                  Currency
                </label>
                <select
                  value={state.settings.currency}
                  onChange={(e) => updateSettings({ currency: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E5E1D8] rounded-lg"
                >
                  <option value="KES">KES (Kenyan Shilling)</option>
                  <option value="USD">USD (US Dollar)</option>
                  <option value="EUR">EUR (Euro)</option>
                  <option value="GBP">GBP (British Pound)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#8A857B] mb-1">
                  Days Left in Cycle
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={state.settings.daysLeftInCycle}
                  onChange={(e) =>
                    updateSettings({ daysLeftInCycle: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-[#E5E1D8] rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] font-medium text-[#8A857B] mb-1">
                  Survival Mode Trigger ({state.settings.currency})
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={state.settings.survivalThreshold}
                  onChange={(e) =>
                    updateSettings({ survivalThreshold: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-[#E5E1D8] rounded-lg"
                />
              </div>
            </div>

            {/* Optional Synk Bridge */}
            <div className="p-3.5 rounded-xl bg-[#F8F7F4] border border-[#E5E1D8] flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Link2 className="w-4 h-4 text-[#5E5A52] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[#141311]">Optional Synk Bridge</p>
                  <p className="text-[11px] text-[#5E5A52]">
                    Surface Synk wishlist goals inside Vision Board when both apps share Supabase.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !state.settings.synkBridgeEnabled;
                  updateSettings({ synkBridgeEnabled: next });
                  toast({
                    title: next ? 'Synk Bridge enabled' : 'Synk Bridge disabled',
                    description: next
                      ? 'You can now inspect and import Synk wishlist items from Vision Board.'
                      : 'Pact is running fully standalone.',
                    tone: 'info',
                  });
                }}
                className={`shrink-0 h-6 w-11 rounded-full transition-colors p-0.5 ${
                  state.settings.synkBridgeEnabled ? 'bg-[#1B4332]' : 'bg-[#D1CCC0]'
                }`}
                aria-label="Toggle Synk Bridge"
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                    state.settings.synkBridgeEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* Clear Local Storage */}
          <section className="pt-4 border-t border-[#E5E1D8] flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#141311]">Clear Local Data</p>
              <p className="text-[11px] text-[#8A857B]">
                Wipes all locally stored entries and resets this device to an empty workspace.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await confirm({
                  title: 'Clear all local data?',
                  description:
                    'This wipes every locally stored transaction, debt, reset bucket, and vision item on this device.',
                  confirmLabel: 'Clear Everything',
                  tone: 'danger',
                });
                if (!ok) return;
                clearLocalData();
                toast({
                  title: 'Local workspace cleared',
                  description: 'Fresh empty workspace ready.',
                  tone: 'warning',
                });
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E1D8] text-xs font-medium text-[#5E5A52] hover:text-[#991B1B] hover:bg-[#FCECEC]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear All
            </button>
          </section>

          {authSuccess && (
            <div className="flex items-center gap-2 text-xs text-[#1B4332]">
              <Check className="w-3.5 h-3.5" />
              <span>{authSuccess}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
