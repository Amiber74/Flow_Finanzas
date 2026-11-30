import { ConfigService } from '@nestjs/config';
import {
  AccountType,
  CardBrand,
  Currency,
  PlanType,
} from '../common/domain/finance.types';
import { ICollectionStorage } from '../common/persistence/collection-storage.interface';
import { CryptoService } from '../common/security/crypto.service';
import { CreditCardsService } from '../credit-cards/credit-cards.service';
import { CardsProjectionResponseDto } from '../credit-cards/dto/credit-card-response.dto';
import { DashboardService } from '../dashboard/dashboard.service';
import { DashboardResponseDto } from '../dashboard/dto/dashboard.dto';
import { AdvisorInsightsService } from './advisor-insights.service';
import { AdvisorService } from './advisor.service';
import { GeminiAdvisorClient } from './gemini-advisor.client';
import { JsonAdvisorMessageRepository } from './repositories/json-advisor-message.repository';

const VALID_HEX_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

class InMemoryCollectionStorage implements ICollectionStorage {
  readonly collections = new Map<string, unknown[]>();
  private queue = Promise.resolve();

  async runExclusive<T>(
    _lockKey: string,
    task: () => Promise<T>,
  ): Promise<T> {
    const prev = this.queue;
    let release!: () => void;
    this.queue = new Promise<void>((res) => {
      release = res;
    });
    await prev;
    try {
      return await task();
    } finally {
      release();
    }
  }

  async readCollection<T>(collectionName: string): Promise<T[]> {
    return (this.collections.get(collectionName) as T[] | undefined) ?? [];
  }

  async writeCollection<T>(collectionName: string, data: T[]): Promise<void> {
    this.collections.set(collectionName, JSON.parse(JSON.stringify(data)));
  }

  async checkConnection(): Promise<void> {}
}

function buildMockDashboard(): DashboardResponseDto {
  return {
    referenceDate: '2026-11-29',
    period: '2026-11',
    activeCycle: {
      id: 'cycle-1',
      period: '2026-11',
      status: 'OPEN' as never,
      startDate: '2026-11-01',
      closedAt: null,
      initialRolloverArs: 100000,
      initialRolloverUsd: 50,
      salaryAmountArs: 1500000,
      salaryAmountUsd: 0,
      salaryAccountIdArs: 'acc-banco',
      salaryAccountIdUsd: null,
      closeAction: null,
      closingRolloverArs: null,
      closingRolloverUsd: null,
      sweptToSavingsArs: null,
      sweptToSavingsUsd: null,
      sweepTargetAccountIdArs: null,
      sweepTargetAccountIdUsd: null,
      createdAt: '2026-11-01T10:00:00.000Z',
      updatedAt: '2026-11-01T10:00:00.000Z',
    },
    currencies: {
      ARS: {
        currency: Currency.ARS,
        totalPhysicalBalance: 1050000,
        spendingAccountsBalance: 750000,
        savingsAccountsBalance: 300000,
        realFreeBalance: 450000,
        formula: {
          initialRollover: 100000,
          salaryCollected: 1500000,
          extraIncome: 0,
          netExchangeAdjustment: 0,
          savingsSeparated: 250000,
          obligationsPaid: 400000,
          obligationsPending: 150000,
          creditCardsCycleTotal: 150000,
          dailyCashDebitExpenses: 200000,
        },
      },
      USD: {
        currency: Currency.USD,
        totalPhysicalBalance: 500,
        spendingAccountsBalance: 100,
        savingsAccountsBalance: 400,
        realFreeBalance: 100,
        formula: {
          initialRollover: 50,
          salaryCollected: 0,
          extraIncome: 50,
          netExchangeAdjustment: 0,
          savingsSeparated: 0,
          obligationsPaid: 0,
          obligationsPending: 0,
          creditCardsCycleTotal: 0,
          dailyCashDebitExpenses: 0,
        },
      },
    },
    accounts: [
      {
        id: 'acc-banco',
        name: 'Banco Secreto CBU 00000031000999888777',
        type: AccountType.BANK,
        currency: Currency.ARS,
        balance: 750000,
        maskedIdentifier: '••••7777',
        isActive: true,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
      {
        id: 'acc-ahorro',
        name: 'Caja Ahorro ARS',
        type: AccountType.SAVINGS,
        currency: Currency.ARS,
        balance: 300000,
        maskedIdentifier: null,
        isActive: true,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
    ],
    obligations: [
      {
        id: 'ob-1',
        payCycleId: 'cycle-1',
        recurringExpenseId: 'rec-1',
        description: 'Expensas',
        category: 'Vivienda',
        currency: Currency.ARS,
        estimatedAmount: 150000,
        paidAmount: null,
        dueDay: 10,
        dueDate: '2026-11-10',
        status: 'PENDING' as never,
        paymentAccountId: null,
        transactionId: null,
        paidAt: null,
        urgency: 'OVERDUE',
        daysUntilDue: -19,
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-01T10:00:00.000Z',
      },
    ],
    creditCardSummaries: [
      {
        creditCardId: 'card-1',
        cardName: 'Visa Banco',
        brand: CardBrand.VISA,
        maskedCard: '••••4512',
        closingDay: 24,
        dueDay: 5,
        dueDate: '2026-11-05',
        period: '2026-11',
        projectedArs: 150000,
        projectedUsd: 0,
        effectiveArs: 150000,
        effectiveUsd: 0,
        unpaidArs: 150000,
        unpaidUsd: 0,
        isPaidArs: false,
        isPaidUsd: true,
        paymentArs: null,
        paymentUsd: null,
        itemsArs: [
          {
            planId: 'plan-1',
            planType: PlanType.INSTALLMENTS,
            description: 'Supermercado',
            category: 'Supermercado',
            currency: Currency.ARS,
            purchaseDate: '2026-10-15',
            amount: 150000,
            installmentNumber: 2,
            totalInstallments: 3,
            remainingInstallments: 1,
            label: '2/3',
          },
        ],
        itemsUsd: [],
      },
    ],
    savingsRulesStatus: [
      {
        id: 'rule-1',
        name: 'Ahorro USD mensual',
        currency: Currency.ARS,
        targetCurrency: Currency.USD,
        requiresExchange: true,
        targetAccountName: 'Reserva USD',
        mode: 'FIXED' as never,
        value: 100000,
        sourceAccountId: 'acc-banco',
        targetSavingsAccountId: 'acc-ahorro-usd',
        suggestedAmount: 100000,
        allocatedInCycle: 0,
        allocatedTargetAmountInCycle: 0,
        remainingToAllocate: 100000,
        isCompleted: false,
      },
    ],
    alerts: [],
    recentTransactions: [],
  };
}

function buildMockProjection(): CardsProjectionResponseDto {
  return {
    fromPeriod: '2026-11',
    months: 6,
    timeline: [
      { period: '2026-11', totalArs: 150000, totalUsd: 0, byCard: [] },
      { period: '2026-12', totalArs: 280000, totalUsd: 0, byCard: [] },
      { period: '2027-01', totalArs: 120000, totalUsd: 0, byCard: [] },
      { period: '2027-02', totalArs: 80000, totalUsd: 0, byCard: [] },
      { period: '2027-03', totalArs: 0, totalUsd: 0, byCard: [] },
      { period: '2027-04', totalArs: 0, totalUsd: 0, byCard: [] },
    ],
  };
}

function buildHarness() {
  const storage = new InMemoryCollectionStorage();
  const configService = {
    get: jest.fn((key: string) =>
      key === 'ENCRYPTION_KEY' ? VALID_HEX_KEY : undefined,
    ),
  } as unknown as ConfigService;
  const crypto = new CryptoService(configService);
  const messageRepo = new JsonAdvisorMessageRepository(storage, crypto);

  const dashboardService = {
    getDashboard: jest.fn(async () => buildMockDashboard()),
  } as unknown as DashboardService;
  const creditCardsService = {
    getProjection: jest.fn(async () => buildMockProjection()),
  } as unknown as CreditCardsService;

  const insightsService = new AdvisorInsightsService(
    dashboardService,
    creditCardsService,
  );

  const geminiClient = {
    isConfigured: jest.fn(() => false),
    getModel: jest.fn(() => 'gemini-4-hydrogen'),
    generateReply: jest.fn(),
  } as unknown as jest.Mocked<GeminiAdvisorClient>;

  const advisorService = new AdvisorService(
    messageRepo,
    insightsService,
    geminiClient,
  );

  return {
    storage,
    advisorService,
    insightsService,
    geminiClient,
  };
}

describe('AdvisorService', () => {
  it('computes health score, prioritized tips, and omits PII/card digits from AI context', async () => {
    const { advisorService, insightsService } = buildHarness();

    const overview = await advisorService.getOverview('user-123');
    expect(overview.aiEnabled).toBe(false);
    expect(overview.aiModel).toBe('gemini-4-hydrogen');
    expect(overview.healthScore).toBeGreaterThanOrEqual(0);
    expect(overview.healthScore).toBeLessThanOrEqual(100);
    expect(overview.tips.length).toBeGreaterThan(0);
    expect(overview.tips[0].priority).toBe('HIGH');
    expect(overview.suggestedPrompts.length).toBeGreaterThanOrEqual(3);

    const snapshot = await insightsService.buildSnapshot();
    const diagnostic = insightsService.buildDiagnostic(snapshot);
    const serialized = insightsService.serializeContextForAi(
      snapshot,
      diagnostic,
    );

    expect(serialized).not.toContain('4512');
    expect(serialized).not.toContain('7777');
    expect(serialized).not.toContain('••••');
    expect(serialized).not.toContain('acc-banco');
    expect(serialized).not.toContain('card-1');
    expect(serialized).not.toContain('user-123');
  });

  it('analyzes installment purchases in local engine and encrypts messages at rest', async () => {
    const { advisorService, storage } = buildHarness();

    const result = await advisorService.chat(
      'user-123',
      '¿Me conviene comprar una notebook de $600.000 en 6 cuotas?',
    );

    expect(result.mode).toBe('LOCAL_ENGINE');
    expect(result.fallbackNotice).toBeNull();
    expect(result.assistantMessage.content).toContain('6 cuotas');
    expect(result.assistantMessage.content).toContain('$100.000');
    expect(result.assistantMessage.content).toContain('$450.000');

    const stored = storage.collections.get('advisor-messages.json') as Array<{
      content: string;
    }>;
    expect(stored).toHaveLength(2);
    expect(stored[0].content.startsWith('enc:v1:')).toBe(true);
    expect(stored[1].content.startsWith('enc:v1:')).toBe(true);
    expect(stored[0].content).not.toContain('notebook');

    const cleared = await advisorService.clearMessages('user-123');
    expect(cleared.clearedCount).toBe(2);

    const afterClear = await advisorService.getOverview('user-123');
    expect(afterClear.messages).toHaveLength(0);
  });

  it('uses Gemini when configured and falls back cleanly to local engine on error', async () => {
    const { advisorService, geminiClient } = buildHarness();

    geminiClient.isConfigured.mockReturnValue(true);
    geminiClient.generateReply.mockResolvedValueOnce(
      'Tu margen actual en ARS de **$450.000** permite asumir esa cuota si regularizás primero Expensas.',
    );

    const geminiRes = await advisorService.chat(
      'user-abc',
      '¿Cómo ves mi mes para sumar un gasto?',
    );
    expect(geminiRes.mode).toBe('GEMINI');
    expect(geminiRes.fallbackNotice).toBeNull();
    expect(geminiRes.assistantMessage.content).toContain('$450.000');
    expect(geminiClient.generateReply).toHaveBeenCalledTimes(1);

    // Simular error temporal en Gemini -> debe activar fallback local sin fallar
    geminiClient.generateReply.mockRejectedValueOnce(new Error('429 quota'));
    const fallbackRes = await advisorService.chat(
      'user-abc',
      '¿Puedo gastar $90.000 en 3 cuotas?',
    );
    expect(fallbackRes.mode).toBe('LOCAL_ENGINE');
    expect(fallbackRes.fallbackNotice).toBeTruthy();
    expect(fallbackRes.assistantMessage.content).toContain('$30.000');
  });
});
