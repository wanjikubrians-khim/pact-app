'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  X,
  XCircle,
} from 'lucide-react';

export type ToastTone = 'success' | 'info' | 'warning' | 'error' | 'loading';

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: string;
  tone: ToastTone;
}

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'emerald' | 'danger';
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

interface FeedbackContextValue {
  toast: (input: ToastInput) => string;
  updateToast: (id: string, patch: Partial<ToastInput>) => void;
  dismissToast: (id: string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const scheduleDismiss = useCallback(
    (id: string, tone: ToastTone, durationMs?: number) => {
      const existing = timersRef.current.get(id);
      if (existing) clearTimeout(existing);
      if (tone === 'loading') return;
      const delay = durationMs ?? (tone === 'error' ? 4800 : 3200);
      const timer = setTimeout(() => {
        dismissToast(id);
      }, delay);
      timersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  const toast = useCallback(
    (input: ToastInput) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const tone: ToastTone = input.tone ?? 'success';
      setToasts((prev) => [...prev.slice(-3), { ...input, id, tone }]);
      scheduleDismiss(id, tone, input.durationMs);
      return id;
    },
    [scheduleDismiss]
  );

  const updateToast = useCallback(
    (id: string, patch: Partial<ToastInput>) => {
      setToasts((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          const nextTone = patch.tone ?? t.tone;
          scheduleDismiss(id, nextTone, patch.durationMs);
          return { ...t, ...patch, tone: nextTone };
        })
      );
    },
    [scheduleDismiss]
  );

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setPendingConfirm({ ...options, resolve });
    });
  }, []);

  const resolveConfirm = useCallback(
    (value: boolean) => {
      if (!pendingConfirm) return;
      pendingConfirm.resolve(value);
      setPendingConfirm(null);
    },
    [pendingConfirm]
  );

  useEffect(() => {
    if (!pendingConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') resolveConfirm(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingConfirm, resolveConfirm]);

  const value = useMemo<FeedbackContextValue>(
    () => ({ toast, updateToast, dismissToast, confirm }),
    [toast, updateToast, dismissToast, confirm]
  );

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      {/* Floating System Toast Stack */}
      <div
        className="fixed z-[70] top-4 inset-x-4 sm:top-auto sm:bottom-5 sm:right-5 sm:left-auto sm:w-[360px] flex flex-col gap-2 pointer-events-none safe-top"
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto animate-pact-in rounded-2xl bg-[#0D131D]/95 text-white border border-white/10 shadow-[0_16px_40px_-12px_rgba(9,12,18,0.65)] backdrop-blur-xl px-4 py-3 flex items-start gap-3"
          >
            <div className="mt-0.5 shrink-0">
              {item.tone === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
              {item.tone === 'info' && <Info className="w-4 h-4 text-indigo-400" />}
              {item.tone === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-400" />}
              {item.tone === 'error' && <XCircle className="w-4 h-4 text-rose-400" />}
              {item.tone === 'loading' && (
                <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold tracking-tight text-white">{item.title}</p>
              {item.description && (
                <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{item.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              className="p-0.5 rounded-md text-slate-400 hover:text-white transition-colors shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Tactile Confirmation Dialog (User Catching) */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[3px] p-0 sm:p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="pact-confirm-title"
          aria-describedby="pact-confirm-desc"
          onClick={() => resolveConfirm(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden safe-bottom animate-pact-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-2">
              <div className="flex items-center gap-2.5">
                {pendingConfirm.tone === 'danger' ? (
                  <div className="h-9 w-9 rounded-xl bg-rose-50 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                  </div>
                ) : pendingConfirm.tone === 'emerald' ? (
                  <div className="h-9 w-9 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                ) : (
                  <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                    <Info className="w-4 h-4 text-slate-700" />
                  </div>
                )}
                <h2
                  id="pact-confirm-title"
                  className="text-base font-bold tracking-tight text-slate-900"
                >
                  {pendingConfirm.title}
                </h2>
              </div>
              <p
                id="pact-confirm-desc"
                className="text-xs text-slate-500 leading-relaxed pt-1"
              >
                {pendingConfirm.description}
              </p>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => resolveConfirm(false)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                {pendingConfirm.cancelLabel ?? 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => resolveConfirm(true)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors ${
                  pendingConfirm.tone === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : pendingConfirm.tone === 'emerald'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                {pendingConfirm.confirmLabel ?? 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used inside FeedbackProvider');
  return ctx;
}
