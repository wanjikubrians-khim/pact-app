export type TransactionKind = 'inflow' | 'outflow';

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
export type VisionTone = 'pine' | 'stone' | 'ochre' | 'slate';

export interface VisionItem {
  id: string;
  title: string;
  tier: 1 | 2 | 3 | 4;
  category: string;
  targetAmount: number;
  savedAmount: number;
  targetHorizon: string;
  status: VisionStatus;
  rationale: string;
  moodTone: VisionTone;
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

export interface PactSettings {
  currency: string;
  netMonthlyIncome: number;
  paydayDay: number;
  survivalThreshold: number;
  activeCycle: string;
  daysLeftInCycle: number;
  synkBridgeEnabled: boolean;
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
  transactions: Transaction[];
  resetPlan: ResetPlan;
  debts: DebtItem[];
  visionItems: VisionItem[];
  pacts: DisciplinePact[];
}

export type NavTab = 'pulse' | 'ledger' | 'reset' | 'debt' | 'vision';
