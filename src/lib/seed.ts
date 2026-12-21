import type { PactState } from './types';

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
