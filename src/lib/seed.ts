import type { PactState } from './types';

function getCurrentCycleKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function getRemainingDaysInMonth(): number {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Math.max(1, lastDay - now.getDate() + 1);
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
  };
}
