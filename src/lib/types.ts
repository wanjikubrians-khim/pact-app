export type TransactionKind = 'inflow' | 'outflow' | 'transfer';

export type WalletType = 'mpesa' | 'cash' | 'bank' | 'mmf' | 'other';

export interface WalletSubAccount {
  id: string;
  name: string;
  kind: 'savings' | 'loan';
  balance: number;
}

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  openingBalance: number;
  subAccounts?: WalletSubAccount[];
}

export type TransactionClassification =
  | 'income'
  | 'debt_draw'
  | 'essential'
  | 'upgrade'
  | 'shock'
  | 'family'
  | 'growth'
  | 'savings'
  | 'debt_repayment'
  | 'fees'
  | 'flex';

export type TransactionStatus = 'confirmed' | 'paid' | 'deferred' | 'active_debt';

export interface Transaction {
  id: string;
  cycleKey: string;
  kind: TransactionKind;
  title: string;
  amount: number;
  classification: TransactionClassification;
  status: TransactionStatus;
  occurredOn: string; // YYYY-MM-DD
  occurredTime?: string; // HH:MM (24-hour local)
  createdAt?: string; // ISO timestamp tie-breaker
  walletId?: string;
  toWalletId?: string;
  fee?: number;
  transferFee?: number;
  reference?: string;
  notes?: string;
}

export interface ResetLineItem {
  id: string;
  label: string;
  amount: number;
}

export interface ResetBucket {
  id: string;
  priorityRank: number;
  priorityLabel: string;
  name: string;
  budgetAmount: number;
  details: string;
  lineItems: ResetLineItem[];
}

export interface ResetPlan {
  id: string;
  cycleKey: string;
  title: string;
  netIncome: number;
  isLocked: boolean;
  executedAt?: string | null;
  buckets: ResetBucket[];
}

export interface DebtItem {
  id: string;
  creditor: string;
  principal: number;
  paidAmount: number;
  interestTerms: string;
  hasDailyFee: boolean;
  dueLabel: string;
  status: 'active' | 'cleared';
  notes?: string;
}

export type VisionStatus = 'dreaming' | 'funding' | 'locked' | 'achieved' | 'deferred';
export type VisionTone = 'emerald' | 'obsidian' | 'indigo' | 'amber';

export interface VisionItem {
  id: string;
  title: string;
  tier: 1 | 2 | 3 | 4;
  category: string;
  targetAmount: number;
  savedAmount: number;
  monthlyContribution?: number;
  targetHorizon: string;
  status: VisionStatus;
  rationale: string;
  moodTone: VisionTone;
  imageUrl?: string | null;
  synkWishlistId?: string | null;
}

export interface DisciplinePact {
  id: string;
  title: string;
  description: string;
  cadence: 'daily' | 'weekly' | 'monthly' | 'permanent';
  streakDays: number;
  status: 'active' | 'honored' | 'breached';
}

export interface RecurringBill {
  id: string;
  title: string;
  amount: number;
  dueDay: number; // 1-31
  classification: TransactionClassification;
  lastPaidCycle?: string | null;
}

export interface CooldownItem {
  id: string;
  title: string;
  amount: number;
  cooldownHours: 24 | 48 | 72;
  createdAt: string; // ISO
  unlocksAt: string; // ISO
  status: 'cooling' | 'defended' | 'purchased';
  reason?: string;
}

export interface PactSettings {
  currency: string;
  netMonthlyIncome: number;
  paydayDay: number;
  survivalThreshold: number;
  activeCycle: string;
  daysLeftInCycle: number;
  synkBridgeEnabled: boolean;
  hideBalances: boolean;
}

export interface SynkWishlistBridgeItem {
  id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  is_purchased: boolean;
}

export interface PactState {
  settings: PactSettings;
  wallets: Wallet[];
  transactions: Transaction[];
  resetPlan: ResetPlan;
  debts: DebtItem[];
  visionItems: VisionItem[];
  pacts: DisciplinePact[];
  recurringBills: RecurringBill[];
  cooldowns: CooldownItem[];
}

export type NavTab = 'pulse' | 'ledger' | 'reset' | 'debt' | 'vision';
