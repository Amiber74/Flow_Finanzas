import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AccountsService } from '../accounts/accounts.service';
import {
  ACCOUNT_REPOSITORY,
  IAccountRepository,
} from '../accounts/interfaces/account-repository.interface';
import {
  AccountType,
  Currency,
  ObligationStatus,
  PayCycleEntity,
  SavingsAllocationEntity,
  SavingsRuleMode,
  TransactionEntity,
  TransactionType,
} from '../common/domain/finance.types';
import {
  currentPeriod,
  daysBetweenIsoDates,
  roundMoney,
  todayIsoDate,
} from '../common/domain/money-date.utils';
import { CreditCardsService } from '../credit-cards/credit-cards.service';
import {
  CYCLE_OBLIGATION_REPOSITORY,
  ICycleObligationRepository,
} from '../pay-cycles/interfaces/cycle-obligation-repository.interface';
import {
  IPayCycleRepository,
  PAY_CYCLE_REPOSITORY,
} from '../pay-cycles/interfaces/pay-cycle-repository.interface';
import {
  ISavingsAllocationRepository,
  SAVINGS_ALLOCATION_REPOSITORY,
} from '../savings/interfaces/savings-allocation-repository.interface';
import {
  ISavingsRuleRepository,
  SAVINGS_RULE_REPOSITORY,
} from '../savings/interfaces/savings-rule-repository.interface';
import {
  ITransactionRepository,
  TRANSACTION_REPOSITORY,
} from '../transactions/interfaces/transaction-repository.interface';
import {
  CurrencyMetricsDto,
  DashboardAlertDto,
  DashboardResponseDto,
  ObligationViewDto,
  SavingsRuleStatusDto,
} from './dto/dashboard.dto';

@Injectable()
export class DashboardService {
  constructor(
    @Inject(PAY_CYCLE_REPOSITORY)
    private readonly cycleRepo: IPayCycleRepository,
    @Inject(CYCLE_OBLIGATION_REPOSITORY)
    private readonly obligationRepo: ICycleObligationRepository,
    @Inject(ACCOUNT_REPOSITORY)
    private readonly accountRepo: IAccountRepository,
    @Inject(SAVINGS_RULE_REPOSITORY)
    private readonly savingsRuleRepo: ISavingsRuleRepository,
    @Inject(SAVINGS_ALLOCATION_REPOSITORY)
    private readonly savingsAllocationRepo: ISavingsAllocationRepository,
    @Inject(TRANSACTION_REPOSITORY)
    private readonly txRepo: ITransactionRepository,
    private readonly accountsService: AccountsService,
    private readonly creditCardsService: CreditCardsService,
  ) {}

  private buildCurrencyMetrics(
    currency: Currency,
    activeCycle: PayCycleEntity | null,
    activeAccounts: ReturnType<AccountsService['toResponseDto']>[],
    accountTypeById: Map<string, AccountType>,
    obligations: ObligationViewDto[],
    cycleTransactions: TransactionEntity[],
    creditCardsCycleTotal: number,
  ): CurrencyMetricsDto {
    const currencyAccounts = activeAccounts.filter(
      (a) => a.currency === currency,
    );
    const spendingAccountsBalance = roundMoney(
      currencyAccounts
        .filter((a) => a.type !== AccountType.SAVINGS)
        .reduce((sum, a) => sum + a.balance, 0),
    );
    const savingsAccountsBalance = roundMoney(
      currencyAccounts
        .filter((a) => a.type === AccountType.SAVINGS)
        .reduce((sum, a) => sum + a.balance, 0),
    );
    const totalPhysicalBalance = roundMoney(
      spendingAccountsBalance + savingsAccountsBalance,
    );

    if (!activeCycle) {
      return {
        currency,
        totalPhysicalBalance,
        spendingAccountsBalance,
        savingsAccountsBalance,
        realFreeBalance: roundMoney(
          spendingAccountsBalance - creditCardsCycleTotal,
        ),
        formula: {
          initialRollover: spendingAccountsBalance,
          salaryCollected: 0,
          extraIncome: 0,
          netExchangeAdjustment: 0,
          savingsSeparated: 0,
          obligationsPaid: 0,
          obligationsPending: 0,
          creditCardsCycleTotal,
          dailyCashDebitExpenses: 0,
        },
      };
    }

    const initialRollover =
      currency === Currency.ARS
        ? activeCycle.initialRolloverArs
        : activeCycle.initialRolloverUsd;

    const txs = cycleTransactions.filter((t) => t.currency === currency);

    const salaryCollected = roundMoney(
      txs
        .filter((t) => t.type === TransactionType.PRIMARY_SALARY)
        .reduce((sum, t) => sum + t.amount, 0),
    );

    const extraIncome = roundMoney(
      txs
        .filter((t) => t.type === TransactionType.EXTRA_INCOME)
        .reduce((sum, t) => sum + t.amount, 0),
    );

    const dailyCashDebitExpenses = roundMoney(
      txs
        .filter((t) => t.type === TransactionType.DAILY_EXPENSE)
        .reduce((sum, t) => sum + t.amount, 0),
    );

    let netExchangeAdjustment = 0;
    let savingsSeparated = 0;

    for (const tx of txs) {
      const fromType = tx.fromAccountId
        ? accountTypeById.get(tx.fromAccountId)
        : undefined;
      const toType = tx.toAccountId
        ? accountTypeById.get(tx.toAccountId)
        : undefined;

      if (tx.type === TransactionType.CURRENCY_EXCHANGE_IN) {
        if (toType && toType !== AccountType.SAVINGS) {
          netExchangeAdjustment = roundMoney(netExchangeAdjustment + tx.amount);
        }
      } else if (tx.type === TransactionType.CURRENCY_EXCHANGE_OUT) {
        if (fromType && fromType !== AccountType.SAVINGS) {
          netExchangeAdjustment = roundMoney(netExchangeAdjustment - tx.amount);
        }
      } else if (
        tx.type === TransactionType.SAVINGS_ALLOCATION ||
        tx.type === TransactionType.INTERNAL_TRANSFER ||
        tx.type === TransactionType.CYCLE_SWEEP_TO_SAVINGS
      ) {
        const fromSavings = fromType === AccountType.SAVINGS;
        const toSavings = toType === AccountType.SAVINGS;
        if (!fromSavings && toSavings) {
          savingsSeparated = roundMoney(savingsSeparated + tx.amount);
        } else if (fromSavings && !toSavings) {
          savingsSeparated = roundMoney(savingsSeparated - tx.amount);
        }
      } else if (tx.type === TransactionType.EXTRA_INCOME) {
        if (toType === AccountType.SAVINGS) {
          savingsSeparated = roundMoney(savingsSeparated + tx.amount);
        }
      } else if (
        tx.type === TransactionType.OBLIGATION_PAYMENT ||
        tx.type === TransactionType.DAILY_EXPENSE ||
        tx.type === TransactionType.CARD_STATEMENT_PAYMENT
      ) {
        if (fromType === AccountType.SAVINGS) {
          savingsSeparated = roundMoney(savingsSeparated - tx.amount);
        }
      }
    }

    const currencyObligations = obligations.filter(
      (o) => o.currency === currency,
    );
    const obligationsPaid = roundMoney(
      currencyObligations
        .filter((o) => o.status === ObligationStatus.PAID)
        .reduce((sum, o) => sum + (o.paidAmount ?? o.estimatedAmount), 0),
    );
    const obligationsPending = roundMoney(
      currencyObligations
        .filter((o) => o.status === ObligationStatus.PENDING)
        .reduce((sum, o) => sum + o.estimatedAmount, 0),
    );

    const inflows = roundMoney(
      initialRollover + salaryCollected + extraIncome + netExchangeAdjustment,
    );
    const outflows = roundMoney(
      savingsSeparated +
        obligationsPaid +
        obligationsPending +
        creditCardsCycleTotal +
        dailyCashDebitExpenses,
    );
    const realFreeBalance = roundMoney(inflows - outflows);

    return {
      currency,
      totalPhysicalBalance,
      spendingAccountsBalance,
      savingsAccountsBalance,
      realFreeBalance,
      formula: {
        initialRollover,
        salaryCollected,
        extraIncome,
        netExchangeAdjustment,
        savingsSeparated,
        obligationsPaid,
        obligationsPending,
        creditCardsCycleTotal,
        dailyCashDebitExpenses,
      },
    };
  }

  async getDashboard(cycleId?: string): Promise<DashboardResponseDto> {
    const activeCycle = cycleId
      ? await this.cycleRepo.findById(cycleId)
      : await this.cycleRepo.findOpen();

    if (cycleId && !activeCycle) {
      throw new NotFoundException(`Ciclo "${cycleId}" no encontrado.`);
    }

    const referenceDate = todayIsoDate();
    const period = activeCycle?.period ?? currentPeriod();

    const [
      allAccounts,
      savingsRules,
      rawObligations,
      allocations,
      cycleTransactions,
      recentTransactions,
      cardsSummary,
    ] = await Promise.all([
      this.accountRepo.findAll(false),
      this.savingsRuleRepo.findAll(true),
      activeCycle
        ? this.obligationRepo.findByCycleId(activeCycle.id)
        : Promise.resolve([]),
      activeCycle
        ? this.savingsAllocationRepo.findByCycleId(activeCycle.id)
        : Promise.resolve([] as SavingsAllocationEntity[]),
      activeCycle
        ? this.txRepo.findAll({ payCycleId: activeCycle.id })
        : Promise.resolve([] as TransactionEntity[]),
      this.txRepo.findAll({
        payCycleId: activeCycle?.id,
        limit: 20,
      }),
      this.creditCardsService.getPeriodSummary(period),
    ]);

    const activeAccounts = allAccounts
      .filter((a) => a.isActive)
      .map((a) => this.accountsService.toResponseDto(a));
    const accountTypeById = new Map<string, AccountType>(
      allAccounts.map((a) => [a.id, a.type]),
    );
    const accountById = new Map(allAccounts.map((a) => [a.id, a]));

    const obligations: ObligationViewDto[] = rawObligations.map((ob) => {
      const daysUntilDue = daysBetweenIsoDates(referenceDate, ob.dueDate);
      let urgency: 'OK' | 'DUE_SOON' | 'OVERDUE' = 'OK';
      if (ob.status === ObligationStatus.PENDING) {
        if (daysUntilDue < 0) {
          urgency = 'OVERDUE';
        } else if (daysUntilDue <= 5) {
          urgency = 'DUE_SOON';
        }
      }
      return {
        ...ob,
        urgency,
        daysUntilDue,
      };
    });

    const cardsTotalArs = roundMoney(
      cardsSummary.cards.reduce((sum, c) => sum + c.effectiveArs, 0),
    );
    const cardsTotalUsd = roundMoney(
      cardsSummary.cards.reduce((sum, c) => sum + c.effectiveUsd, 0),
    );

    const metricsArs = this.buildCurrencyMetrics(
      Currency.ARS,
      activeCycle,
      activeAccounts,
      accountTypeById,
      obligations,
      cycleTransactions,
      cardsTotalArs,
    );
    const metricsUsd = this.buildCurrencyMetrics(
      Currency.USD,
      activeCycle,
      activeAccounts,
      accountTypeById,
      obligations,
      cycleTransactions,
      cardsTotalUsd,
    );

    const savingsRulesStatus: SavingsRuleStatusDto[] = savingsRules.map(
      (rule) => {
        const baseSalary = activeCycle
          ? rule.currency === Currency.ARS
            ? activeCycle.salaryAmountArs
            : activeCycle.salaryAmountUsd
          : 0;
        const suggestedAmount =
          rule.mode === SavingsRuleMode.FIXED
            ? roundMoney(rule.value)
            : roundMoney((baseSalary * rule.value) / 100);
        const ruleAllocations = allocations.filter(
          (a) => a.savingsRuleId === rule.id,
        );
        const allocatedInCycle = roundMoney(
          ruleAllocations.reduce((sum, a) => sum + a.amount, 0),
        );
        const allocatedTargetAmountInCycle = roundMoney(
          ruleAllocations.reduce((sum, a) => sum + a.targetAmount, 0),
        );
        const remainingToAllocate = roundMoney(
          Math.max(0, suggestedAmount - allocatedInCycle),
        );
        const targetAcc = accountById.get(rule.targetSavingsAccountId);
        const targetCurrency =
          targetAcc?.currency ?? rule.targetCurrency ?? rule.currency;
        return {
          id: rule.id,
          name: rule.name,
          currency: rule.currency,
          targetCurrency,
          requiresExchange: rule.currency !== targetCurrency,
          targetAccountName: targetAcc?.name ?? 'Ahorro',
          mode: rule.mode,
          value: rule.value,
          sourceAccountId: rule.sourceAccountId,
          targetSavingsAccountId: rule.targetSavingsAccountId,
          suggestedAmount,
          allocatedInCycle,
          allocatedTargetAmountInCycle,
          remainingToAllocate,
          isCompleted: suggestedAmount > 0 && remainingToAllocate === 0,
        };
      },
    );

    const alerts: DashboardAlertDto[] = [];
    for (const ob of obligations) {
      if (ob.status !== ObligationStatus.PENDING) {
        continue;
      }
      if (ob.urgency === 'OVERDUE' || ob.urgency === 'DUE_SOON') {
        alerts.push({
          severity: ob.urgency,
          kind: 'OBLIGATION',
          title: ob.description,
          currency: ob.currency,
          amount: ob.estimatedAmount,
          dueDate: ob.dueDate,
        });
      }
    }

    for (const card of cardsSummary.cards) {
      const daysUntilDue = daysBetweenIsoDates(referenceDate, card.dueDate);
      if (daysUntilDue > 5) {
        continue;
      }
      const severity = daysUntilDue < 0 ? 'OVERDUE' : 'DUE_SOON';
      if (card.unpaidArs > 0) {
        alerts.push({
          severity,
          kind: 'CREDIT_CARD',
          title: `Resumen ${card.cardName} (${card.maskedCard})`,
          currency: Currency.ARS,
          amount: card.unpaidArs,
          dueDate: card.dueDate,
        });
      }
      if (card.unpaidUsd > 0) {
        alerts.push({
          severity,
          kind: 'CREDIT_CARD',
          title: `Resumen ${card.cardName} (${card.maskedCard})`,
          currency: Currency.USD,
          amount: card.unpaidUsd,
          dueDate: card.dueDate,
        });
      }
    }

    if (activeCycle) {
      for (const rule of savingsRulesStatus) {
        if (rule.remainingToAllocate > 0) {
          alerts.push({
            severity: 'SAVINGS_PENDING',
            kind: 'SAVINGS',
            title: `Separar ahorro: ${rule.name}`,
            currency: rule.currency,
            amount: rule.remainingToAllocate,
            dueDate: null,
          });
        }
      }
    }

    return {
      referenceDate,
      period,
      activeCycle,
      currencies: {
        ARS: metricsArs,
        USD: metricsUsd,
      },
      accounts: activeAccounts,
      obligations,
      creditCardSummaries: cardsSummary.cards,
      savingsRulesStatus,
      alerts,
      recentTransactions,
    };
  }
}
