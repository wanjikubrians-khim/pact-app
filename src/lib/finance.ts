import type { DebtItem, PactSettings, ResetBucket, ResetPlan, Transaction, VisionItem } from './types';

export function formatCurrency(amount: number, currency = 'KES', compact = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (compact && Math.abs(safe) >= 1000) {
    const thousands = safe / 1000;
    const formatted = Number.isInteger(thousands) ? thousands.toFixed(0) : thousands.toFixed(1);
    return `${currency} ${formatted}k`;
  }

  return `${currency} ${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface CashSummary {
  totalInflows: number;
  totalOutflows: number;
  cashInHand: number;
  essentialOutflows: number;
  upgradeOutflows: number;
  shockOutflows: number;
  familyOutflows: number;
  deferredOutflows: number;
  isSurvivalMode: boolean;
  dailySafeSpend: number;
  burnRatio: number;
}

export function computeCashSummary(
  transactions: Transaction[],
  debts: DebtItem[],
  settings: PactSettings
): CashSummary {
  const cycleTx = transactions.filter((t) => t.cycleKey === settings.activeCycle);

  const totalInflows = cycleTx
    .filter((t) => t.kind === 'inflow' && t.status !== 'deferred')
    .reduce((sum, t) => sum + t.amount, 0);

  const realizedOutflows = cycleTx.filter((t) => t.kind === 'outflow' && t.status !== 'deferred');
  const totalOutflows = realizedOutflows.reduce((sum, t) => sum + t.amount, 0);

  const essentialOutflows = realizedOutflows
    .filter((t) => t.classification === 'essential')
    .reduce((sum, t) => sum + t.amount, 0);

  const upgradeOutflows = realizedOutflows
    .filter((t) => t.classification === 'upgrade')
    .reduce((sum, t) => sum + t.amount, 0);

  const shockOutflows = realizedOutflows
    .filter((t) => t.classification === 'shock')
    .reduce((sum, t) => sum + t.amount, 0);

  const familyOutflows = realizedOutflows
    .filter((t) => t.classification === 'family')
    .reduce((sum, t) => sum + t.amount, 0);

  const deferredOutflows = cycleTx
    .filter((t) => t.status === 'deferred')
    .reduce((sum, t) => sum + t.amount, 0);

  const cashInHand = Math.max(0, Number((totalInflows - totalOutflows).toFixed(2)));
  const hasDailyFeeDebt = debts.some((d) => d.status === 'active' && d.hasDailyFee && d.principal - d.paidAmount > 0);
  const hasActivity = totalInflows > 0 || totalOutflows > 0 || debts.length > 0;
  const isSurvivalMode = hasActivity && (cashInHand <= settings.survivalThreshold || hasDailyFeeDebt);

  const days = Math.max(1, settings.daysLeftInCycle);
  const dailySafeSpend = Number((cashInHand / days).toFixed(2));
  const burnRatio = totalInflows > 0 ? Math.min(100, Number(((totalOutflows / totalInflows) * 100).toFixed(1))) : 0;

  return {
    totalInflows,
    totalOutflows,
    cashInHand,
    essentialOutflows,
    upgradeOutflows,
    shockOutflows,
    familyOutflows,
    deferredOutflows,
    isSurvivalMode,
    dailySafeSpend,
    burnRatio,
  };
}

export interface BucketVariance {
  bucketId: string;
  lineItemSum: number;
  budgetAmount: number;
  variance: number; // positive means line items exceed locked bucket target
}

export interface ResetSummary {
  totalAllocated: number;
  unallocated: number;
  percentAllocated: number;
  isZeroBasedBalanced: boolean;
  isOverAllocated: boolean;
  bucketVariances: Record<string, BucketVariance>;
}

export function computeBucketLineSum(bucket: ResetBucket): number {
  return bucket.lineItems.reduce((sum, item) => sum + item.amount, 0);
}

export function computeResetSummary(plan: ResetPlan): ResetSummary {
  const totalAllocated = plan.buckets.reduce((sum, b) => sum + b.budgetAmount, 0);
  const unallocated = Number((plan.netIncome - totalAllocated).toFixed(2));
  const percentAllocated =
    plan.netIncome > 0 ? Number(((totalAllocated / plan.netIncome) * 100).toFixed(1)) : 0;

  const bucketVariances: Record<string, BucketVariance> = {};
  for (const bucket of plan.buckets) {
    const lineItemSum = computeBucketLineSum(bucket);
    const variance =
      bucket.lineItems.length > 0 ? Number((lineItemSum - bucket.budgetAmount).toFixed(2)) : 0;
    bucketVariances[bucket.id] = {
      bucketId: bucket.id,
      lineItemSum,
      budgetAmount: bucket.budgetAmount,
      variance,
    };
  }

  return {
    totalAllocated,
    unallocated,
    percentAllocated,
    isZeroBasedBalanced: Math.abs(unallocated) < 0.01 && plan.netIncome > 0,
    isOverAllocated: unallocated < -0.01,
    bucketVariances,
  };
}

export interface DebtSummary {
  totalPrincipal: number;
  totalPaid: number;
  totalRemaining: number;
  activeCount: number;
  dailyFeeCount: number;
  progressPercent: number;
  prioritizedDebts: DebtItem[];
}

export function computeDebtSummary(debts: DebtItem[]): DebtSummary {
  const totalPrincipal = debts.reduce((sum, d) => sum + d.principal, 0);
  const totalPaid = debts.reduce((sum, d) => sum + Math.min(d.paidAmount, d.principal), 0);
  const totalRemaining = Number(Math.max(0, totalPrincipal - totalPaid).toFixed(2));

  const activeDebts = debts.filter((d) => d.status === 'active' && d.principal - d.paidAmount > 0);
  const dailyFeeCount = activeDebts.filter((d) => d.hasDailyFee).length;
  const progressPercent =
    totalPrincipal > 0 ? Number(((totalPaid / totalPrincipal) * 100).toFixed(1)) : 100;

  // Sort active debts with daily maintenance fees first, then highest remaining balance
  const prioritizedDebts = [...debts].sort((a, b) => {
    const aActive = a.status === 'active' ? 1 : 0;
    const bActive = b.status === 'active' ? 1 : 0;
    if (aActive !== bActive) return bActive - aActive;
    if (a.hasDailyFee !== b.hasDailyFee) return a.hasDailyFee ? -1 : 1;
    const aRem = Math.max(0, a.principal - a.paidAmount);
    const bRem = Math.max(0, b.principal - b.paidAmount);
    return bRem - aRem;
  });

  return {
    totalPrincipal,
    totalPaid,
    totalRemaining,
    activeCount: activeDebts.length,
    dailyFeeCount,
    progressPercent,
    prioritizedDebts,
  };
}

export interface VisionSummary {
  totalTarget: number;
  totalSaved: number;
  achievedCount: number;
  activeCount: number;
  deferredCount: number;
  completionPercent: number;
}

export function computeVisionSummary(items: VisionItem[]): VisionSummary {
  const totalTarget = items.reduce((sum, i) => sum + i.targetAmount, 0);
  const totalSaved = items.reduce(
    (sum, i) => sum + (i.status === 'achieved' ? i.targetAmount : Math.min(i.savedAmount, i.targetAmount)),
    0
  );
  const achievedCount = items.filter((i) => i.status === 'achieved').length;
  const deferredCount = items.filter((i) => i.status === 'deferred').length;
  const activeCount = items.filter(
    (i) => i.status === 'funding' || i.status === 'locked' || i.status === 'dreaming'
  ).length;
  const completionPercent =
    totalTarget > 0 ? Number(((totalSaved / totalTarget) * 100).toFixed(1)) : 0;

  return {
    totalTarget,
    totalSaved,
    achievedCount,
    activeCount,
    deferredCount,
    completionPercent,
  };
}
