import { describe, expect, it } from 'vitest';
import {
  computeCashSummary,
  computeDebtSummary,
  computeResetSummary,
  computeVisionSummary,
  formatCurrency,
} from './finance';
import { createEmptyPactState } from './seed';
import type { DebtItem, PactSettings, ResetPlan, Transaction, VisionItem } from './types';

describe('Pact financial engine', () => {
  it('keeps fresh empty workspace out of survival mode', () => {
    const empty = createEmptyPactState();
    const summary = computeCashSummary(empty.transactions, empty.debts, empty.settings);

    expect(summary.totalInflows).toBe(0);
    expect(summary.totalOutflows).toBe(0);
    expect(summary.cashInHand).toBe(0);
    expect(summary.isSurvivalMode).toBe(false);
  });

  it('computes cash-in-hand, shock isolation, and survival mode accurately', () => {
    const settings: PactSettings = {
      currency: 'KES',
      netMonthlyIncome: 50000,
      paydayDay: 28,
      survivalThreshold: 2500,
      activeCycle: '2026-12',
      daysLeftInCycle: 12,
      synkBridgeEnabled: false,
    };

    const transactions: Transaction[] = [
      {
        id: '1',
        cycleKey: '2026-12',
        kind: 'inflow',
        title: 'Salary',
        amount: 63600,
        classification: 'income',
        status: 'confirmed',
        occurredOn: '2026-12-01',
      },
      {
        id: '2',
        cycleKey: '2026-12',
        kind: 'outflow',
        title: 'Essentials',
        amount: 57250,
        classification: 'essential',
        status: 'paid',
        occurredOn: '2026-12-02',
      },
      {
        id: '3',
        cycleKey: '2026-12',
        kind: 'outflow',
        title: 'Medical Shock',
        amount: 6000,
        classification: 'shock',
        status: 'paid',
        occurredOn: '2026-12-04',
      },
    ];

    const summary = computeCashSummary(transactions, [], settings);
    expect(summary.totalInflows).toBe(63600);
    expect(summary.totalOutflows).toBe(63250);
    expect(summary.cashInHand).toBe(350);
    expect(summary.shockOutflows).toBe(6000);
    expect(summary.isSurvivalMode).toBe(true);
    expect(summary.dailySafeSpend).toBeCloseTo(29.17, 2);
  });

  it('verifies zero-based reset balance and detects line-item variance', () => {
    const plan: ResetPlan = {
      id: 'plan-1',
      cycleKey: '2027-01',
      title: 'Reset',
      netIncome: 50000,
      isLocked: true,
      buckets: [
        {
          id: 'b1',
          priorityRank: 1,
          priorityLabel: 'P1 — Immediate',
          name: 'Debt Wipeout',
          budgetAmount: 10600,
          details: '',
          lineItems: [],
        },
        {
          id: 'b2',
          priorityRank: 2,
          priorityLabel: 'P2 — Essentials',
          name: 'Essentials',
          budgetAmount: 39400,
          details: '',
          lineItems: [
            { id: 'l1', label: 'Rent', amount: 25000 },
            { id: 'l2', label: 'Other', amount: 15900 },
          ],
        },
      ],
    };

    const summary = computeResetSummary(plan);
    expect(summary.totalAllocated).toBe(50000);
    expect(summary.unallocated).toBe(0);
    expect(summary.isZeroBasedBalanced).toBe(true);
    expect(summary.bucketVariances['b2'].variance).toBe(1500);
  });

  it('prioritizes daily-fee debt ahead of zero-interest debt', () => {
    const debts: DebtItem[] = [
      {
        id: 'd-zero',
        creditor: 'Personal Loan',
        principal: 10000,
        paidAmount: 0,
        interestTerms: '0%',
        hasDailyFee: false,
        dueLabel: 'Payday',
        status: 'active',
      },
      {
        id: 'd-fee',
        creditor: 'Overdraft',
        principal: 600,
        paidAmount: 0,
        interestTerms: 'Daily fee',
        hasDailyFee: true,
        dueLabel: 'Immediate',
        status: 'active',
      },
    ];

    const summary = computeDebtSummary(debts);
    expect(summary.totalRemaining).toBe(10600);
    expect(summary.dailyFeeCount).toBe(1);
    expect(summary.prioritizedDebts[0].id).toBe('d-fee');
  });

  it('computes vision board totals and formatting', () => {
    const items: VisionItem[] = [
      {
        id: 'v1',
        title: 'Emergency Vault',
        tier: 1,
        category: 'Safety',
        targetAmount: 50000,
        savedAmount: 50000,
        targetHorizon: '2027',
        status: 'achieved',
        rationale: '',
        moodTone: 'pine',
      },
    ];

    const summary = computeVisionSummary(items);
    expect(summary.achievedCount).toBe(1);
    expect(formatCurrency(50000, 'KES')).toBe('KES 50,000.00');
    expect(formatCurrency(50000, 'KES', true)).toBe('KES 50k');
  });
});
