import { describe, expect, it } from 'vitest';
import {
  computeCashSummary,
  computeDailySpendSeries,
  computeDebtSummary,
  computeDisciplineScore,
  computeResetSummary,
  computeVisionSummary,
  computeWalletBalances,
  exportTransactionsToCsv,
  findDuplicateTransaction,
  formatCurrency,
  formatTransactionTimestamp,
  makeSubEndpointId,
  parseCsvToTransactions,
  sortTransactionsNewestFirst,
} from './finance';
import { createEmptyPactState, shiftCycleKey } from './seed';
import { parseMpesaSms } from './mpesa';
import type {
  CooldownItem,
  DebtItem,
  DisciplinePact,
  PactSettings,
  ResetPlan,
  Transaction,
  VisionItem,
} from './types';

describe('Pact financial engine', () => {
  it('keeps fresh empty workspace out of survival mode and unscored', () => {
    const empty = createEmptyPactState();
    const cash = computeCashSummary(empty.transactions, empty.debts, empty.settings);
    const reset = computeResetSummary(empty.resetPlan);
    const debt = computeDebtSummary(empty.debts);
    const score = computeDisciplineScore(cash, reset, debt, empty.pacts, empty.cooldowns);

    expect(cash.cashInHand).toBe(0);
    expect(cash.isSurvivalMode).toBe(false);
    expect(score.score).toBe(0);
    expect(score.grade).toBe('Unscored');
  });

  it('computes cash-in-hand, shock isolation, spend curve, and survival mode accurately', () => {
    const settings: PactSettings = {
      currency: 'KES',
      netMonthlyIncome: 50000,
      paydayDay: 28,
      survivalThreshold: 2500,
      activeCycle: '2026-12',
      daysLeftInCycle: 12,
      synkBridgeEnabled: false,
      hideBalances: false,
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

    const series = computeDailySpendSeries(transactions, '2026-12');
    expect(series).toHaveLength(2);
    expect(series[1].cumulative).toBe(63250);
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

  it('prioritizes daily-fee debt and calculates discipline score with defended cooldowns', () => {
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

    const debtSummary = computeDebtSummary(debts);
    expect(debtSummary.totalRemaining).toBe(10600);
    expect(debtSummary.prioritizedDebts[0].id).toBe('d-fee');

    const pacts: DisciplinePact[] = [
      {
        id: 'p1',
        title: 'Zero Overdraft',
        description: '',
        cadence: 'monthly',
        streakDays: 15,
        status: 'active',
      },
    ];
    const cooldowns: CooldownItem[] = [
      {
        id: 'c1',
        title: 'Headphones',
        amount: 4500,
        cooldownHours: 48,
        createdAt: '2026-12-10T00:00:00Z',
        unlocksAt: '2026-12-12T00:00:00Z',
        status: 'defended',
      },
    ];

    const empty = createEmptyPactState();
    const cash = computeCashSummary([], [], empty.settings);
    const reset = computeResetSummary(empty.resetPlan);
    const score = computeDisciplineScore(cash, reset, computeDebtSummary([]), pacts, cooldowns);

    expect(score.moneyDefended).toBe(4500);
    expect(score.score).toBeGreaterThanOrEqual(70);
  });

  it('round-trips CSV export and import and shifts cycles cleanly', () => {
    const txs: Transaction[] = [
      {
        id: 't1',
        cycleKey: '2026-12',
        kind: 'outflow',
        title: 'Groceries',
        amount: 2450,
        classification: 'essential',
        status: 'paid',
        occurredOn: '2026-12-14',
        notes: 'Weekly market',
      },
    ];

    const csv = exportTransactionsToCsv(txs);
    const parsed = parseCsvToTransactions(csv, '2026-12');
    expect(parsed).toHaveLength(1);
    expect(parsed[0].title).toBe('Groceries');
    expect(parsed[0].amount).toBe(2450);

    expect(shiftCycleKey('2026-12', 1)).toBe('2027-01');
    expect(shiftCycleKey('2027-01', -1)).toBe('2026-12');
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
        moodTone: 'emerald',
      },
    ];

    const summary = computeVisionSummary(items);
    expect(summary.achievedCount).toBe(1);
    expect(formatCurrency(50000, 'KES')).toBe('KES 50,000.00');
    expect(formatCurrency(50000, 'KES', true)).toBe('KES 50k');
  });

  it('tracks per-wallet balances and keeps internal transfers out of spending totals', () => {
    const empty = createEmptyPactState();
    const txs: Transaction[] = [
      {
        id: 'w1',
        cycleKey: empty.settings.activeCycle,
        kind: 'inflow',
        title: 'Salary',
        amount: 50000,
        classification: 'income',
        status: 'confirmed',
        occurredOn: '2026-12-01',
        walletId: 'w-bank',
      },
      {
        id: 'w2',
        cycleKey: empty.settings.activeCycle,
        kind: 'transfer',
        title: 'Bank to M-Pesa',
        amount: 10000,
        classification: 'savings',
        status: 'confirmed',
        occurredOn: '2026-12-02',
        walletId: 'w-bank',
        toWalletId: 'w-mpesa',
        transferFee: 33,
      },
      {
        id: 'w3',
        cycleKey: empty.settings.activeCycle,
        kind: 'outflow',
        title: 'Groceries',
        amount: 2000,
        classification: 'essential',
        status: 'paid',
        occurredOn: '2026-12-03',
        walletId: 'w-mpesa',
      },
    ];

    const wallets = computeWalletBalances(empty.wallets, txs);
    const bank = wallets.items.find((i) => i.wallet.id === 'w-bank');
    const mpesa = wallets.items.find((i) => i.wallet.id === 'w-mpesa');

    expect(bank?.balance).toBe(39967);
    expect(mpesa?.balance).toBe(8000);
    expect(wallets.totalBalance).toBe(47967);

    // Transfer principal (10,000) is NOT counted as spending — only groceries (2,000) + fee (33)
    const cash = computeCashSummary(txs, [], empty.settings);
    expect(cash.totalInflows).toBe(50000);
    expect(cash.totalOutflows).toBe(2033);
  });

  it('parses real Safaricom M-Pesa SMS including Ziidi in-app transfers and Naivas payments', () => {
    const ziidiIn = parseMpesaSms(
      'ULM246ZPTN Confirmed.You have received Ksh1,000.00 from ZIIDI on 22/12/26 5:10 PM. New M-PESA balance is Ksh3,300.37.'
    );
    expect(ziidiIn?.kind).toBe('transfer');
    expect(ziidiIn?.walletId).toBe('sub:w-mpesa:sub-ziidi');
    expect(ziidiIn?.toWalletId).toBe('w-mpesa');
    expect(ziidiIn?.amount).toBe(1000);
    expect(ziidiIn?.occurredOn).toBe('2026-12-22');

    const naivas = parseMpesaSms(
      'ULM246ZLY0 Confirmed. Ksh2,222.00 paid to Naivas Rongai. on 22/12/26 at 5:17 PM.New M-PESA balance is Ksh1,078.37. Transaction cost, Ksh0.00.'
    );
    expect(naivas?.kind).toBe('outflow');
    expect(naivas?.title).toBe('Naivas Rongai');
    expect(naivas?.amount).toBe(2222);
    expect(naivas?.walletId).toBe('w-mpesa');

    const ziidiOut = parseMpesaSms(
      'ULM246ZOQU Confirmed. Ksh222.20 sent to ZIIDI on 22/12/26 at 5:17 PM New M-PESA balance is Ksh856.17. Transaction cost, Ksh0.00.'
    );
    expect(ziidiOut?.kind).toBe('transfer');
    expect(ziidiOut?.walletId).toBe('w-mpesa');
    expect(ziidiOut?.toWalletId).toBe('sub:w-mpesa:sub-ziidi');
    expect(ziidiOut?.amount).toBe(222.2);

    const received = parseMpesaSms(
      'SL93M4XYZZ Confirmed. You have received Ksh10,000.00 from NICK OCHIENG on 21/12/26 at 5:02 PM. New M-PESA balance is Ksh13,467.00.'
    );
    expect(received?.kind).toBe('inflow');
    expect(received?.amount).toBe(10000);
    expect(received?.title).toBe('From NICK OCHIENG');
  });

  it('rolls M-Shwari and Ziidi savings into M-Pesa total while excluding Fuliza loan from assets', () => {
    const empty = createEmptyPactState();
    const wallets = empty.wallets.map((w) =>
      w.id === 'w-mpesa'
        ? {
            ...w,
            openingBalance: 10000,
            subAccounts: [
              { id: 's1', name: 'M-Shwari', kind: 'savings' as const, balance: 30000 },
              { id: 's2', name: 'Ziidi MMF', kind: 'savings' as const, balance: 40000 },
              { id: 's3', name: 'Fuliza', kind: 'loan' as const, balance: 600 },
            ],
          }
        : w
    );

    const summary = computeWalletBalances(wallets, []);
    const mpesa = summary.items.find((i) => i.wallet.id === 'w-mpesa');
    expect(mpesa?.liquidBalance).toBe(10000);
    expect(mpesa?.subSavingsTotal).toBe(70000);
    expect(mpesa?.balance).toBe(80000);
    expect(summary.totalBalance).toBe(80000);
  });

  it('moves money internally from M-Pesa Main to Ziidi MMF without changing total M-Pesa balance', () => {
    const empty = createEmptyPactState();
    const wallets = empty.wallets.map((w) =>
      w.id === 'w-mpesa' ? { ...w, openingBalance: 10000 } : w
    );
    const ziidiEndpoint = makeSubEndpointId('w-mpesa', 'sub-ziidi');
    const txs: Transaction[] = [
      {
        id: 't-int-1',
        cycleKey: empty.settings.activeCycle,
        kind: 'transfer',
        title: 'M-Pesa to Ziidi MMF',
        amount: 6000,
        classification: 'savings',
        status: 'confirmed',
        occurredOn: '2026-12-22',
        walletId: 'w-mpesa',
        toWalletId: ziidiEndpoint,
      },
    ];

    const summary = computeWalletBalances(wallets, txs);
    const mpesa = summary.items.find((i) => i.wallet.id === 'w-mpesa');
    expect(mpesa?.liquidBalance).toBe(4000);
    expect(mpesa?.subBalances['sub-ziidi']).toBe(6000);
    expect(mpesa?.subSavingsTotal).toBe(6000);
    expect(mpesa?.balance).toBe(10000);
  });

  it('tracks cumulative transaction fees separately (15 x KES 50 = KES 750) and prevents duplicate entries', () => {
    const empty = createEmptyPactState();
    const txs: Transaction[] = Array.from({ length: 15 }, (_, i) => ({
      id: `fee-tx-${i}`,
      cycleKey: empty.settings.activeCycle,
      kind: 'outflow',
      title: `Payment ${i + 1}`,
      amount: 1000,
      fee: 50,
      classification: 'essential',
      status: 'paid',
      occurredOn: '2026-12-22',
      walletId: 'w-mpesa',
      reference: `REF00000${i}`,
    }));

    const cash = computeCashSummary(txs, [], empty.settings);
    expect(cash.totalFees).toBe(750);
    expect(cash.feeCount).toBe(15);
    expect(cash.totalOutflows).toBe(15750);

    const wallets = computeWalletBalances(
      empty.wallets.map((w) => (w.id === 'w-mpesa' ? { ...w, openingBalance: 20000 } : w)),
      txs
    );
    const mpesa = wallets.items.find((i) => i.wallet.id === 'w-mpesa');
    expect(mpesa?.liquidBalance).toBe(4250);

    // Duplicate detection by M-Pesa ref and by identical bill/date/amount
    expect(
      findDuplicateTransaction(txs, {
        kind: 'outflow',
        title: 'Different title',
        amount: 999,
        occurredOn: '2026-12-23',
        reference: 'REF000001',
      })
    ).not.toBeNull();

    expect(
      findDuplicateTransaction(txs, {
        kind: 'outflow',
        title: 'Payment 1',
        amount: 1000,
        occurredOn: '2026-12-22',
      })?.reason
    ).toBe('exact');

    // Smart reconciliation: manual "Debt Payment — Nick (Personal Loan)" vs SMS "NICK OCHIENG" within ±2 days
    const debtTx: Transaction = {
      id: 'debt-nick-7k',
      cycleKey: '2026-12',
      kind: 'outflow',
      title: 'Debt Payment — Nick (Personal Loan)',
      amount: 7000,
      classification: 'debt_repayment',
      status: 'paid',
      occurredOn: '2026-12-21',
      walletId: 'w-mpesa',
    };
    const reconciled = findDuplicateTransaction([debtTx], {
      kind: 'outflow',
      title: 'NICK OCHIENG 0712345678',
      amount: 7000,
      occurredOn: '2026-12-22',
    });
    expect(reconciled?.reason).toBe('reconcile');
    expect(reconciled?.match.id).toBe('debt-nick-7k');

    // Bank Paybill SMS parsed as 'transfer' still reconciles against manual debt 'outflow'
    const bankPaybillReconciled = findDuplicateTransaction([debtTx], {
      kind: 'transfer',
      title: 'M-Pesa to Equity Bank',
      amount: 7000,
      occurredOn: '2026-12-22',
    });
    expect(bankPaybillReconciled?.reason).toBe('reconcile');
    expect(bankPaybillReconciled?.match.id).toBe('debt-nick-7k');
  });

  it('extracts M-Pesa SMS times and sorts transactions newest date & time first', () => {
    const sms1 = parseMpesaSms(
      'ULM246ZPTN Confirmed.You have received Ksh1,000.00 from ZIIDI on 22/12/26 5:10 PM. New M-PESA balance is Ksh3,300.37.'
    );
    const sms2 = parseMpesaSms(
      'ULM246ZLY0 Confirmed. Ksh2,222.00 paid to Naivas Rongai. on 22/12/26 at 5:17 PM.New M-PESA balance is Ksh1,078.37.'
    );
    expect(sms1?.occurredTime).toBe('17:10');
    expect(sms2?.occurredTime).toBe('17:17');
    expect(formatTransactionTimestamp({ occurredOn: '2026-12-22', occurredTime: '17:17' })).toBe(
      '2026-12-22 · 5:17 PM'
    );
    expect(formatTransactionTimestamp({ occurredOn: '2026-12-22' })).toBe('2026-12-22');

    const unsorted: Transaction[] = [
      {
        id: 't1',
        cycleKey: '2026-12',
        kind: 'outflow',
        title: 'Yesterday',
        amount: 500,
        classification: 'essential',
        status: 'paid',
        occurredOn: '2026-12-21',
        occurredTime: '20:00',
      },
      {
        id: 't2',
        cycleKey: '2026-12',
        kind: 'transfer',
        title: 'Ziidi 5:10 PM',
        amount: 1000,
        classification: 'savings',
        status: 'confirmed',
        occurredOn: '2026-12-22',
        occurredTime: '17:10',
      },
      {
        id: 't3',
        cycleKey: '2026-12',
        kind: 'outflow',
        title: 'Naivas 5:17 PM',
        amount: 2222,
        classification: 'essential',
        status: 'paid',
        occurredOn: '2026-12-22',
        occurredTime: '17:17',
      },
    ];
    const sorted = sortTransactionsNewestFirst(unsorted);
    expect(sorted.map((t) => t.id)).toEqual(['t3', 't2', 't1']);
  });
});
