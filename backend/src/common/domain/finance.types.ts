export enum Currency {
  ARS = 'ARS',
  USD = 'USD',
}

export enum AccountType {
  BANK = 'BANK',
  VIRTUAL_WALLET = 'VIRTUAL_WALLET',
  CASH = 'CASH',
  SAVINGS = 'SAVINGS',
}

export enum CardBrand {
  VISA = 'VISA',
  MASTERCARD = 'MASTERCARD',
  AMEX = 'AMEX',
  OTHER = 'OTHER',
}

export enum PlanType {
  INSTALLMENTS = 'INSTALLMENTS',
  SINGLE_PAYMENT = 'SINGLE_PAYMENT',
  SUBSCRIPTION = 'SUBSCRIPTION',
}

export enum PayCycleStatus {
  OPEN = 'OPEN',
  CLOSED = 'CLOSED',
}

export enum CycleCloseAction {
  ROLLOVER = 'ROLLOVER',
  SWEEP_TO_SAVINGS = 'SWEEP_TO_SAVINGS',
}

export enum ObligationStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
}

export enum SavingsRuleMode {
  FIXED = 'FIXED',
  PERCENTAGE = 'PERCENTAGE',
}

export enum CategoryScope {
  EXPENSE = 'EXPENSE',
  INCOME = 'INCOME',
  BOTH = 'BOTH',
}

export interface CategoryEntity {
  id: string;
  name: string;
  scope: CategoryScope;
  color: string;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export enum TransactionType {
  PRIMARY_SALARY = 'PRIMARY_SALARY',
  EXTRA_INCOME = 'EXTRA_INCOME',
  OBLIGATION_PAYMENT = 'OBLIGATION_PAYMENT',
  DAILY_EXPENSE = 'DAILY_EXPENSE',
  SAVINGS_ALLOCATION = 'SAVINGS_ALLOCATION',
  INTERNAL_TRANSFER = 'INTERNAL_TRANSFER',
  CURRENCY_EXCHANGE_OUT = 'CURRENCY_EXCHANGE_OUT',
  CURRENCY_EXCHANGE_IN = 'CURRENCY_EXCHANGE_IN',
  CARD_STATEMENT_PAYMENT = 'CARD_STATEMENT_PAYMENT',
  CYCLE_SWEEP_TO_SAVINGS = 'CYCLE_SWEEP_TO_SAVINGS',
}

export interface AccountEntity {
  id: string;
  name: string;
  type: AccountType;
  currency: Currency;
  balance: number;
  identifier: string | null;
  identifierBlindIndex: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreditCardEntity {
  id: string;
  name: string;
  brand: CardBrand;
  lastFourDigits: string;
  closingDay: number;
  dueDay: number;
  creditLimitArs: number | null;
  creditLimitUsd: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InstallmentPlanEntity {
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

export interface CardStatementPaymentEntity {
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

export interface RecurringExpenseEntity {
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

export interface PayCycleEntity {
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

export interface CycleObligationEntity {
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
  createdAt: string;
  updatedAt: string;
}

export interface SavingsRuleEntity {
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

export interface SavingsAllocationEntity {
  id: string;
  payCycleId: string;
  savingsRuleId: string | null;
  sourceAccountId: string;
  targetSavingsAccountId: string;
  currency: Currency;
  targetCurrency: Currency;
  amount: number;
  targetAmount: number;
  exchangeRate: number | null;
  exchangeGroupId: string | null;
  transactionId: string;
  executedAt: string;
}

export interface TransactionEntity {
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
