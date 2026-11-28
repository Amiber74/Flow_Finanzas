import { apiClient } from '@/services/api';
import type {
  Account,
  AccountType,
  BillingPreview,
  CardBrand,
  CardStatementPayment,
  CardsProjection,
  Category,
  CategoryScope,
  ClosePreview,
  CreditCard,
  Currency,
  CycleCloseAction,
  CycleObligation,
  DashboardData,
  InstallmentPlan,
  PayCycle,
  PeriodCardsSummary,
  PlanType,
  RecurringExpense,
  SavingsRule,
  SavingsRuleMode,
  Transaction,
  TransactionType,
} from '@/types/finance';

export const financeService = {
  // Dashboard
  getDashboard: (cycleId?: string) =>
    apiClient.get<DashboardData>(
      cycleId
        ? `/api/dashboard?cycleId=${encodeURIComponent(cycleId)}`
        : '/api/dashboard',
    ),

  // Accounts
  getAccounts: (includeArchived = false) =>
    apiClient.get<Account[]>(
      `/api/accounts${includeArchived ? '?includeArchived=true' : ''}`,
    ),
  createAccount: (payload: {
    name: string;
    type: AccountType;
    currency: Currency;
    balance?: number;
    identifier?: string;
  }) => apiClient.post<Account>('/api/accounts', payload),
  updateAccount: (
    id: string,
    payload: { name?: string; type?: AccountType; identifier?: string | null },
  ) => apiClient.patch<Account>(`/api/accounts/${id}`, payload),
  archiveAccount: (id: string) =>
    apiClient.delete<Account>(`/api/accounts/${id}`),
  transferBetweenAccounts: (payload: {
    sourceAccountId: string;
    targetAccountId: string;
    amount: number;
    description?: string;
    occurredAt?: string;
  }) => apiClient.post('/api/accounts/transfer', payload),
  exchangeCurrency: (payload: {
    sourceAccountId: string;
    targetAccountId: string;
    sourceAmount: number;
    exchangeRate?: number;
    targetAmount?: number;
    description?: string;
    occurredAt?: string;
  }) => apiClient.post('/api/accounts/exchange', payload),

  // Credit Cards & Installments
  getCreditCards: () => apiClient.get<CreditCard[]>('/api/credit-cards'),
  createCreditCard: (payload: {
    name: string;
    brand: CardBrand;
    lastFourDigits: string;
    closingDay: number;
    dueDay: number;
    creditLimitArs?: number | null;
    creditLimitUsd?: number | null;
  }) => apiClient.post<CreditCard>('/api/credit-cards', payload),
  updateCreditCard: (
    id: string,
    payload: Partial<{
      name: string;
      brand: CardBrand;
      lastFourDigits: string;
      closingDay: number;
      dueDay: number;
      creditLimitArs: number | null;
      creditLimitUsd: number | null;
    }>,
  ) => apiClient.patch<CreditCard>(`/api/credit-cards/${id}`, payload),
  archiveCreditCard: (id: string) =>
    apiClient.delete<CreditCard>(`/api/credit-cards/${id}`),
  previewCardBilling: (
    cardId: string,
    purchaseDate: string,
    override?: string,
  ) => {
    const params = new URLSearchParams({ purchaseDate });
    if (override) params.set('override', override);
    return apiClient.get<BillingPreview>(
      `/api/credit-cards/${cardId}/preview-billing?${params.toString()}`,
    );
  },
  getCardPeriodSummary: (period: string) =>
    apiClient.get<PeriodCardsSummary>(`/api/credit-cards/summary/${period}`),
  getCardsProjection: (fromPeriod?: string, months = 12) => {
    const params = new URLSearchParams({ months: String(months) });
    if (fromPeriod) params.set('fromPeriod', fromPeriod);
    return apiClient.get<CardsProjection>(
      `/api/credit-cards/projection?${params.toString()}`,
    );
  },
  payCardStatement: (
    cardId: string,
    payload: {
      period: string;
      currency: Currency;
      accountId: string;
      paidAmount?: number;
      paidAt?: string;
    },
  ) =>
    apiClient.post<CardStatementPayment>(
      `/api/credit-cards/${cardId}/pay-statement`,
      payload,
    ),

  getInstallmentPlans: (creditCardId?: string) =>
    apiClient.get<InstallmentPlan[]>(
      creditCardId
        ? `/api/installments?creditCardId=${encodeURIComponent(creditCardId)}`
        : '/api/installments',
    ),
  createInstallmentPlan: (payload: {
    creditCardId: string;
    planType?: PlanType;
    description: string;
    category: string;
    currency: Currency;
    purchaseDate: string;
    totalAmount?: number;
    installmentAmount?: number;
    totalInstallments: number;
    firstBillingPeriodOverride?: string | null;
    endBillingPeriod?: string | null;
  }) => apiClient.post<InstallmentPlan>('/api/installments', payload),
  updateInstallmentPlan: (
    id: string,
    payload: {
      description?: string;
      category?: string;
      firstBillingPeriodOverride?: string | null;
      endBillingPeriod?: string | null;
      isActive?: boolean;
    },
  ) => apiClient.patch<InstallmentPlan>(`/api/installments/${id}`, payload),
  deactivateInstallmentPlan: (id: string) =>
    apiClient.delete<InstallmentPlan>(`/api/installments/${id}`),

  // Recurring Expenses
  getRecurringExpenses: () =>
    apiClient.get<RecurringExpense[]>('/api/recurring-expenses'),
  createRecurringExpense: (payload: {
    description: string;
    category: string;
    currency: Currency;
    estimatedAmount: number;
    dueDay: number;
    defaultAccountId?: string | null;
  }) => apiClient.post<RecurringExpense>('/api/recurring-expenses', payload),
  updateRecurringExpense: (
    id: string,
    payload: Partial<{
      description: string;
      category: string;
      currency: Currency;
      estimatedAmount: number;
      dueDay: number;
      defaultAccountId: string | null;
      isActive: boolean;
    }>,
  ) =>
    apiClient.patch<RecurringExpense>(
      `/api/recurring-expenses/${id}`,
      payload,
    ),
  archiveRecurringExpense: (id: string) =>
    apiClient.delete<RecurringExpense>(`/api/recurring-expenses/${id}`),

  // Savings
  getSavingsRules: () => apiClient.get<SavingsRule[]>('/api/savings/rules'),
  createSavingsRule: (payload: {
    name: string;
    currency: Currency;
    mode: SavingsRuleMode;
    value: number;
    sourceAccountId?: string | null;
    targetSavingsAccountId: string;
  }) => apiClient.post<SavingsRule>('/api/savings/rules', payload),
  archiveSavingsRule: (id: string) =>
    apiClient.delete<SavingsRule>(`/api/savings/rules/${id}`),
  allocateSavings: (payload: {
    savingsRuleId?: string | null;
    payCycleId?: string;
    sourceAccountId: string;
    targetSavingsAccountId: string;
    amount: number;
    exchangeRate?: number;
    targetAmount?: number;
    description?: string;
    executedAt?: string;
  }) => apiClient.post('/api/savings/allocate', payload),

  // Categories
  getCategories: (scope?: CategoryScope) =>
    apiClient.get<Category[]>(
      scope
        ? `/api/categories?scope=${encodeURIComponent(scope)}`
        : '/api/categories',
    ),
  createCategory: (payload: {
    name: string;
    scope?: CategoryScope;
    color?: string;
  }) => apiClient.post<Category>('/api/categories', payload),
  updateCategory: (
    id: string,
    payload: { name?: string; scope?: CategoryScope; color?: string },
  ) => apiClient.patch<Category>(`/api/categories/${id}`, payload),
  archiveCategory: (id: string) =>
    apiClient.delete<Category>(`/api/categories/${id}`),

  // Pay Cycles & Obligations
  getPayCycles: () => apiClient.get<PayCycle[]>('/api/pay-cycles'),
  createPayCycle: (payload: {
    period: string;
    startDate?: string;
    salaryAmountArs?: number;
    salaryAccountIdArs?: string;
    salaryAmountUsd?: number;
    salaryAccountIdUsd?: string;
  }) => apiClient.post('/api/pay-cycles', payload),
  syncCycleObligations: (cycleId: string) =>
    apiClient.post(`/api/pay-cycles/${cycleId}/sync-obligations`, {}),
  addExtraIncome: (
    cycleId: string,
    payload: {
      accountId: string;
      amount: number;
      description: string;
      category?: string;
      occurredAt?: string;
    },
  ) => apiClient.post(`/api/pay-cycles/${cycleId}/extra-income`, payload),
  addAdHocObligation: (
    cycleId: string,
    payload: {
      description: string;
      category: string;
      currency: Currency;
      estimatedAmount: number;
      dueDay: number;
    },
  ) =>
    apiClient.post<CycleObligation>(
      `/api/pay-cycles/${cycleId}/obligations`,
      payload,
    ),
  payObligation: (
    cycleId: string,
    obligationId: string,
    payload: { accountId: string; paidAmount?: number; paidAt?: string },
  ) =>
    apiClient.patch<CycleObligation>(
      `/api/pay-cycles/${cycleId}/obligations/${obligationId}/pay`,
      payload,
    ),
  unpayObligation: (cycleId: string, obligationId: string) =>
    apiClient.patch<CycleObligation>(
      `/api/pay-cycles/${cycleId}/obligations/${obligationId}/unpay`,
      {},
    ),
  deleteCycleObligation: (cycleId: string, obligationId: string) =>
    apiClient.delete(`/api/pay-cycles/${cycleId}/obligations/${obligationId}`),
  getClosePreview: (cycleId: string) =>
    apiClient.get<ClosePreview>(`/api/pay-cycles/${cycleId}/close-preview`),
  closePayCycle: (
    cycleId: string,
    payload: {
      closeAction: CycleCloseAction;
      sweepTargetAccountIdArs?: string;
      sweepTargetAccountIdUsd?: string;
      closedAt?: string;
    },
  ) => apiClient.post<PayCycle>(`/api/pay-cycles/${cycleId}/close`, payload),

  // Transactions & Daily Expenses
  getTransactions: (filter?: {
    payCycleId?: string;
    currency?: Currency;
    type?: TransactionType;
    limit?: number;
  }) => {
    const params = new URLSearchParams();
    if (filter?.payCycleId) params.set('payCycleId', filter.payCycleId);
    if (filter?.currency) params.set('currency', filter.currency);
    if (filter?.type) params.set('type', filter.type);
    if (filter?.limit) params.set('limit', String(filter.limit));
    const qs = params.toString();
    return apiClient.get<Transaction[]>(
      `/api/transactions${qs ? `?${qs}` : ''}`,
    );
  },
  createDailyExpense: (payload: {
    amount: number;
    currency: Currency;
    category: string;
    description?: string;
    paymentMethod: 'ACCOUNT' | 'CREDIT_CARD';
    accountId?: string;
    creditCardId?: string;
    occurredAt?: string;
    firstBillingPeriodOverride?: string | null;
  }) => apiClient.post('/api/transactions/daily-expense', payload),
  revertTransaction: (id: string) =>
    apiClient.delete<Transaction>(`/api/transactions/${id}`),
};
