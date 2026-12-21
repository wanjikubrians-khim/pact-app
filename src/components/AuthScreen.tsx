'use client';

import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail, User } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';

interface AuthScreenProps {
  open: boolean;
  onClose: () => void;
  initialMode?: 'signin' | 'signup';
}

export function AuthScreen({ open, onClose, initialMode = 'signin' }: AuthScreenProps) {
  const { signInWithPassword, signUpWithPassword, supabaseReady } = usePact();
  const { toast } = useFeedback();

  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!supabaseReady) {
      setErrorMsg('Cloud authentication is not configured in this environment.');
      return;
    }

    setSubmitting(true);

    if (mode === 'forgot') {
      if (!supabase) {
        setSubmitting(false);
        return;
      }
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      setSubmitting(false);
      if (error) {
        setErrorMsg(error.message);
        toast({ title: 'Reset failed', description: error.message, tone: 'error' });
      } else {
        toast({
          title: 'Reset link sent',
          description: `Check ${email.trim()} to reset your password.`,
          tone: 'success',
        });
        setMode('signin');
      }
      return;
    }

    const err =
      mode === 'signin'
        ? await signInWithPassword(email.trim(), password)
        : await signUpWithPassword(email.trim(), password, username.trim());

    setSubmitting(false);

    if (err) {
      setErrorMsg(err);
      toast({
        title: mode === 'signin' ? 'Sign in failed' : 'Sign up failed',
        description: err,
        tone: 'error',
      });
      return;
    }

    toast({
      title: mode === 'signin' ? 'Welcome back' : 'Account created',
      description:
        mode === 'signin'
          ? 'Syncing your Pact cloud workspace.'
          : 'Your unified Pact & Synk account is ready.',
      tone: 'success',
    });
    setPassword('');
    onClose();
  };

  const headline =
    mode === 'signin'
      ? 'Welcome Back'
      : mode === 'signup'
        ? 'Create Your Pact'
        : 'Reset Password';

  const subtitle =
    mode === 'signin'
      ? 'Pick up right where you left off.'
      : mode === 'signup'
        ? 'One account works across Pact and Synk.'
        : 'We will send a secure recovery link to your email.';

  return (
    <div
      className="fixed inset-0 z-[75] flex items-stretch sm:items-center justify-center bg-slate-950/60 backdrop-blur-md sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={headline}
    >
      <div className="w-full sm:max-w-[420px] min-h-dvh sm:min-h-0 bg-white sm:rounded-[32px] overflow-hidden shadow-2xl flex flex-col animate-pact-in">
        {/* Sculpted Layered Wave Header */}
        <div className="relative bg-[#090F1A] text-white px-7 pt-12 sm:pt-9 pb-14 overflow-hidden shrink-0">
          {/* Flowing layered emerald/teal/indigo ribbons */}
          <svg
            viewBox="0 0 420 230"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="pactWave1" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#0D9488" stopOpacity="0.12" />
              </linearGradient>
              <linearGradient id="pactWave2" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#14B8A6" stopOpacity="0.4" />
              </linearGradient>
              <linearGradient id="pactWave3" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.28" />
              </linearGradient>
            </defs>

            <path
              d="M-20 115 C 90 155, 195 40, 310 68 C 365 82, 405 55, 445 30 L 445 -20 L -20 -20 Z"
              fill="url(#pactWave1)"
            />
            <path
              d="M-20 148 C 110 185, 225 65, 345 96 C 390 108, 420 92, 445 78 L 445 18 C 380 42, 315 24, 240 52 C 145 88, 70 118, -20 92 Z"
              fill="url(#pactWave2)"
            />
            <path
              d="M-20 164 C 95 198, 225 92, 350 116 C 392 124, 420 115, 445 104 L 445 80 C 385 95, 305 64, 215 102 C 130 138, 60 152, -20 132 Z"
              fill="url(#pactWave3)"
            />
            {/* Crisp white curved bottom cut into form */}
            <path
              d="M0 202 C 135 232, 275 168, 420 198 L 420 232 L 0 232 Z"
              fill="#FFFFFF"
            />
          </svg>

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between mb-10">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center">
                <span className="text-sm font-extrabold text-white">P</span>
              </div>
              <span className="text-sm font-bold tracking-tight text-white">Pact</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-white/90 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
          </div>

          {/* Headline */}
          <div className="relative z-10 pb-2">
            <h1 className="text-[28px] font-extrabold tracking-tight text-white leading-tight">
              {headline}
            </h1>
            <p className="text-xs text-slate-300 mt-1.5">{subtitle}</p>
          </div>
        </div>

        {/* Clean Airy Form Canvas */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 px-7 pt-3 pb-8 flex flex-col justify-between bg-white"
        >
          <div className="space-y-5">
            {mode === 'signup' && (
              <div className="flex items-center gap-3 border-b border-slate-200 focus-within:border-emerald-600 py-3 transition-colors">
                <div className="h-8 w-8 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 text-slate-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full text-sm font-medium text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
                />
              </div>
            )}

            <div className="flex items-center gap-3 border-b border-slate-200 focus-within:border-emerald-600 py-3 transition-colors">
              <div className="h-8 w-8 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 text-slate-500">
                <Mail className="w-4 h-4" />
              </div>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full text-sm font-medium text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
              />
            </div>

            {mode !== 'forgot' && (
              <div className="space-y-2">
                <div className="flex items-center gap-3 border-b border-slate-200 focus-within:border-emerald-600 py-3 transition-colors">
                  <div className="h-8 w-8 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 text-slate-500">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full text-sm font-medium text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="p-1 text-slate-400 hover:text-slate-700 transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {mode === 'signin' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setMode('forgot');
                      }}
                      className="text-xs font-semibold text-emerald-700 hover:text-emerald-600"
                    >
                      Forgot password?
                    </button>
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200/80 rounded-xl px-3.5 py-2.5">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-2xl bg-[#0B0F17] text-white text-sm font-bold tracking-tight hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50 transition-all shadow-lg shadow-slate-900/15 flex items-center justify-center gap-2 mt-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'signin'
                ? 'Log in'
                : mode === 'signup'
                  ? 'Create account'
                  : 'Send recovery link'}
            </button>
          </div>

          {/* Clean Footer Switch */}
          <div className="pt-8 text-center space-y-3">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-100" />
              <span className="text-[11px] font-medium text-slate-400">Unified Pact & Synk ID</span>
              <div className="h-px flex-1 bg-slate-100" />
            </div>

            {mode === 'signin' ? (
              <p className="text-xs text-slate-500">
                New here?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode('signup');
                  }}
                  className="font-bold text-slate-900 hover:text-emerald-700"
                >
                  Sign up
                </button>
              </p>
            ) : (
              <p className="text-xs text-slate-500">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode('signin');
                  }}
                  className="font-bold text-slate-900 hover:text-emerald-700"
                >
                  Log in
                </button>
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
