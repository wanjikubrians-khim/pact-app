'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabase/client';
import { getLocalTimeHHMM } from './finance';
import {
  createDefaultBankSubAccounts,
  createDefaultMpesaSubAccounts,
  createDefaultWallets,
  createEmptyPactState,
  shiftCycleKey,
} from './seed';
import type {
  CooldownItem,
  DebtItem,
  DisciplinePact,
  PactSettings,
  PactState,
  RecurringBill,
  ResetBucket,
  SynkWishlistBridgeItem,
  Transaction,
  VisionItem,
  Wallet,
} from './types';

const LEGACY_STORAGE_KEY = 'pact_state_v1';
const STORAGE_KEY = 'pact_state_v2';

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'error';

interface PactContextValue {
  state: PactState;
  hydrated: boolean;
  user: User | null;
  authLoading: boolean;
  supabaseReady: boolean;
  cloudSyncStatus: CloudSyncStatus;
  synkItems: SynkWishlistBridgeItem[];
  synkSyncStatus: 'idle' | 'loading' | 'loaded' | 'unavailable';
  // Auth
  signInWithPassword: (email: string, password: string) => Promise<string | null>;
  signUpWithPassword: (email: string, password: string, username: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  // Wallets
  addWallet: (wallet: Omit<Wallet, 'id'>) => void;
  updateWallet: (walletId: string, patch: Partial<Omit<Wallet, 'id'>>) => void;
  deleteWallet: (walletId: string) => void;
  // Transactions & Cycles
  addTransaction: (tx: Omit<Transaction, 'id'>) => void;
  updateTransaction: (id: string, patch: Partial<Omit<Transaction, 'id'>>) => void;
  importTransactions: (txs: Omit<Transaction, 'id'>[]) => void;
  deleteTransaction: (id: string) => void;
  shiftActiveCycle: (deltaMonths: number) => void;
  // Reset Plan
  updateResetIncome: (netIncome: number) => void;
  addResetBucket: (bucket: Omit<ResetBucket, 'id'>) => void;
  updateBucketBudget: (bucketId: string, budgetAmount: number) => void;
  addBucketLineItem: (bucketId: string, label: string, amount: number) => void;
  deleteBucketLineItem: (bucketId: string, lineItemId: string) => void;
  deleteResetBucket: (bucketId: string) => void;
  toggleResetLock: () => void;
  executeResetPlan: () => void;
  // Debts
  addDebt: (debt: Omit<DebtItem, 'id'>) => void;
  logDebtPayment: (debtId: string, amount: number, walletId?: string, occurredOn?: string) => void;
  logBatchDebtPayments: (
    payments: { debtId: string; amount: number }[],
    walletId?: string,
    occurredOn?: string
  ) => void;
  deleteDebt: (debtId: string) => void;
  // Vision Board
  addVisionItem: (item: Omit<VisionItem, 'id'>) => void;
  updateVisionItem: (itemId: string, patch: Partial<Omit<VisionItem, 'id'>>) => void;
  contributeVisionItem: (itemId: string, amount: number) => void;
  updateVisionStatus: (itemId: string, status: VisionItem['status']) => void;
  deleteVisionItem: (itemId: string) => void;
  // Discipline Pacts
  addDisciplinePact: (pact: Omit<DisciplinePact, 'id'>) => void;
  checkInPact: (pactId: string) => void;
  togglePactStatus: (pactId: string, status: DisciplinePact['status']) => void;
  deleteDisciplinePact: (pactId: string) => void;
  // Recurring Bills
  addRecurringBill: (bill: Omit<RecurringBill, 'id'>) => void;
  markBillPaid: (billId: string, walletId?: string) => void;
  markBillsPaidBatch: (billIds: string[], walletId?: string) => void;
  deleteRecurringBill: (billId: string) => void;
  // Impulse Cooldown Vault
  addCooldownItem: (item: { title: string; amount: number; cooldownHours: 24 | 48 | 72; reason?: string }) => void;
  resolveCooldownItem: (id: string, resolution: 'defended' | 'purchased') => void;
  deleteCooldownItem: (id: string) => void;
  // Settings & Bridge
  updateSettings: (patch: Partial<PactSettings>) => void;
  loadSynkWishlistBridge: () => Promise<void>;
  importSynkItemToVision: (item: SynkWishlistBridgeItem) => void;
  clearLocalData: () => void;
  deleteAccountData: () => Promise<string | null>;
}

const PactContext = createContext<PactContextValue | null>(null);

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeState(raw: Partial<PactState> | null | undefined): PactState {
  const empty = createEmptyPactState();
  if (!raw || typeof raw !== 'object') return empty;
  const wallets =
    Array.isArray(raw.wallets) && raw.wallets.length > 0
      ? raw.wallets.map((w) => {
          if (w.type === 'mpesa' && (!Array.isArray(w.subAccounts) || w.subAccounts.length === 0)) {
            return { ...w, subAccounts: createDefaultMpesaSubAccounts() };
          }
          if (w.type === 'bank' && (!Array.isArray(w.subAccounts) || w.subAccounts.length === 0)) {
            return { ...w, subAccounts: createDefaultBankSubAccounts() };
          }
          return w;
        })
      : createDefaultWallets();
  return {
    settings: { ...empty.settings, ...(raw.settings ?? {}) },
    wallets,
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    resetPlan: raw.resetPlan ?? empty.resetPlan,
    debts: Array.isArray(raw.debts) ? raw.debts : [],
    visionItems: Array.isArray(raw.visionItems) ? raw.visionItems : [],
    pacts: Array.isArray(raw.pacts) ? raw.pacts : [],
    recurringBills: Array.isArray(raw.recurringBills) ? raw.recurringBills : [],
    cooldowns: Array.isArray(raw.cooldowns) ? raw.cooldowns : [],
  };
}

export function PactProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PactState>(() => createEmptyPactState());
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('local');
  const [synkItems, setSynkItems] = useState<SynkWishlistBridgeItem[]>([]);
  const [synkSyncStatus, setSynkSyncStatus] = useState<'idle' | 'loading' | 'loaded' | 'unavailable'>('idle');

  const cloudLoadedRef = useRef(false);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate from localStorage
  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setState(normalizeState(JSON.parse(raw) as Partial<PactState>));
      }
    } catch {
      // keep clean state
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
      // ignore storage quota errors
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
      if (mounted) {
        cloudLoadedRef.current = false;
        setUser(session?.user ?? null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Load workspace from Supabase on sign-in
  useEffect(() => {
    if (!supabase || !user || !hydrated) {
      setCloudSyncStatus('local');
      return;
    }

    let cancelled = false;
    setCloudSyncStatus('syncing');

    supabase
      .from('pact_workspaces')
      .select('payload')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        cloudLoadedRef.current = true;
        if (error) {
          setCloudSyncStatus('error');
          return;
        }
        if (data?.payload && Object.keys(data.payload as object).length > 0) {
          setState(normalizeState(data.payload as Partial<PactState>));
        }
        setCloudSyncStatus('synced');
      });

    return () => {
      cancelled = true;
    };
  }, [user, hydrated]);

  // Debounced cloud push whenever state mutates while signed in
  useEffect(() => {
    if (!supabase || !user || !hydrated || !cloudLoadedRef.current) return;

    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    setCloudSyncStatus('syncing');

    syncTimerRef.current = setTimeout(() => {
      if (!supabase || !user) return;
      supabase
        .from('pact_workspaces')
        .upsert(
          {
            user_id: user.id,
            payload: state,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        )
        .then(({ error }) => {
          setCloudSyncStatus(error ? 'error' : 'synced');
        });
    }, 700);

    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [state, user, hydrated]);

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
        const cleanUsername =
          username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') ||
          `user_${data.user.id.slice(0, 6)}`;
        await supabase
          .from('profiles')
          .upsert(
            { id: data.user.id, username: cleanUsername, full_name: username.trim() },
            { onConflict: 'id' }
          );
      }
      return null;
    },
    []
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    cloudLoadedRef.current = false;
    setUser(null);
    setCloudSyncStatus('local');
  }, []);

  const addWallet = useCallback((wallet: Omit<Wallet, 'id'>) => {
    setState((prev) => ({
      ...prev,
      wallets: [...prev.wallets, { ...wallet, id: makeId('w') }],
    }));
  }, []);

  const updateWallet = useCallback((walletId: string, patch: Partial<Omit<Wallet, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      wallets: prev.wallets.map((w) => (w.id === walletId ? { ...w, ...patch } : w)),
    }));
  }, []);

  const deleteWallet = useCallback((walletId: string) => {
    setState((prev) => {
      if (prev.wallets.length <= 1) return prev;
      return {
        ...prev,
        wallets: prev.wallets.filter((w) => w.id !== walletId),
      };
    });
  }, []);

  const addTransaction = useCallback((tx: Omit<Transaction, 'id'>) => {
    const now = new Date();
    setState((prev) => ({
      ...prev,
      transactions: [
        {
          ...tx,
          occurredTime: tx.occurredTime ?? getLocalTimeHHMM(now),
          createdAt: tx.createdAt ?? now.toISOString(),
          id: makeId('tx'),
        },
        ...prev.transactions,
      ],
    }));
  }, []);

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Omit<Transaction, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
    },
    []
  );

  const importTransactions = useCallback((txs: Omit<Transaction, 'id'>[]) => {
    if (txs.length === 0) return;
    setState((prev) => ({
      ...prev,
      transactions: [...txs.map((t) => ({ ...t, id: makeId('tx') })), ...prev.transactions],
    }));
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  }, []);

  const shiftActiveCycle = useCallback((deltaMonths: number) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        activeCycle: shiftCycleKey(prev.settings.activeCycle, deltaMonths),
      },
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

  const addResetBucket = useCallback((bucket: Omit<ResetBucket, 'id'>) => {
    setState((prev) => ({
      ...prev,
      resetPlan: {
        ...prev.resetPlan,
        buckets: [...prev.resetPlan.buckets, { ...bucket, id: makeId('b') }],
      },
    }));
  }, []);

  const updateBucketBudget = useCallback((bucketId: string, budgetAmount: number) => {
    setState((prev) => ({
      ...prev,
      resetPlan: {
        ...prev.resetPlan,
        buckets: prev.resetPlan.buckets.map((b) =>
          b.id === bucketId ? { ...b, budgetAmount: Math.max(0, budgetAmount) } : b
        ),
      },
    }));
  }, []);

  const addBucketLineItem = useCallback((bucketId: string, label: string, amount: number) => {
    if (!label.trim() || amount < 0) return;
    setState((prev) => ({
      ...prev,
      resetPlan: {
        ...prev.resetPlan,
        buckets: prev.resetPlan.buckets.map((b) =>
          b.id === bucketId
            ? {
                ...b,
                lineItems: [...b.lineItems, { id: makeId('li'), label: label.trim(), amount }],
              }
            : b
        ),
      },
    }));
  }, []);

  const deleteBucketLineItem = useCallback((bucketId: string, lineItemId: string) => {
    setState((prev) => ({
      ...prev,
      resetPlan: {
        ...prev.resetPlan,
        buckets: prev.resetPlan.buckets.map((b) =>
          b.id === bucketId
            ? { ...b, lineItems: b.lineItems.filter((li) => li.id !== lineItemId) }
            : b
        ),
      },
    }));
  }, []);

  const deleteResetBucket = useCallback((bucketId: string) => {
    setState((prev) => ({
      ...prev,
      resetPlan: {
        ...prev.resetPlan,
        buckets: prev.resetPlan.buckets.filter((b) => b.id !== bucketId),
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

  const logDebtPayment = useCallback(
    (debtId: string, amount: number, walletId?: string, occurredOn?: string) => {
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
          occurredOn: occurredOn || new Date().toISOString().slice(0, 10),
          occurredTime: getLocalTimeHHMM(),
          createdAt: new Date().toISOString(),
          walletId: walletId ?? prev.wallets[0]?.id,
          notes: cleared ? 'Facility cleared in full.' : 'Partial debt reduction.',
        };

        return {
          ...prev,
          debts: updatedDebts,
          transactions: [paymentTx, ...prev.transactions],
        };
      });
    },
    []
  );

  const logBatchDebtPayments = useCallback(
    (payments: { debtId: string; amount: number }[], walletId?: string, occurredOn?: string) => {
      const valid = payments.filter((p) => p.amount > 0);
      if (valid.length === 0) return;

      setState((prev) => {
        const payMap = new Map(valid.map((p) => [p.debtId, p.amount]));
        const payDate = occurredOn || new Date().toISOString().slice(0, 10);
        const sourceWallet = walletId ?? prev.wallets[0]?.id;
        const newTxs: Transaction[] = [];

        const updatedDebts = prev.debts.map((d) => {
          const amt = payMap.get(d.id);
          if (!amt || amt <= 0) return d;
          const remaining = Math.max(0, Number((d.principal - d.paidAmount).toFixed(2)));
          const applied = Math.min(remaining, amt);
          if (applied <= 0) return d;

          const nextPaid = Math.min(d.principal, Number((d.paidAmount + applied).toFixed(2)));
          const cleared = nextPaid >= d.principal - 0.01;

          newTxs.push({
            id: makeId('tx'),
            cycleKey: prev.settings.activeCycle,
            kind: 'outflow',
            title: `Debt Payment — ${d.creditor}`,
            amount: applied,
            classification: 'debt_repayment',
            status: 'paid',
            occurredOn: payDate,
            occurredTime: getLocalTimeHHMM(),
            createdAt: new Date().toISOString(),
            walletId: sourceWallet,
            notes: cleared ? 'Batch wipeout — cleared in full.' : 'Batch debt payment.',
          });

          return {
            ...d,
            paidAmount: nextPaid,
            status: cleared ? ('cleared' as const) : ('active' as const),
          };
        });

        return {
          ...prev,
          debts: updatedDebts,
          transactions: [...newTxs, ...prev.transactions],
        };
      });
    },
    []
  );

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

  const updateVisionItem = useCallback(
    (itemId: string, patch: Partial<Omit<VisionItem, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        visionItems: prev.visionItems.map((item) =>
          item.id === itemId ? { ...item, ...patch } : item
        ),
      }));
    },
    []
  );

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

  const deleteDisciplinePact = useCallback((pactId: string) => {
    setState((prev) => ({
      ...prev,
      pacts: prev.pacts.filter((p) => p.id !== pactId),
    }));
  }, []);

  const addRecurringBill = useCallback((bill: Omit<RecurringBill, 'id'>) => {
    setState((prev) => ({
      ...prev,
      recurringBills: [...prev.recurringBills, { ...bill, id: makeId('bill') }],
    }));
  }, []);

  const markBillPaid = useCallback((billId: string, walletId?: string) => {
    setState((prev) => {
      const bill = prev.recurringBills.find((b) => b.id === billId);
      if (!bill) return prev;
      const cycle = prev.settings.activeCycle;
      const newTx: Transaction = {
        id: makeId('tx'),
        cycleKey: cycle,
        kind: 'outflow',
        title: bill.title,
        amount: bill.amount,
        classification: bill.classification,
        status: 'paid',
        occurredOn: new Date().toISOString().slice(0, 10),
        occurredTime: getLocalTimeHHMM(),
        createdAt: new Date().toISOString(),
        walletId: walletId ?? prev.wallets[0]?.id,
        notes: 'Logged from recurring commitment.',
      };
      return {
        ...prev,
        recurringBills: prev.recurringBills.map((b) =>
          b.id === billId ? { ...b, lastPaidCycle: cycle } : b
        ),
        transactions: [newTx, ...prev.transactions],
      };
    });
  }, []);

  const markBillsPaidBatch = useCallback((billIds: string[], walletId?: string) => {
    if (billIds.length === 0) return;
    setState((prev) => {
      const idSet = new Set(billIds);
      const cycle = prev.settings.activeCycle;
      const today = new Date().toISOString().slice(0, 10);
      const sourceWallet = walletId ?? prev.wallets[0]?.id;
      const newTxs: Transaction[] = [];

      const updatedBills = prev.recurringBills.map((b) => {
        if (!idSet.has(b.id) || b.lastPaidCycle === cycle) return b;
        newTxs.push({
          id: makeId('tx'),
          cycleKey: cycle,
          kind: 'outflow',
          title: b.title,
          amount: b.amount,
          classification: b.classification,
          status: 'paid',
          occurredOn: today,
          occurredTime: getLocalTimeHHMM(),
          createdAt: new Date().toISOString(),
          walletId: sourceWallet,
          notes: 'Batch settled from monthly bills.',
        });
        return { ...b, lastPaidCycle: cycle };
      });

      if (newTxs.length === 0) return prev;
      return {
        ...prev,
        recurringBills: updatedBills,
        transactions: [...newTxs, ...prev.transactions],
      };
    });
  }, []);

  const deleteRecurringBill = useCallback((billId: string) => {
    setState((prev) => ({
      ...prev,
      recurringBills: prev.recurringBills.filter((b) => b.id !== billId),
    }));
  }, []);

  const addCooldownItem = useCallback(
    (item: { title: string; amount: number; cooldownHours: 24 | 48 | 72; reason?: string }) => {
      const now = new Date();
      const unlocks = new Date(now.getTime() + item.cooldownHours * 3600 * 1000);
      const next: CooldownItem = {
        id: makeId('cool'),
        title: item.title.trim(),
        amount: item.amount,
        cooldownHours: item.cooldownHours,
        createdAt: now.toISOString(),
        unlocksAt: unlocks.toISOString(),
        status: 'cooling',
        reason: item.reason?.trim() || undefined,
      };
      setState((prev) => ({
        ...prev,
        cooldowns: [next, ...prev.cooldowns],
      }));
    },
    []
  );

  const resolveCooldownItem = useCallback((id: string, resolution: 'defended' | 'purchased') => {
    setState((prev) => {
      const target = prev.cooldowns.find((c) => c.id === id);
      if (!target) return prev;

      const updatedCooldowns = prev.cooldowns.map((c) =>
        c.id === id ? { ...c, status: resolution } : c
      );

      if (resolution === 'purchased') {
        const tx: Transaction = {
          id: makeId('tx'),
          cycleKey: prev.settings.activeCycle,
          kind: 'outflow',
          title: target.title,
          amount: target.amount,
          classification: 'flex',
          status: 'paid',
          occurredOn: new Date().toISOString().slice(0, 10),
        occurredTime: getLocalTimeHHMM(),
        createdAt: new Date().toISOString(),
          notes: `Released from ${target.cooldownHours}h impulse cooldown.`,
        };
        return {
          ...prev,
          cooldowns: updatedCooldowns,
          transactions: [tx, ...prev.transactions],
        };
      }

      return {
        ...prev,
        cooldowns: updatedCooldowns,
      };
    });
  }, []);

  const deleteCooldownItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      cooldowns: prev.cooldowns.filter((c) => c.id !== id),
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
        targetHorizon: String(new Date().getFullYear() + 1),
        status: item.is_purchased ? 'achieved' : 'funding',
        rationale: 'Imported via optional Synk account bridge.',
        moodTone: 'indigo',
        synkWishlistId: item.id,
      };
      return {
        ...prev,
        visionItems: [next, ...prev.visionItems],
      };
    });
  }, []);

  const clearLocalData = useCallback(() => {
    setState(createEmptyPactState());
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const deleteAccountData = useCallback(async () => {
    if (supabase && user) {
      const { error } = await supabase
        .from('pact_workspaces')
        .delete()
        .eq('user_id', user.id);
      if (error) return error.message;
      await supabase.auth.signOut();
      cloudLoadedRef.current = false;
      setUser(null);
      setCloudSyncStatus('local');
    }
    clearLocalData();
    return null;
  }, [user, clearLocalData]);

  const value = useMemo<PactContextValue>(
    () => ({
      state,
      hydrated,
      user,
      authLoading,
      supabaseReady: isSupabaseConfigured,
      cloudSyncStatus,
      synkItems,
      synkSyncStatus,
      signInWithPassword,
      signUpWithPassword,
      signOut,
      addWallet,
      updateWallet,
      deleteWallet,
      addTransaction,
      updateTransaction,
      importTransactions,
      deleteTransaction,
      shiftActiveCycle,
      updateResetIncome,
      addResetBucket,
      updateBucketBudget,
      addBucketLineItem,
      deleteBucketLineItem,
      deleteResetBucket,
      toggleResetLock,
      executeResetPlan,
      addDebt,
      logDebtPayment,
      logBatchDebtPayments,
      deleteDebt,
      addVisionItem,
      updateVisionItem,
      contributeVisionItem,
      updateVisionStatus,
      deleteVisionItem,
      addDisciplinePact,
      checkInPact,
      togglePactStatus,
      deleteDisciplinePact,
      addRecurringBill,
      markBillPaid,
      markBillsPaidBatch,
      deleteRecurringBill,
      addCooldownItem,
      resolveCooldownItem,
      deleteCooldownItem,
      updateSettings,
      loadSynkWishlistBridge,
      importSynkItemToVision,
      clearLocalData,
      deleteAccountData,
    }),
    [
      state,
      hydrated,
      user,
      authLoading,
      cloudSyncStatus,
      synkItems,
      synkSyncStatus,
      signInWithPassword,
      signUpWithPassword,
      signOut,
      addWallet,
      updateWallet,
      deleteWallet,
      addTransaction,
      updateTransaction,
      importTransactions,
      deleteTransaction,
      shiftActiveCycle,
      updateResetIncome,
      addResetBucket,
      updateBucketBudget,
      addBucketLineItem,
      deleteBucketLineItem,
      deleteResetBucket,
      toggleResetLock,
      executeResetPlan,
      addDebt,
      logDebtPayment,
      logBatchDebtPayments,
      deleteDebt,
      addVisionItem,
      updateVisionItem,
      contributeVisionItem,
      updateVisionStatus,
      deleteVisionItem,
      addDisciplinePact,
      checkInPact,
      togglePactStatus,
      deleteDisciplinePact,
      addRecurringBill,
      markBillPaid,
      markBillsPaidBatch,
      deleteRecurringBill,
      addCooldownItem,
      resolveCooldownItem,
      deleteCooldownItem,
      updateSettings,
      loadSynkWishlistBridge,
      importSynkItemToVision,
      clearLocalData,
      deleteAccountData,
    ]
  );

  return <PactContext.Provider value={value}>{children}</PactContext.Provider>;
}

export function usePact(): PactContextValue {
  const ctx = useContext(PactContext);
  if (!ctx) throw new Error('usePact must be used inside PactProvider');
  return ctx;
}
