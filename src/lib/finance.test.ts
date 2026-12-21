import { describe, expect, it } from 'vitest';
import {
  computeCashSummary,
  computeDebtSummary,
  computeResetSummary,
  computeVisionSummary,
  formatCurrency,
} from './finance';
import { INITIAL_PACT_STATE } from './seed';

describe('Pact financial engine', () => {
  it('computes December 2026 cash-in-hand and survival mode accurately', () => {
    const summary = computeCashSummary(
      INITIAL_PACT_STATE.transactions,
      INITIAL_PACT_STATE.debts,
      INITIAL_PACT_STATE.settings
    );

    expect(summary.totalInflows).toBe(63600);
    expect(summary.totalOutflows).toBe(63250);
    expect(summary.cashInHand).toBe(350);
    expect(summary.shockOutflows).toBe(6000);
    expect(summary.upgradeOutflows).toBe(33850);
    expect(summary.isSurvivalMode).toBe(true);
    expect(summary.dailySafeSpend).toBeCloseTo(29.17, 2);
  });

  it('verifies January 2027 zero-based reset balance and detects P2 line-item variance', () => {
    const summary = computeResetSummary(INITIAL_PACT_STATE.resetPlan);

    expect(summary.totalAllocated).toBe(50000);
    expect(summary.unallocated).toBe(0);
    expect(summary.isZeroBasedBalanced).toBe(true);
    expect(summary.isOverAllocated).toBe(false);

    // P2 Essentials line items sum to 26,710 against a locked ceiling of 25,210 (+1,500 variance)
    const p2Variance = summary.bucketVariances['b-p2'];
    expect(p2Variance.lineItemSum).toBe(26710);
    expect(p2Variance.budgetAmount).toBe(25210);
    expect(p2Variance.variance).toBe(1500);
  });

  it('prioritizes daily-fee-bleeding debt ahead of zero-interest debt', () => {
    const summary = computeDebtSummary(INITIAL_PACT_STATE.debts);

    expect(summary.totalPrincipal).toBe(10600);
    expect(summary.totalRemaining).toBe(10600);
    expect(summary.dailyFeeCount).toBe(1);
    expect(summary.prioritizedDebts[0].id).toBe('debt-fuliza');
    expect(summary.prioritizedDebts[1].id).toBe('debt-nick');
  });

  it('computes vision board totals and formatting', () => {
    const summary = computeVisionSummary(INITIAL_PACT_STATE.visionItems);
    expect(summary.achievedCount).toBe(1);
    expect(summary.deferredCount).toBe(1);
    expect(formatCurrency(50000, 'KES')).toBe('KES 50,000.00');
    expect(formatCurrency(50000, 'KES', true)).toBe('KES 50k');
  });
});
