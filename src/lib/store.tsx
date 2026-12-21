'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabase/client';
import { INITIAL_PACT_STATE } from './seed';
import type {
  DebtItem,
  DisciplinePact,
  PactSettings,
  PactState,
  ResetBucket,
  SynkWishlistBridgeItem,
  Transaction,
  VisionItem,
} from './types';

const STORAGE_KEY = 'pact_state_v1';

interface PactContextValue {
  state: PactState;
  hydrated: boolean;
  user: User | null;
  authLoading: boolean;
  supabaseReady: boolean;
  synkItems: SynkWishlistBridgeItem[];
  synkSyncStatus: 'idle' | 'loading' | 'loaded' | 'unavailable';
  // Auth
  signInWithPassword: (email: string, password: string) => Promise<string | null>;
  signUpWithPassword: (email: string, password: string, username: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  // Transactions
  addTransaction: (tx: Omit<Transaction, 'id'>) => void;
  deleteTransaction: (id: string) => void;
  // Reset Plan
  updateResetIncome: (netIncome: number) => void;
  updateBucketBudget: (bucketId: string, budgetAmount: number) => void;
  toggleResetLock: () => void;
  executeResetPlan: () => void;
  // Debts
  addDebt: (debt: Omit<DebtItem, 'id'>) => void;
  logDebtPayment: (debtId: string, amount: number) => void;
  deleteDebt: (debtId: string) => void;
  // Vision Board
  addVisionItem: (item: Omit<VisionItem, 'id'>) => void;
  contributeVisionItem: (itemId: string, amount: number) => void;
  updateVisionStatus: (itemId: string, status: VisionItem['status']) => void;
  deleteVisionItem: (itemId: string) => void;
  // Discipline Pacts
  addDisciplinePact: (pact: Omit<DisciplinePact, 'id'>) => void;
  checkInPact: (pactId: string) => void;
  togglePactStatus: (pactId: string, status: DisciplinePact['status']) => void;
  // Settings & Bridge
  updateSettings: (patch: Partial<PactSettings>) => void;
  loadSynkWishlistBridge: () => Promise<void>;
  importSynkItemToVision: (item: SynkWishlistBridgeItem) => void;
  resetDemoData: () => void;
}

const PactContext = createContext<PactContextValue | null>(null);

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function PactProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PactState>(INITIAL_PACT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [synkItems, setSynkItems] = useState<SynkWishlistBridgeItem[]>([]);
  const [synkSyncStatus, setSynkSyncStatus] = useState<'idle' | 'loading' | 'loaded' | 'unavailable'>('idle');

  // Hydrate from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PactState>;
        if (parsed && parsed.settings && Array.isArray(parsed.transactions)) {
          setState({
            settings: { ...INITIAL_PACT_STATE.settings, ...parsed.settings },
            transactions: parsed.transactions,
            resetPlan: parsed.resetPlan ?? INITIAL_PACT_STATE.resetPlan,
            debts: Array.isArray(parsed.debts) ? parsed.debts : INITIAL_PACT_STATE.debts,
            visionItems: Array.isArray(parsed.visionItems)
              ? parsed.visionItems
              : INITIAL_PACT_STATE.visionItems,
            pacts: Array.isArray(parsed.pacts) ? parsed.pacts : INITIAL_PACT_STATE.pacts,
          });
        }
      }
    } catch {
      // Ignore malformed localStorage payload and keep default seed
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state, hydrated]);

  // Supabase Auth subscription
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (mounted) {
          setUser(data.user ?? null);
          setAuthLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setAuthLoading(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setUser(session?.user ?? null);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Supabase is not configured in this environment.';
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  }, []);

  const signUpWithPassword = useCallback(
    async (email: string, password: string, username: string) => {
      if (!supabase) return 'Supabase is not configured in this environment.';
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) return error.message;
      if (data.user) {
        const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') || `user_${data.user.id.slice(0, 6)}`;
        await supabase
          .from('profiles')
          .upsert({ id: data.user.id, username: cleanUsername, full_name: username.trim() }, { onConflict: 'id' });
      }
      return null;
    },
    []
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
  }, []);

  const addTransaction = useCallback((tx: Omit<Transaction, 'id'>) => {
    setState((prev) => ({
      ...prev,
      transactions: [{ ...tx, id: makeId('tx') }, ...prev.transactions],
    }));
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  }, []);

  const updateResetIncome = useCallback((netIncome: number) => {
    setState((prev) => ({
      ...prev,
      resetPlan: {
        ...prev.resetPlan,
        netIncome: Math.max(0, netIncome),
      },
    }));
  }, []);

  const updateBucketBudget = useCallback((bucketId: string, budgetAmount: number) => {
    setState((prev) => ({
      ...prev,
      resetPlan: {
        ...prev.resetPlan,
        buckets: prev.resetPlan.buckets.map((b: ResetBucket) =>
          b.id === bucketId ? { ...b, budgetAmount: Math.max(0, budgetAmount) } : b
        ),
      },
    }));
  }, []);

  const toggleResetLock = useCallback(() => {
    setState((prev) => ({
      ...prev,
      resetPlan: {
        ...prev.resetPlan,
        isLocked: !prev.resetPlan.isLocked,
      },
    }));
  }, []);

  const executeResetPlan = useCallback(() => {
    setState((prev) => ({
      ...prev,
      resetPlan: {
        ...prev.resetPlan,
        isLocked: true,
        executedAt: new Date().toISOString(),
      },
    }));
  }, []);

  const addDebt = useCallback((debt: Omit<DebtItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      debts: [{ ...debt, id: makeId('debt') }, ...prev.debts],
    }));
  }, []);

  const logDebtPayment = useCallback((debtId: string, amount: number) => {
    if (amount <= 0) return;
    setState((prev) => {
      const target = prev.debts.find((d) => d.id === debtId);
      if (!target) return prev;

      const nextPaid = Math.min(target.principal, Number((target.paidAmount + amount).toFixed(2)));
      const cleared = nextPaid >= target.principal - 0.01;

      const updatedDebts = prev.debts.map((d) =>
        d.id === debtId
          ? { ...d, paidAmount: nextPaid, status: cleared ? ('cleared' as const) : ('active' as const) }
          : d
      );

      const paymentTx: Transaction = {
        id: makeId('tx'),
        cycleKey: prev.settings.activeCycle,
        kind: 'outflow',
        title: `Debt Payment — ${target.creditor}`,
        amount,
        classification: 'debt_repayment',
        status: 'paid',
        occurredOn: new Date().toISOString().slice(0, 10),
        notes: cleared ? 'Facility cleared in full.' : 'Partial debt reduction.',
      };

      return {
        ...prev,
        debts: updatedDebts,
        transactions: [paymentTx, ...prev.transactions],
      };
    });
  }, []);

  const deleteDebt = useCallback((debtId: string) => {
    setState((prev) => ({
      ...prev,
      debts: prev.debts.filter((d) => d.id !== debtId),
    }));
  }, []);

  const addVisionItem = useCallback((item: Omit<VisionItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      visionItems: [{ ...item, id: makeId('vis') }, ...prev.visionItems],
    }));
  }, []);

  const contributeVisionItem = useCallback((itemId: string, amount: number) => {
    if (amount <= 0) return;
    setState((prev) => ({
      ...prev,
      visionItems: prev.visionItems.map((item) => {
        if (item.id !== itemId) return item;
        const nextSaved = Math.min(item.targetAmount, Number((item.savedAmount + amount).toFixed(2)));
        const reached = item.targetAmount > 0 && nextSaved >= item.targetAmount;
        return {
          ...item,
          savedAmount: nextSaved,
          status: reached ? 'achieved' : item.status === 'dreaming' ? 'funding' : item.status,
        };
      }),
    }));
  }, []);

  const updateVisionStatus = useCallback((itemId: string, status: VisionItem['status']) => {
    setState((prev) => ({
      ...prev,
      visionItems: prev.visionItems.map((item) => (item.id === itemId ? { ...item, status } : item)),
    }));
  }, []);

  const deleteVisionItem = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      visionItems: prev.visionItems.filter((item) => item.id !== itemId),
    }));
  }, []);

  const addDisciplinePact = useCallback((pact: Omit<DisciplinePact, 'id'>) => {
    setState((prev) => ({
      ...prev,
      pacts: [{ ...pact, id: makeId('pact') }, ...prev.pacts],
    }));
  }, []);

  const checkInPact = useCallback((pactId: string) => {
    setState((prev) => ({
      ...prev,
      pacts: prev.pacts.map((p) =>
        p.id === pactId ? { ...p, streakDays: p.streakDays + 1, status: 'active' } : p
      ),
    }));
  }, []);

  const togglePactStatus = useCallback((pactId: string, status: DisciplinePact['status']) => {
    setState((prev) => ({
      ...prev,
      pacts: prev.pacts.map((p) => (p.id === pactId ? { ...p, status } : p)),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<PactSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const loadSynkWishlistBridge = useCallback(async () => {
    if (!supabase || !user) {
      setSynkSyncStatus('unavailable');
      return;
    }
    setSynkSyncStatus('loading');
    try {
      const { data, error } = await supabase.rpc('get_synk_wishlist_bridge');
      if (error || !Array.isArray(data)) {
        setSynkSyncStatus('unavailable');
        return;
      }
      setSynkItems(data as SynkWishlistBridgeItem[]);
      setSynkSyncStatus('loaded');
    } catch {
      setSynkSyncStatus('unavailable');
    }
  }, [user]);

  const importSynkItemToVision = useCallback((item: SynkWishlistBridgeItem) => {
    setState((prev) => {
      if (prev.visionItems.some((v) => v.synkWishlistId === item.id)) return prev;
      const next: VisionItem = {
        id: makeId('vis'),
        title: item.title,
        tier: 2,
        category: 'Synced from Synk',
        targetAmount: Number(item.target_amount) || 0,
        savedAmount: Number(item.current_amount) || 0,
        targetHorizon: '2027',
        status: item.is_purchased ? 'achieved' : 'funding',
        rationale: 'Imported via optional Synk account bridge.',
        moodTone: 'stone',
        synkWishlistId: item.id,
      };
      return {
        ...prev,
        visionItems: [next, ...prev.visionItems],
      };
    });
  }, []);

  const resetDemoData = useCallback(() => {
    setState(INITIAL_PACT_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo<PactContextValue>(
    () => ({
      state,
      hydrated,
      user,
      authLoading,
      supabaseReady: isSupabaseConfigured,
      synkItems,
      synkSyncStatus,
      signInWithPassword,
      signUpWithPassword,
      signOut,
      addTransaction,
      deleteTransaction,
      updateResetIncome,
      updateBucketBudget,
      toggleResetLock,
      executeResetPlan,
      addDebt,
      logDebtPayment,
      deleteDebt,
      addVisionItem,
      contributeVisionItem,
      updateVisionStatus,
      deleteVisionItem,
      addDisciplinePact,
      checkInPact,
      togglePactStatus,
      updateSettings,
      loadSynkWishlistBridge,
      importSynkItemToVision,
      resetDemoData,
    }),
    [
      state,
      hydrated,
      user,
      authLoading,
      synkItems,
      synkSyncStatus,
      signInWithPassword,
      signUpWithPassword,
      signOut,
      addTransaction,
      deleteTransaction,
      updateResetIncome,
      updateBucketBudget,
      toggleResetLock,
      executeResetPlan,
      addDebt,
      logDebtPayment,
      deleteDebt,
      addVisionItem,
      contributeVisionItem,
      updateVisionStatus,
      deleteVisionItem,
      addDisciplinePact,
      checkInPact,
      togglePactStatus,
      updateSettings,
      loadSynkWishlistBridge,
      importSynkItemToVision,
      resetDemoData,
    ]
  );

  return <PactContext.Provider value={value}>{children}</PactContext.Provider>;
}

export function usePact(): PactContextValue {
  const ctx = useContext(PactContext);
  if (!ctx) throw new Error('usePact must be used inside PactProvider');
  return ctx;
}
