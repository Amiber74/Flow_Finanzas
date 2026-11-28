import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ACCOUNT_REPOSITORY,
  IAccountRepository,
} from '../accounts/interfaces/account-repository.interface';
import {
  PlanType,
  PayCycleStatus,
  TransactionEntity,
  TransactionType,
} from '../common/domain/finance.types';
import {
  computeFirstBillingPeriod,
  parseDateParts,
  parsePeriodParts,
  roundMoney,
  todayIsoDate,
} from '../common/domain/money-date.utils';
import {
  CREDIT_CARD_REPOSITORY,
  ICreditCardRepository,
} from '../credit-cards/interfaces/credit-card-repository.interface';
import {
  IInstallmentPlanRepository,
  INSTALLMENT_PLAN_REPOSITORY,
} from '../credit-cards/interfaces/installment-plan-repository.interface';
import {
  IPayCycleRepository,
  PAY_CYCLE_REPOSITORY,
} from '../pay-cycles/interfaces/pay-cycle-repository.interface';
import {
  CreateDailyExpenseDto,
  DailyExpensePaymentMethod,
  DailyExpenseResultDto,
  TransactionQueryDto,
  TransactionResponseDto,
} from './dto/transaction.dto';
import {
  ITransactionRepository,
  TRANSACTION_REPOSITORY,
} from './interfaces/transaction-repository.interface';

@Injectable()
export class TransactionsService {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly txRepo: ITransactionRepository,
    @Inject(ACCOUNT_REPOSITORY)
    private readonly accountRepo: IAccountRepository,
    @Inject(CREDIT_CARD_REPOSITORY)
    private readonly cardRepo: ICreditCardRepository,
    @Inject(INSTALLMENT_PLAN_REPOSITORY)
    private readonly planRepo: IInstallmentPlanRepository,
    @Inject(PAY_CYCLE_REPOSITORY)
    private readonly payCycleRepo: IPayCycleRepository,
  ) {}

  async findAll(query: TransactionQueryDto): Promise<TransactionResponseDto[]> {
    return this.txRepo.findAll({
      payCycleId: query.payCycleId,
      currency: query.currency,
      type: query.type,
      accountId: query.accountId,
      limit: query.limit,
    });
  }

  async createDailyExpense(
    dto: CreateDailyExpenseDto,
  ): Promise<DailyExpenseResultDto> {
    const amount = roundMoney(dto.amount);
    const occurredAt = dto.occurredAt ?? todayIsoDate();
    try {
      parseDateParts(occurredAt);
      if (dto.firstBillingPeriodOverride) {
        parsePeriodParts(dto.firstBillingPeriodOverride);
      }
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Fecha o período inválido.',
      );
    }

    const description =
      dto.description?.trim() || `${dto.category.trim()} (Gasto diario)`;

    if (dto.paymentMethod === DailyExpensePaymentMethod.ACCOUNT) {
      if (!dto.accountId) {
        throw new BadRequestException(
          'Debes indicar accountId cuando el medio de pago es ACCOUNT.',
        );
      }
      const account = await this.accountRepo.findById(dto.accountId);
      if (!account || !account.isActive) {
        throw new NotFoundException(
          `Cuenta "${dto.accountId}" no encontrada o inactiva.`,
        );
      }
      if (account.currency !== dto.currency) {
        throw new BadRequestException(
          `La cuenta "${account.name}" es en ${account.currency} y el gasto está en ${dto.currency}.`,
        );
      }

      const updatedAccount = await this.accountRepo.adjustBalance(
        account.id,
        -amount,
      );
      const openCycle = await this.payCycleRepo.findOpen();
      const tx = await this.txRepo.create({
        payCycleId: openCycle?.id ?? null,
        type: TransactionType.DAILY_EXPENSE,
        currency: dto.currency,
        amount,
        description,
        category: dto.category.trim(),
        fromAccountId: account.id,
        toAccountId: null,
        creditCardId: null,
        installmentPlanId: null,
        exchangeRate: null,
        exchangeGroupId: null,
        occurredAt,
      });

      return {
        kind: DailyExpensePaymentMethod.ACCOUNT,
        transaction: tx,
        installmentPlanId: null,
        firstBillingPeriod: null,
        accountBalance: updatedAccount.balance,
      };
    }

    if (!dto.creditCardId) {
      throw new BadRequestException(
        'Debes indicar creditCardId cuando el medio de pago es CREDIT_CARD.',
      );
    }
    const card = await this.cardRepo.findById(dto.creditCardId);
    if (!card || !card.isActive) {
      throw new NotFoundException(
        `Tarjeta "${dto.creditCardId}" no encontrada o inactiva.`,
      );
    }

    const firstBillingPeriod = computeFirstBillingPeriod(
      occurredAt,
      card.closingDay,
      dto.firstBillingPeriodOverride ?? null,
    );

    const plan = await this.planRepo.create({
      creditCardId: card.id,
      planType: PlanType.SINGLE_PAYMENT,
      description,
      category: dto.category.trim(),
      currency: dto.currency,
      purchaseDate: occurredAt,
      totalAmount: amount,
      installmentAmount: amount,
      totalInstallments: 1,
      firstBillingPeriod,
      firstBillingPeriodOverride: dto.firstBillingPeriodOverride ?? null,
      endBillingPeriod: null,
      isActive: true,
    });

    return {
      kind: DailyExpensePaymentMethod.CREDIT_CARD,
      transaction: null,
      installmentPlanId: plan.id,
      firstBillingPeriod: plan.firstBillingPeriod,
      accountBalance: null,
    };
  }

  async revertTransaction(id: string): Promise<TransactionEntity> {
    const tx = await this.txRepo.findById(id);
    if (!tx) {
      throw new NotFoundException(`Movimiento "${id}" no encontrado.`);
    }

    if (
      tx.type !== TransactionType.DAILY_EXPENSE &&
      tx.type !== TransactionType.EXTRA_INCOME
    ) {
      throw new ConflictException(
        `Solo se pueden revertir movimientos DAILY_EXPENSE o EXTRA_INCOME desde este endpoint.`,
      );
    }

    if (tx.payCycleId) {
      const cycle = await this.payCycleRepo.findById(tx.payCycleId);
      if (cycle && cycle.status !== PayCycleStatus.OPEN) {
        throw new ConflictException(
          `No se puede revertir un movimiento de un ciclo cerrado (${cycle.period}).`,
        );
      }
    }

    if (tx.type === TransactionType.DAILY_EXPENSE && tx.fromAccountId) {
      await this.accountRepo.adjustBalance(tx.fromAccountId, tx.amount, false);
    } else if (tx.type === TransactionType.EXTRA_INCOME && tx.toAccountId) {
      await this.accountRepo.adjustBalance(tx.toAccountId, -tx.amount, false);
    }

    await this.txRepo.deleteById(tx.id);
    return tx;
  }
}
