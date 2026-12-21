import type { PactState, Wallet, WalletSubAccount } from './types';

export function createDefaultMpesaSubAccounts(): WalletSubAccount[] {
  return [
    { id: 'sub-mshwari', name: 'M-Shwari', kind: 'savings', balance: 0 },
    { id: 'sub-ziidi', name: 'Ziidi MMF', kind: 'savings', balance: 0 },
    { id: 'sub-kcb-mpesa', name: 'KCB M-Pesa', kind: 'savings', balance: 0 },
    { id: 'sub-fuliza', name: 'Fuliza', kind: 'loan', balance: 0 },
  ];
}

export function createDefaultBankSubAccounts(): WalletSubAccount[] {
  return [
    { id: 'sub-equity', name: 'Equity Bank', kind: 'savings', balance: 0 },
    { id: 'sub-kcb-bank', name: 'KCB Bank', kind: 'savings', balance: 0 },
  ];
}

export function createDefaultWallets(): Wallet[] {
  return [
    {
      id: 'w-mpesa',
      name: 'M-Pesa',
      type: 'mpesa',
      openingBalance: 0,
      subAccounts: createDefaultMpesaSubAccounts(),
    },
    { id: 'w-cash', name: 'Cash', type: 'cash', openingBalance: 0 },
    {
      id: 'w-bank',
      name: 'Bank',
      type: 'bank',
      openingBalance: 0,
      subAccounts: createDefaultBankSubAccounts(),
    },
    { id: 'w-mmf', name: 'MMF Vault', type: 'mmf', openingBalance: 0 },
  ];
}

export function getCurrentCycleKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getRemainingDaysInMonth(): number {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Math.max(1, lastDay - now.getDate() + 1);
}

export function shiftCycleKey(cycleKey: string, deltaMonths: number): string {
  const [y, m] = cycleKey.split('-').map(Number);
  if (!y || !m) return getCurrentCycleKey();
  const date = new Date(y, m - 1 + deltaMonths, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function formatCycleLabel(cycleKey: string): string {
  const [y, m] = cycleKey.split('-').map(Number);
  if (!y || !m) return cycleKey;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function createEmptyPactState(): PactState {
  const cycleKey = getCurrentCycleKey();
  return {
    settings: {
      currency: 'KES',
      netMonthlyIncome: 0,
      paydayDay: 28,
      survivalThreshold: 2500,
      activeCycle: cycleKey,
      daysLeftInCycle: getRemainingDaysInMonth(),
      synkBridgeEnabled: false,
      hideBalances: false,
    },
    wallets: createDefaultWallets(),
    transactions: [],
    resetPlan: {
      id: `reset-${cycleKey}`,
      cycleKey,
      title: 'Payday Reset Plan',
      netIncome: 0,
      isLocked: false,
      executedAt: null,
      buckets: [],
    },
    debts: [],
    visionItems: [],
    pacts: [],
    recurringBills: [],
    cooldowns: [],
  };
}
