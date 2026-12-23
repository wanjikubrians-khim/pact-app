import type {
  CooldownItem,
  DebtItem,
  DisciplinePact,
  PactSettings,
  ResetBucket,
  ResetPlan,
  Transaction,
  VisionItem,
  Wallet,
} from './types';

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
  growthOutflows: number;
  savingsOutflows: number;
  flexOutflows: number;
  totalFees: number;
  feeCount: number;
  deferredOutflows: number;
  isSurvivalMode: boolean;
  dailySafeSpend: number;
  burnRatio: number;
}

export function getLocalTimeHHMM(date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatTransactionTimestamp(
  tx: Pick<Transaction, 'occurredOn' | 'occurredTime'>
): string {
  if (!tx.occurredTime) return tx.occurredOn;
  const m = tx.occurredTime.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return tx.occurredOn;
  const h24 = Number(m[1]);
  const mins = m[2];
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${tx.occurredOn} · ${h12}:${mins} ${suffix}`;
}

export function sortTransactionsNewestFirst(txs: Transaction[]): Transaction[] {
  return [...txs].sort((a, b) => {
    const dateCmp = b.occurredOn.localeCompare(a.occurredOn);
    if (dateCmp !== 0) return dateCmp;
    const timeA = a.occurredTime ?? '';
    const timeB = b.occurredTime ?? '';
    if (timeA !== timeB) return timeB.localeCompare(timeA);
    const createdA = a.createdAt ?? '';
    const createdB = b.createdAt ?? '';
    if (createdA !== createdB) return createdB.localeCompare(createdA);
    return b.id.localeCompare(a.id);
  });
}

export function getTransactionFee(tx: Transaction): number {
  if (tx.classification === 'fees') return tx.amount;
  return Number(((tx.fee ?? 0) + (tx.transferFee ?? 0)).toFixed(2));
}

export interface DuplicateMatch {
  match: Transaction;
  reason: 'reference' | 'exact' | 'reconcile';
}

function daysApart(dateA: string, dateB: string): number {
  const a = Date.parse(dateA);
  const b = Date.parse(dateB);
  if (Number.isNaN(a) || Number.isNaN(b)) return 999;
  return Math.abs(Math.round((a - b) / (1000 * 60 * 60 * 24)));
}

function sharesKeyword(titleA: string, titleB: string): boolean {
  const stop = new Set(['from', 'paid', 'debt', 'payment', 'personal', 'loan', 'mpesa', 'cash', 'bank']);
  const tokensA = titleA
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stop.has(w));
  const lowerB = titleB.toLowerCase();
  return tokensA.some((tok) => lowerB.includes(tok));
}

function isReconcilableKind(existingKind: Transaction['kind'], candidateKind: Transaction['kind']): boolean {
  if (existingKind === candidateKind) return true;
  // Paying someone else's bank Paybill (e.g. Equity Bank) parses as a 'transfer'
  // out of M-Pesa, while the manual debt/bill entry is an 'outflow'.
  return (
    (existingKind === 'outflow' && candidateKind === 'transfer') ||
    (existingKind === 'transfer' && candidateKind === 'outflow')
  );
}

export function findDuplicateTransaction(
  existing: Transaction[],
  candidate: {
    kind: Transaction['kind'];
    title: string;
    amount: number;
    occurredOn: string;
    reference?: string;
  }
): DuplicateMatch | null {
  const ref = candidate.reference?.trim().toUpperCase();
  if (ref) {
    const byRef = existing.find(
      (t) =>
        t.reference?.toUpperCase() === ref ||
        (t.notes ?? '').toUpperCase().includes(ref)
    );
    if (byRef) return { match: byRef, reason: 'reference' };
  }

  const normTitle = candidate.title.trim().toLowerCase();
  const exact = existing.find(
    (t) =>
      t.kind === candidate.kind &&
      t.occurredOn === candidate.occurredOn &&
      Math.abs(t.amount - candidate.amount) < 0.01 &&
      t.title.trim().toLowerCase() === normTitle
  );
  if (exact) return { match: exact, reason: 'exact' };

  // Reconciliation match:
  // 1) Compatible kind + same principal amount + shared keyword (e.g. "Nick") within ±7 days
  // 2) Compatible kind + same principal amount within ±2 days
  const sameAmountKeyword = existing.find(
    (t) =>
      isReconcilableKind(t.kind, candidate.kind) &&
      Math.abs(t.amount - candidate.amount) < 0.01 &&
      daysApart(t.occurredOn, candidate.occurredOn) <= 7 &&
      sharesKeyword(t.title, candidate.title)
  );
  if (sameAmountKeyword) {
    return { match: sameAmountKeyword, reason: 'reconcile' };
  }

  const sameAmountNearby = existing.find(
    (t) =>
      isReconcilableKind(t.kind, candidate.kind) &&
      Math.abs(t.amount - candidate.amount) < 0.01 &&
      daysApart(t.occurredOn, candidate.occurredOn) <= 2
  );
  if (sameAmountNearby) {
    return { match: sameAmountNearby, reason: 'reconcile' };
  }

  return null;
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
  const standaloneFees = realizedOutflows
    .filter((t) => t.classification === 'fees')
    .reduce((sum, t) => sum + t.amount, 0);
  const embeddedOutflowFees = realizedOutflows
    .filter((t) => t.classification !== 'fees')
    .reduce((sum, t) => sum + (t.fee ?? 0), 0);
  const transferFees = cycleTx
    .filter((t) => t.kind === 'transfer' && t.status !== 'deferred')
    .reduce((sum, t) => sum + (t.transferFee ?? t.fee ?? 0), 0);

  const totalFees = Number((standaloneFees + embeddedOutflowFees + transferFees).toFixed(2));
  const feeCount = cycleTx.filter((t) => t.status !== 'deferred' && getTransactionFee(t) > 0).length;

  const principalOutflows = realizedOutflows.reduce((sum, t) => sum + t.amount, 0);
  const totalOutflows = Number((principalOutflows + embeddedOutflowFees + transferFees).toFixed(2));

  const byClass = (cls: Transaction['classification']) =>
    realizedOutflows.filter((t) => t.classification === cls).reduce((sum, t) => sum + t.amount, 0);

  const essentialOutflows = byClass('essential');
  const upgradeOutflows = byClass('upgrade');
  const shockOutflows = byClass('shock');
  const familyOutflows = byClass('family');
  const growthOutflows = byClass('growth');
  const savingsOutflows = byClass('savings');
  const flexOutflows = byClass('flex');

  const deferredOutflows = cycleTx
    .filter((t) => t.status === 'deferred')
    .reduce((sum, t) => sum + t.amount, 0);

  const cashInHand = Math.max(0, Number((totalInflows - totalOutflows).toFixed(2)));
  const hasDailyFeeDebt = debts.some(
    (d) => d.status === 'active' && d.hasDailyFee && d.principal - d.paidAmount > 0
  );
  const hasActivity = totalInflows > 0 || totalOutflows > 0 || debts.length > 0;
  const isSurvivalMode =
    hasActivity && (cashInHand <= settings.survivalThreshold || hasDailyFeeDebt);

  const days = Math.max(1, settings.daysLeftInCycle);
  const dailySafeSpend = Number((cashInHand / days).toFixed(2));
  const burnRatio =
    totalInflows > 0 ? Math.min(100, Number(((totalOutflows / totalInflows) * 100).toFixed(1))) : 0;

  return {
    totalInflows,
    totalOutflows,
    cashInHand,
    essentialOutflows,
    upgradeOutflows,
    shockOutflows,
    familyOutflows,
    growthOutflows,
    savingsOutflows,
    flexOutflows,
    totalFees,
    feeCount,
    deferredOutflows,
    isSurvivalMode,
    dailySafeSpend,
    burnRatio,
  };
}

export function makeSubEndpointId(walletId: string, subId: string): string {
  return `sub:${walletId}:${subId}`;
}

export function parseSubEndpointId(
  endpointId?: string
): { walletId: string; subId: string } | null {
  if (!endpointId || !endpointId.startsWith('sub:')) return null;
  const parts = endpointId.split(':');
  if (parts.length < 3) return null;
  return { walletId: parts[1], subId: parts.slice(2).join(':') };
}

export function resolveEndpointName(wallets: Wallet[], endpointId?: string): string {
  if (!endpointId) return wallets[0]?.name ?? 'Wallet';
  const subRef = parseSubEndpointId(endpointId);
  if (subRef) {
    const parent = wallets.find((w) => w.id === subRef.walletId);
    const sub = parent?.subAccounts?.find((s) => s.id === subRef.subId);
    if (sub) return sub.name;
  }
  return wallets.find((w) => w.id === endpointId)?.name ?? 'Wallet';
}

export interface WalletBalance {
  wallet: Wallet;
  liquidBalance: number;
  subSavingsTotal: number;
  subBalances: Record<string, number>;
  balance: number; // total = liquidBalance + subSavingsTotal (loans excluded from assets)
}

export function computeWalletBalances(
  wallets: Wallet[],
  transactions: Transaction[]
): { items: WalletBalance[]; endpointBalances: Record<string, number>; totalBalance: number } {
  const endpointBalances: Record<string, number> = {};

  for (const w of wallets) {
    endpointBalances[w.id] = w.openingBalance;
    for (const s of w.subAccounts ?? []) {
      endpointBalances[makeSubEndpointId(w.id, s.id)] = s.balance;
    }
  }

  const defaultWalletId = wallets[0]?.id;

  // Smart resolver: if a sub-account was deleted (e.g. duplicate "Ziidi mmf" removed),
  // match by sub-account name in the transaction title so funds are never lost,
  // or fall back to the parent wallet.
  const resolveValidEndpoint = (rawId: string | undefined, txTitle: string): string | undefined => {
    if (!rawId) return undefined;
    if (rawId in endpointBalances) return rawId;
    const subRef = parseSubEndpointId(rawId);
    if (!subRef) return undefined;
    const parent = wallets.find((w) => w.id === subRef.walletId);
    if (!parent) return undefined;
    const lowerTitle = txTitle.toLowerCase();
    const matchedSub = (parent.subAccounts ?? []).find((s) => {
      const sName = s.name.toLowerCase();
      const firstWord = sName.split(/\s+/)[0];
      return lowerTitle.includes(sName) || (firstWord.length >= 4 && lowerTitle.includes(firstWord));
    });
    if (matchedSub) {
      return makeSubEndpointId(parent.id, matchedSub.id);
    }
    return parent.id;
  };

  for (const tx of transactions) {
    if (tx.status === 'deferred') continue;
    const sourceId = resolveValidEndpoint(tx.walletId, tx.title) ?? defaultWalletId;
    if (!sourceId) continue;

    if (tx.kind === 'inflow') {
      endpointBalances[sourceId] = (endpointBalances[sourceId] ?? 0) + tx.amount;
    } else if (tx.kind === 'outflow') {
      const fee = tx.classification === 'fees' ? 0 : (tx.fee ?? 0);
      endpointBalances[sourceId] = (endpointBalances[sourceId] ?? 0) - (tx.amount + fee);
    } else if (tx.kind === 'transfer') {
      const fee = tx.transferFee ?? tx.fee ?? 0;
      endpointBalances[sourceId] = (endpointBalances[sourceId] ?? 0) - (tx.amount + fee);
      const destId = resolveValidEndpoint(tx.toWalletId, tx.title);
      if (destId && destId in endpointBalances) {
        endpointBalances[destId] = (endpointBalances[destId] ?? 0) + tx.amount;
      }
    }
  }

  const items = wallets.map((wallet) => {
    const liquidBalance = Number((endpointBalances[wallet.id] ?? 0).toFixed(2));
    const subBalances: Record<string, number> = {};
    let subSavingsTotal = 0;

    for (const s of wallet.subAccounts ?? []) {
      const ep = makeSubEndpointId(wallet.id, s.id);
      const val = Number((endpointBalances[ep] ?? 0).toFixed(2));
      subBalances[s.id] = val;
      if (s.kind !== 'loan') {
        subSavingsTotal += val;
      }
    }

    subSavingsTotal = Number(subSavingsTotal.toFixed(2));
    const balance = Number((liquidBalance + subSavingsTotal).toFixed(2));
    return {
      wallet,
      liquidBalance,
      subSavingsTotal,
      subBalances,
      balance,
    };
  });
  const totalBalance = Number(items.reduce((sum, i) => sum + i.balance, 0).toFixed(2));
  return { items, endpointBalances, totalBalance };
}

export interface DailySpendPoint {
  date: string;
  label: string;
  outflow: number;
  cumulative: number;
}

export function computeDailySpendSeries(
  transactions: Transaction[],
  activeCycle: string
): DailySpendPoint[] {
  const outflows = transactions
    .filter((t) => t.cycleKey === activeCycle && t.kind === 'outflow' && t.status !== 'deferred')
    .sort((a, b) => a.occurredOn.localeCompare(b.occurredOn));

  const grouped = new Map<string, number>();
  for (const tx of outflows) {
    grouped.set(tx.occurredOn, (grouped.get(tx.occurredOn) ?? 0) + tx.amount);
  }

  let running = 0;
  return Array.from(grouped.entries()).map(([date, outflow]) => {
    running += outflow;
    return {
      date,
      label: date.slice(5),
      outflow,
      cumulative: Number(running.toFixed(2)),
    };
  });
}

export interface BucketVariance {
  bucketId: string;
  lineItemSum: number;
  budgetAmount: number;
  variance: number;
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
    (sum, i) =>
      sum + (i.status === 'achieved' ? i.targetAmount : Math.min(i.savedAmount, i.targetAmount)),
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

export interface DisciplineScore {
  score: number; // 0 - 100
  grade: 'Unscored' | 'Building' | 'Steady' | 'Disciplined' | 'Elite';
  moneyDefended: number;
  honoredStreaks: number;
}

export function computeDisciplineScore(
  cash: CashSummary,
  reset: ResetSummary,
  debt: DebtSummary,
  pacts: DisciplinePact[],
  cooldowns: CooldownItem[]
): DisciplineScore {
  const moneyDefended = cooldowns
    .filter((c) => c.status === 'defended')
    .reduce((sum, c) => sum + c.amount, 0);
  const honoredStreaks = pacts.reduce((sum, p) => sum + p.streakDays, 0);

  const hasData =
    cash.totalInflows > 0 ||
    cash.totalOutflows > 0 ||
    pacts.length > 0 ||
    cooldowns.length > 0 ||
    reset.totalAllocated > 0;

  if (!hasData) {
    return { score: 0, grade: 'Unscored', moneyDefended: 0, honoredStreaks: 0 };
  }

  let score = 50;
  // Positive cashflow cushion
  if (cash.totalInflows > 0 && cash.burnRatio <= 85) score += 15;
  else if (cash.totalInflows > 0 && cash.burnRatio <= 95) score += 8;
  // Zero-based reset balanced
  if (reset.isZeroBasedBalanced) score += 15;
  // Debt discipline (no daily-fee bleed)
  if (debt.dailyFeeCount === 0) score += 10;
  else score -= 10;
  // Active pact streaks
  score += Math.min(10, Math.floor(honoredStreaks / 3));
  // Defended impulse buys
  if (moneyDefended > 0) score += 5;

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const grade: DisciplineScore['grade'] =
    clamped >= 88 ? 'Elite' : clamped >= 72 ? 'Disciplined' : clamped >= 55 ? 'Steady' : 'Building';

  return { score: clamped, grade, moneyDefended, honoredStreaks };
}

export function exportTransactionsToCsv(transactions: Transaction[]): string {
  const header = ['Date', 'Cycle', 'Kind', 'Title', 'Amount', 'Classification', 'Status', 'Notes'];
  const escapeCell = (val: string | number | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const rows = transactions.map((t) =>
    [t.occurredOn, t.cycleKey, t.kind, t.title, t.amount.toFixed(2), t.classification, t.status, t.notes]
      .map(escapeCell)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

export function parseCsvToTransactions(
  csvText: string,
  defaultCycleKey: string
): Omit<Transaction, 'id'>[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const results: Omit<Transaction, 'id'>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 4) continue;

    // Support both Pact export format (Date,Cycle,Kind,Title,Amount,Class,Status,Notes)
    // and simple 4-column CSV (Date,Title,Amount,Kind)
    const isPactFormat = cols[2] === 'inflow' || cols[2] === 'outflow';
    if (isPactFormat) {
      const amount = Number(cols[4]?.replace(/[^0-9.-]/g, ''));
      if (!Number.isFinite(amount) || amount <= 0) continue;
      results.push({
        occurredOn: /^\d{4}-\d{2}-\d{2}$/.test(cols[0])
          ? cols[0]
          : new Date().toISOString().slice(0, 10),
        cycleKey: /^\d{4}-\d{2}$/.test(cols[1]) ? cols[1] : defaultCycleKey,
        kind: cols[2] as 'inflow' | 'outflow',
        title: cols[3] || 'Imported Entry',
        amount,
        classification: (cols[5] as Transaction['classification']) || 'essential',
        status: (cols[6] as Transaction['status']) || 'paid',
        notes: cols[7] || undefined,
      });
    } else {
      const amount = Number(cols[2]?.replace(/[^0-9.-]/g, ''));
      if (!Number.isFinite(amount) || amount === 0) continue;
      const kind = cols[3]?.toLowerCase().includes('in') || amount < 0 ? 'inflow' : 'outflow';
      results.push({
        occurredOn: /^\d{4}-\d{2}-\d{2}$/.test(cols[0])
          ? cols[0]
          : new Date().toISOString().slice(0, 10),
        cycleKey: defaultCycleKey,
        kind,
        title: cols[1] || 'Imported Entry',
        amount: Math.abs(amount),
        classification: kind === 'inflow' ? 'income' : 'essential',
        status: kind === 'inflow' ? 'confirmed' : 'paid',
      });
    }
  }
  return results;
}
