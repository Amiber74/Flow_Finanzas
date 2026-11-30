export type Currency = 'ARS' | 'USD';

export type AccountType = 'BANK' | 'VIRTUAL_WALLET' | 'CASH' | 'SAVINGS';

export type CardBrand = 'VISA' | 'MASTERCARD' | 'AMEX' | 'OTHER';

export type PlanType = 'INSTALLMENTS' | 'SINGLE_PAYMENT' | 'SUBSCRIPTION';

export type PayCycleStatus = 'OPEN' | 'CLOSED';

export type CycleCloseAction = 'ROLLOVER' | 'SWEEP_TO_SAVINGS';

export type ObligationStatus = 'PENDING' | 'PAID';

export type SavingsRuleMode = 'FIXED' | 'PERCENTAGE';

export type CategoryScope = 'EXPENSE' | 'INCOME' | 'BOTH';

export interface Category {
  id: string;
  name: string;
  scope: CategoryScope;
  color: string;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TransactionType =
  | 'PRIMARY_SALARY'
  | 'EXTRA_INCOME'
  | 'OBLIGATION_PAYMENT'
  | 'DAILY_EXPENSE'
  | 'SAVINGS_ALLOCATION'
  | 'INTERNAL_TRANSFER'
  | 'CURRENCY_EXCHANGE_OUT'
  | 'CURRENCY_EXCHANGE_IN'
  | 'CARD_STATEMENT_PAYMENT'
  | 'CYCLE_SWEEP_TO_SAVINGS';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  currency: Currency;
  balance: number;
  maskedIdentifier: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreditCard {
  id: string;
  name: string;
  brand: CardBrand;
  maskedCard: string;
  closingDay: number;
  dueDay: number;
  creditLimitArs: number | null;
  creditLimitUsd: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InstallmentPlan {
  id: string;
  creditCardId: string;
  planType: PlanType;
  description: string;
  category: string;
  currency: Currency;
  purchaseDate: string;
  totalAmount: number;
  installmentAmount: number;
  totalInstallments: number;
  firstBillingPeriod: string;
  firstBillingPeriodOverride: string | null;
  endBillingPeriod: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BillingPreview {
  creditCardId: string;
  closingDay: number;
  purchaseDate: string;
  computedFirstBillingPeriod: string;
  effectiveFirstBillingPeriod: string;
  isOverridden: boolean;
}

export interface CardStatementLineItem {
  planId: string;
  planType: PlanType;
  description: string;
  category: string;
  currency: Currency;
  purchaseDate: string;
  amount: number;
  installmentNumber: number | null;
  totalInstallments: number | null;
  remainingInstallments: number | null;
  label: string;
}

export interface CardStatementPayment {
  id: string;
  creditCardId: string;
  period: string;
  currency: Currency;
  projectedAmount: number;
  paidAmount: number;
  accountId: string;
  transactionId: string;
  paidAt: string;
}

export interface CardPeriodSummary {
  creditCardId: string;
  cardName: string;
  brand: CardBrand;
  maskedCard: string;
  closingDay: number;
  dueDay: number;
  dueDate: string;
  period: string;
  projectedArs: number;
  projectedUsd: number;
  effectiveArs: number;
  effectiveUsd: number;
  unpaidArs: number;
  unpaidUsd: number;
  isPaidArs: boolean;
  isPaidUsd: boolean;
  paymentArs: CardStatementPayment | null;
  paymentUsd: CardStatementPayment | null;
  itemsArs: CardStatementLineItem[];
  itemsUsd: CardStatementLineItem[];
}

export interface PeriodCardsSummary {
  period: string;
  totalArs: number;
  totalUsd: number;
  cards: CardPeriodSummary[];
}

export interface CardsProjection {
  fromPeriod: string;
  months: number;
  timeline: Array<{
    period: string;
    totalArs: number;
    totalUsd: number;
    byCard: Array<{
      creditCardId: string;
      cardName: string;
      maskedCard: string;
      amountArs: number;
      amountUsd: number;
      itemsCount: number;
    }>;
  }>;
}

export interface RecurringExpense {
  id: string;
  description: string;
  category: string;
  currency: Currency;
  estimatedAmount: number;
  dueDay: number;
  defaultAccountId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PayCycle {
  id: string;
  period: string;
  status: PayCycleStatus;
  startDate: string;
  closedAt: string | null;
  initialRolloverArs: number;
  initialRolloverUsd: number;
  salaryAmountArs: number;
  salaryAmountUsd: number;
  salaryAccountIdArs: string | null;
  salaryAccountIdUsd: string | null;
  closeAction: CycleCloseAction | null;
  closingRolloverArs: number | null;
  closingRolloverUsd: number | null;
  sweptToSavingsArs: number | null;
  sweptToSavingsUsd: number | null;
  sweepTargetAccountIdArs: string | null;
  sweepTargetAccountIdUsd: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CycleObligation {
  id: string;
  payCycleId: string;
  recurringExpenseId: string | null;
  description: string;
  category: string;
  currency: Currency;
  estimatedAmount: number;
  paidAmount: number | null;
  dueDay: number;
  dueDate: string;
  status: ObligationStatus;
  paymentAccountId: string | null;
  transactionId: string | null;
  paidAt: string | null;
  urgency: 'OK' | 'DUE_SOON' | 'OVERDUE';
  daysUntilDue: number;
}

export interface SavingsRule {
  id: string;
  name: string;
  currency: Currency;
  targetCurrency: Currency;
  mode: SavingsRuleMode;
  value: number;
  sourceAccountId: string | null;
  targetSavingsAccountId: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsRuleStatus {
  id: string;
  name: string;
  currency: Currency;
  targetCurrency: Currency;
  requiresExchange: boolean;
  targetAccountName: string;
  mode: SavingsRuleMode;
  value: number;
  sourceAccountId: string | null;
  targetSavingsAccountId: string;
  suggestedAmount: number;
  allocatedInCycle: number;
  allocatedTargetAmountInCycle: number;
  remainingToAllocate: number;
  isCompleted: boolean;
}

export interface Transaction {
  id: string;
  payCycleId: string | null;
  type: TransactionType;
  currency: Currency;
  amount: number;
  description: string;
  category: string;
  fromAccountId: string | null;
  toAccountId: string | null;
  creditCardId: string | null;
  installmentPlanId: string | null;
  exchangeRate: number | null;
  exchangeGroupId: string | null;
  occurredAt: string;
  createdAt: string;
}

export interface FormulaBreakdown {
  initialRollover: number;
  salaryCollected: number;
  extraIncome: number;
  netExchangeAdjustment: number;
  savingsSeparated: number;
  obligationsPaid: number;
  obligationsPending: number;
  creditCardsCycleTotal: number;
  dailyCashDebitExpenses: number;
}

export interface CurrencyMetrics {
  currency: Currency;
  totalPhysicalBalance: number;
  spendingAccountsBalance: number;
  savingsAccountsBalance: number;
  realFreeBalance: number;
  formula: FormulaBreakdown;
}

export interface DashboardAlert {
  severity: 'OVERDUE' | 'DUE_SOON' | 'SAVINGS_PENDING';
  kind: 'OBLIGATION' | 'CREDIT_CARD' | 'SAVINGS';
  title: string;
  currency: Currency;
  amount: number;
  dueDate: string | null;
}

export interface DashboardData {
  referenceDate: string;
  period: string;
  activeCycle: PayCycle | null;
  currencies: {
    ARS: CurrencyMetrics;
    USD: CurrencyMetrics;
  };
  accounts: Account[];
  obligations: CycleObligation[];
  creditCardSummaries: CardPeriodSummary[];
  savingsRulesStatus: SavingsRuleStatus[];
  alerts: DashboardAlert[];
  recentTransactions: Transaction[];
}

export interface ClosePreview {
  cycleId: string;
  period: string;
  operatingBalanceArs: number;
  operatingBalanceUsd: number;
  pendingObligationsCount: number;
  pendingObligationsArs: number;
  pendingObligationsUsd: number;
  unpaidCardsArs: number;
  unpaidCardsUsd: number;
}

export interface AuthUser {
  id: string;
  username: string;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
}

export interface AuthSessionResponse {
  accessToken: string;
  expiresAt: string;
  user: AuthUser;
}

export type AdvisorTipPriority = 'HIGH' | 'MEDIUM' | 'POSITIVE';

export type AdvisorHealthLevel = 'EXCELLENT' | 'GOOD' | 'WARNING' | 'CRITICAL';

export type AdvisorResponseMode = 'GEMINI' | 'LOCAL_ENGINE';

export interface AdvisorTip {
  id: string;
  priority: AdvisorTipPriority;
  category: string;
  title: string;
  description: string;
  impactLabel: string | null;
  actionLabel: string | null;
  actionRoute: string | null;
}

export interface AdvisorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: AdvisorResponseMode;
  createdAt: string;
}

export interface AdvisorMetricsSummary {
  period: string;
  hasActiveCycle: boolean;
  freeBalanceArs: number;
  freeBalanceUsd: number;
  totalSavingsArs: number;
  totalSavingsUsd: number;
  monthlyIncomeArs: number;
  monthlyIncomeUsd: number;
  pendingObligationsCount: number;
  overdueObligationsCount: number;
  pendingObligationsArs: number;
  pendingObligationsUsd: number;
  creditCardsCycleArs: number;
  creditCardsCycleUsd: number;
  savingsRateArsPct: number | null;
  fixedObligationsRatioArsPct: number | null;
  creditCardRatioArsPct: number | null;
  pendingSavingsRulesCount: number;
}

export interface AdvisorOverview {
  aiEnabled: boolean;
  aiModel: string;
  healthScore: number;
  healthLevel: AdvisorHealthLevel;
  summary: string;
  tips: AdvisorTip[];
  suggestedPrompts: string[];
  metricsSummary: AdvisorMetricsSummary;
  messages: AdvisorMessage[];
}

export interface AdvisorChatResponse {
  userMessage: AdvisorMessage;
  assistantMessage: AdvisorMessage;
  mode: AdvisorResponseMode;
  fallbackNotice: string | null;
}

export interface AdvisorClearResponse {
  clearedCount: number;
}
