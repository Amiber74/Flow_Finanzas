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
  AccountType,
  Currency,
  CycleCloseAction,
  CycleObligationEntity,
  ObligationStatus,
  PayCycleEntity,
  PayCycleStatus,
  TransactionType,
} from '../common/domain/finance.types';
import {
  computeDueDateForPeriod,
  parseDateParts,
  parsePeriodParts,
  roundMoney,
  todayIsoDate,
} from '../common/domain/money-date.utils';
import { CreditCardsService } from '../credit-cards/credit-cards.service';
import {
  IRecurringExpenseRepository,
  RECURRING_EXPENSE_REPOSITORY,
} from '../recurring-expenses/interfaces/recurring-expense-repository.interface';
import {
  ITransactionRepository,
  TRANSACTION_REPOSITORY,
} from '../transactions/interfaces/transaction-repository.interface';
import {
  ClosePayCycleDto,
  ClosePreviewResponseDto,
  CreateCycleObligationDto,
  CreatePayCycleDto,
  CycleObligationResponseDto,
  ExtraIncomeDto,
  PayCycleDetailResponseDto,
  PayCycleResponseDto,
  PayObligationDto,
  UpdatePayCycleDto,
} from './dto/pay-cycle.dto';
import {
  CYCLE_OBLIGATION_REPOSITORY,
  ICycleObligationRepository,
} from './interfaces/cycle-obligation-repository.interface';
import {
  IPayCycleRepository,
  PAY_CYCLE_REPOSITORY,
} from './interfaces/pay-cycle-repository.interface';

@Injectable()
export class PayCyclesService {
  constructor(
    @Inject(PAY_CYCLE_REPOSITORY)
    private readonly cycleRepo: IPayCycleRepository,
    @Inject(CYCLE_OBLIGATION_REPOSITORY)
    private readonly obligationRepo: ICycleObligationRepository,
    @Inject(RECURRING_EXPENSE_REPOSITORY)
    private readonly recurringRepo: IRecurringExpenseRepository,
    @Inject(ACCOUNT_REPOSITORY)
    private readonly accountRepo: IAccountRepository,
    @Inject(TRANSACTION_REPOSITORY)
    private readonly txRepo: ITransactionRepository,
    private readonly creditCardsService: CreditCardsService,
  ) {}

  private async validateOperatingSalaryAccount(
    accountId: string | undefined,
    currency: Currency,
    amount: number,
  ): Promise<string | null> {
    if (amount <= 0) {
      return null;
    }
    if (!accountId) {
      throw new BadRequestException(
        `Debes especificar la cuenta destino para el sueldo en ${currency}.`,
      );
    }
    const account = await this.accountRepo.findById(accountId);
    if (!account || !account.isActive) {
      throw new NotFoundException(
        `Cuenta sueldo "${accountId}" no encontrada o inactiva.`,
      );
    }
    if (account.currency !== currency) {
      throw new BadRequestException(
        `La cuenta "${account.name}" es en ${account.currency}, no en ${currency}.`,
      );
    }
    if (account.type === AccountType.SAVINGS) {
      throw new BadRequestException(
        `La cuenta sueldo "${account.name}" debe ser operativa (Banco, Billetera o Efectivo), no de Ahorro.`,
      );
    }
    return account.id;
  }

  private async cloneMissingObligations(
    cycle: PayCycleEntity,
  ): Promise<CycleObligationEntity[]> {
    const [templates, existing] = await Promise.all([
      this.recurringRepo.findAll(true),
      this.obligationRepo.findByCycleId(cycle.id),
    ]);

    const existingTemplateIds = new Set(
      existing
        .map((o) => o.recurringExpenseId)
        .filter((id): id is string => Boolean(id)),
    );

    const toCreate = templates
      .filter((tpl) => !existingTemplateIds.has(tpl.id))
      .map((tpl) => ({
        payCycleId: cycle.id,
        recurringExpenseId: tpl.id,
        description: tpl.description,
        category: tpl.category,
        currency: tpl.currency,
        estimatedAmount: roundMoney(tpl.estimatedAmount),
        paidAmount: null,
        dueDay: tpl.dueDay,
        dueDate: computeDueDateForPeriod(cycle.period, tpl.dueDay),
        status: ObligationStatus.PENDING,
        paymentAccountId: tpl.defaultAccountId,
        transactionId: null,
        paidAt: null,
      }));

    if (toCreate.length > 0) {
      await this.obligationRepo.createMany(toCreate);
    }

    return this.obligationRepo.findByCycleId(cycle.id);
  }

  async findAll(): Promise<PayCycleResponseDto[]> {
    return this.cycleRepo.findAll();
  }

  async findActive(): Promise<PayCycleDetailResponseDto | null> {
    const open = await this.cycleRepo.findOpen();
    if (!open) {
      return null;
    }
    const obligations = await this.obligationRepo.findByCycleId(open.id);
    return { cycle: open, obligations };
  }

  async findOne(id: string): Promise<PayCycleDetailResponseDto> {
    const cycle = await this.cycleRepo.findById(id);
    if (!cycle) {
      throw new NotFoundException(`Ciclo "${id}" no encontrado.`);
    }
    const obligations = await this.obligationRepo.findByCycleId(cycle.id);
    return { cycle, obligations };
  }

  async create(dto: CreatePayCycleDto): Promise<PayCycleDetailResponseDto> {
    try {
      parsePeriodParts(dto.period);
      if (dto.startDate) {
        parseDateParts(dto.startDate);
      }
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Período o fecha inválida.',
      );
    }

    const openCycle = await this.cycleRepo.findOpen();
    if (openCycle) {
      throw new ConflictException(
        `Ya existe un ciclo activo abierto (${openCycle.period}). Ciérralo antes de iniciar uno nuevo.`,
      );
    }

    const existingPeriod = await this.cycleRepo.findByPeriod(dto.period);
    if (existingPeriod) {
      throw new ConflictException(
        `Ya existe un ciclo registrado para el período ${dto.period}.`,
      );
    }

    const salaryArs = roundMoney(dto.salaryAmountArs ?? 0);
    const salaryUsd = roundMoney(dto.salaryAmountUsd ?? 0);
    if (salaryArs <= 0 && salaryUsd <= 0) {
      throw new BadRequestException(
        'Debes registrar un monto de sueldo positivo en ARS y/o USD para iniciar el ciclo.',
      );
    }

    const salaryAccountIdArs = await this.validateOperatingSalaryAccount(
      dto.salaryAccountIdArs,
      Currency.ARS,
      salaryArs,
    );
    const salaryAccountIdUsd = await this.validateOperatingSalaryAccount(
      dto.salaryAccountIdUsd,
      Currency.USD,
      salaryUsd,
    );

    const accounts = await this.accountRepo.findAll(true);
    const initialRolloverArs = roundMoney(
      accounts
        .filter(
          (a) =>
            a.currency === Currency.ARS && a.type !== AccountType.SAVINGS,
        )
        .reduce((sum, a) => sum + a.balance, 0),
    );
    const initialRolloverUsd = roundMoney(
      accounts
        .filter(
          (a) =>
            a.currency === Currency.USD && a.type !== AccountType.SAVINGS,
        )
        .reduce((sum, a) => sum + a.balance, 0),
    );

    const startDate = dto.startDate ?? todayIsoDate();

    if (salaryArs > 0 && salaryAccountIdArs) {
      await this.accountRepo.adjustBalance(salaryAccountIdArs, salaryArs);
    }
    if (salaryUsd > 0 && salaryAccountIdUsd) {
      await this.accountRepo.adjustBalance(salaryAccountIdUsd, salaryUsd);
    }

    const cycle = await this.cycleRepo.create({
      period: dto.period,
      status: PayCycleStatus.OPEN,
      startDate,
      closedAt: null,
      initialRolloverArs,
      initialRolloverUsd,
      salaryAmountArs: salaryArs,
      salaryAmountUsd: salaryUsd,
      salaryAccountIdArs,
      salaryAccountIdUsd,
      closeAction: null,
      closingRolloverArs: null,
      closingRolloverUsd: null,
      sweptToSavingsArs: null,
      sweptToSavingsUsd: null,
      sweepTargetAccountIdArs: null,
      sweepTargetAccountIdUsd: null,
    });

    const salaryTxs = [];
    if (salaryArs > 0 && salaryAccountIdArs) {
      salaryTxs.push({
        payCycleId: cycle.id,
        type: TransactionType.PRIMARY_SALARY,
        currency: Currency.ARS,
        amount: salaryArs,
        description: `Sueldo Ciclo ${cycle.period} (ARS)`,
        category: 'Sueldo',
        fromAccountId: null,
        toAccountId: salaryAccountIdArs,
        creditCardId: null,
        installmentPlanId: null,
        exchangeRate: null,
        exchangeGroupId: null,
        occurredAt: startDate,
      });
    }
    if (salaryUsd > 0 && salaryAccountIdUsd) {
      salaryTxs.push({
        payCycleId: cycle.id,
        type: TransactionType.PRIMARY_SALARY,
        currency: Currency.USD,
        amount: salaryUsd,
        description: `Sueldo Ciclo ${cycle.period} (USD)`,
        category: 'Sueldo',
        fromAccountId: null,
        toAccountId: salaryAccountIdUsd,
        creditCardId: null,
        installmentPlanId: null,
        exchangeRate: null,
        exchangeGroupId: null,
        occurredAt: startDate,
      });
    }
    if (salaryTxs.length > 0) {
      await this.txRepo.createMany(salaryTxs);
    }

    const obligations = await this.cloneMissingObligations(cycle);
    return { cycle, obligations };
  }

  async update(
    id: string,
    dto: UpdatePayCycleDto,
  ): Promise<PayCycleDetailResponseDto> {
    const cycle = await this.cycleRepo.findById(id);
    if (!cycle) {
      throw new NotFoundException(`Ciclo "${id}" no encontrado.`);
    }
    if (cycle.status !== PayCycleStatus.OPEN) {
      throw new ConflictException('No se puede modificar un ciclo cerrado.');
    }

    const patch: Partial<PayCycleEntity> = {};
    const today = todayIsoDate();

    if (dto.salaryAmountArs !== undefined) {
      const nextArs = roundMoney(dto.salaryAmountArs);
      const delta = roundMoney(nextArs - cycle.salaryAmountArs);
      const targetAccountId =
        dto.salaryAccountIdArs ?? cycle.salaryAccountIdArs ?? undefined;
      if (delta !== 0) {
        const validAccountId = await this.validateOperatingSalaryAccount(
          targetAccountId,
          Currency.ARS,
          Math.abs(delta),
        );
        await this.accountRepo.adjustBalance(validAccountId!, delta);
        await this.txRepo.create({
          payCycleId: cycle.id,
          type: TransactionType.PRIMARY_SALARY,
          currency: Currency.ARS,
          amount: delta,
          description: `Ajuste sueldo Ciclo ${cycle.period} (ARS)`,
          category: 'Sueldo',
          fromAccountId: null,
          toAccountId: validAccountId!,
          creditCardId: null,
          installmentPlanId: null,
          exchangeRate: null,
          exchangeGroupId: null,
          occurredAt: today,
        });
        patch.salaryAccountIdArs = validAccountId;
      }
      patch.salaryAmountArs = nextArs;
    }

    if (dto.salaryAmountUsd !== undefined) {
      const nextUsd = roundMoney(dto.salaryAmountUsd);
      const delta = roundMoney(nextUsd - cycle.salaryAmountUsd);
      const targetAccountId =
        dto.salaryAccountIdUsd ?? cycle.salaryAccountIdUsd ?? undefined;
      if (delta !== 0) {
        const validAccountId = await this.validateOperatingSalaryAccount(
          targetAccountId,
          Currency.USD,
          Math.abs(delta),
        );
        await this.accountRepo.adjustBalance(validAccountId!, delta);
        await this.txRepo.create({
          payCycleId: cycle.id,
          type: TransactionType.PRIMARY_SALARY,
          currency: Currency.USD,
          amount: delta,
          description: `Ajuste sueldo Ciclo ${cycle.period} (USD)`,
          category: 'Sueldo',
          fromAccountId: null,
          toAccountId: validAccountId!,
          creditCardId: null,
          installmentPlanId: null,
          exchangeRate: null,
          exchangeGroupId: null,
          occurredAt: today,
        });
        patch.salaryAccountIdUsd = validAccountId;
      }
      patch.salaryAmountUsd = nextUsd;
    }

    const updated =
      Object.keys(patch).length > 0
        ? (await this.cycleRepo.update(cycle.id, patch))!
        : cycle;

    const obligations = await this.cloneMissingObligations(updated);
    return { cycle: updated, obligations };
  }

  async syncObligations(id: string): Promise<PayCycleDetailResponseDto> {
    const cycle = await this.cycleRepo.findById(id);
    if (!cycle) {
      throw new NotFoundException(`Ciclo "${id}" no encontrado.`);
    }
    if (cycle.status !== PayCycleStatus.OPEN) {
      throw new ConflictException(
        'No se pueden sincronizar obligaciones en un ciclo cerrado.',
      );
    }
    const obligations = await this.cloneMissingObligations(cycle);
    return { cycle, obligations };
  }

  async addExtraIncome(id: string, dto: ExtraIncomeDto) {
    const cycle = await this.cycleRepo.findById(id);
    if (!cycle) {
      throw new NotFoundException(`Ciclo "${id}" no encontrado.`);
    }
    if (cycle.status !== PayCycleStatus.OPEN) {
      throw new ConflictException(
        'No se pueden registrar ingresos extras en un ciclo cerrado.',
      );
    }

    const account = await this.accountRepo.findById(dto.accountId);
    if (!account || !account.isActive) {
      throw new NotFoundException(
        `Cuenta "${dto.accountId}" no encontrada o inactiva.`,
      );
    }

    const occurredAt = dto.occurredAt ?? todayIsoDate();
    parseDateParts(occurredAt);
    const amount = roundMoney(dto.amount);

    const updatedAccount = await this.accountRepo.adjustBalance(
      account.id,
      amount,
    );
    const tx = await this.txRepo.create({
      payCycleId: cycle.id,
      type: TransactionType.EXTRA_INCOME,
      currency: account.currency,
      amount,
      description: dto.description.trim(),
      category: dto.category?.trim() || 'Ingreso Extra',
      fromAccountId: null,
      toAccountId: account.id,
      creditCardId: null,
      installmentPlanId: null,
      exchangeRate: null,
      exchangeGroupId: null,
      occurredAt,
    });

    return { transaction: tx, accountBalance: updatedAccount.balance };
  }

  async addAdHocObligation(
    cycleId: string,
    dto: CreateCycleObligationDto,
  ): Promise<CycleObligationResponseDto> {
    const cycle = await this.cycleRepo.findById(cycleId);
    if (!cycle) {
      throw new NotFoundException(`Ciclo "${cycleId}" no encontrado.`);
    }
    if (cycle.status !== PayCycleStatus.OPEN) {
      throw new ConflictException(
        'No se pueden agregar obligaciones en un ciclo cerrado.',
      );
    }

    return this.obligationRepo.create({
      payCycleId: cycle.id,
      recurringExpenseId: null,
      description: dto.description.trim(),
      category: dto.category.trim(),
      currency: dto.currency,
      estimatedAmount: roundMoney(dto.estimatedAmount),
      paidAmount: null,
      dueDay: dto.dueDay,
      dueDate: computeDueDateForPeriod(cycle.period, dto.dueDay),
      status: ObligationStatus.PENDING,
      paymentAccountId: null,
      transactionId: null,
      paidAt: null,
    });
  }

  async payObligation(
    cycleId: string,
    obligationId: string,
    dto: PayObligationDto,
  ): Promise<CycleObligationResponseDto> {
    const cycle = await this.cycleRepo.findById(cycleId);
    if (!cycle) {
      throw new NotFoundException(`Ciclo "${cycleId}" no encontrado.`);
    }
    if (cycle.status !== PayCycleStatus.OPEN) {
      throw new ConflictException(
        'No se pueden pagar obligaciones en un ciclo cerrado.',
      );
    }

    const obligation = await this.obligationRepo.findById(obligationId);
    if (!obligation || obligation.payCycleId !== cycle.id) {
      throw new NotFoundException(
        `Obligación "${obligationId}" no encontrada en el ciclo.`,
      );
    }
    if (obligation.status === ObligationStatus.PAID) {
      throw new ConflictException(
        `La obligación "${obligation.description}" ya está pagada.`,
      );
    }

    const account = await this.accountRepo.findById(dto.accountId);
    if (!account || !account.isActive) {
      throw new NotFoundException(
        `Cuenta "${dto.accountId}" no encontrada o inactiva.`,
      );
    }
    if (account.currency !== obligation.currency) {
      throw new BadRequestException(
        `La cuenta "${account.name}" es en ${account.currency} y la obligación es en ${obligation.currency}.`,
      );
    }

    const paidAmount = roundMoney(dto.paidAmount ?? obligation.estimatedAmount);
    const paidAt = dto.paidAt ?? todayIsoDate();
    parseDateParts(paidAt);

    await this.accountRepo.adjustBalance(account.id, -paidAmount);

    const tx = await this.txRepo.create({
      payCycleId: cycle.id,
      type: TransactionType.OBLIGATION_PAYMENT,
      currency: obligation.currency,
      amount: paidAmount,
      description: `Pago: ${obligation.description}`,
      category: obligation.category,
      fromAccountId: account.id,
      toAccountId: null,
      creditCardId: null,
      installmentPlanId: null,
      exchangeRate: null,
      exchangeGroupId: null,
      occurredAt: paidAt,
    });

    const updated = await this.obligationRepo.update(obligation.id, {
      status: ObligationStatus.PAID,
      paidAmount,
      paymentAccountId: account.id,
      transactionId: tx.id,
      paidAt,
    });

    return updated!;
  }

  async unpayObligation(
    cycleId: string,
    obligationId: string,
  ): Promise<CycleObligationResponseDto> {
    const cycle = await this.cycleRepo.findById(cycleId);
    if (!cycle) {
      throw new NotFoundException(`Ciclo "${cycleId}" no encontrado.`);
    }
    if (cycle.status !== PayCycleStatus.OPEN) {
      throw new ConflictException(
        'No se pueden revertir pagos en un ciclo cerrado.',
      );
    }

    const obligation = await this.obligationRepo.findById(obligationId);
    if (!obligation || obligation.payCycleId !== cycle.id) {
      throw new NotFoundException(
        `Obligación "${obligationId}" no encontrada en el ciclo.`,
      );
    }
    if (obligation.status !== ObligationStatus.PAID) {
      throw new ConflictException(
        `La obligación "${obligation.description}" no está pagada.`,
      );
    }

    if (obligation.paymentAccountId && obligation.paidAmount) {
      await this.accountRepo.adjustBalance(
        obligation.paymentAccountId,
        obligation.paidAmount,
        false,
      );
    }
    if (obligation.transactionId) {
      await this.txRepo.deleteById(obligation.transactionId);
    }

    const updated = await this.obligationRepo.update(obligation.id, {
      status: ObligationStatus.PENDING,
      paidAmount: null,
      paymentAccountId: null,
      transactionId: null,
      paidAt: null,
    });

    return updated!;
  }

  async deleteObligation(
    cycleId: string,
    obligationId: string,
  ): Promise<{ deletedId: string }> {
    const cycle = await this.cycleRepo.findById(cycleId);
    if (!cycle || cycle.status !== PayCycleStatus.OPEN) {
      throw new ConflictException(
        'Solo se pueden eliminar obligaciones de un ciclo abierto.',
      );
    }
    const obligation = await this.obligationRepo.findById(obligationId);
    if (!obligation || obligation.payCycleId !== cycle.id) {
      throw new NotFoundException(`Obligación "${obligationId}" no encontrada.`);
    }
    if (obligation.status === ObligationStatus.PAID) {
      throw new ConflictException(
        'Revierte el pago de la obligación antes de eliminarla.',
      );
    }
    await this.obligationRepo.deleteById(obligation.id);
    return { deletedId: obligation.id };
  }

  async getClosePreview(id: string): Promise<ClosePreviewResponseDto> {
    const cycle = await this.cycleRepo.findById(id);
    if (!cycle) {
      throw new NotFoundException(`Ciclo "${id}" no encontrado.`);
    }

    const [accounts, obligations, cardsSummary] = await Promise.all([
      this.accountRepo.findAll(true),
      this.obligationRepo.findByCycleId(cycle.id),
      this.creditCardsService.getPeriodSummary(cycle.period),
    ]);

    const operatingBalanceArs = roundMoney(
      accounts
        .filter(
          (a) =>
            a.currency === Currency.ARS && a.type !== AccountType.SAVINGS,
        )
        .reduce((sum, a) => sum + a.balance, 0),
    );
    const operatingBalanceUsd = roundMoney(
      accounts
        .filter(
          (a) =>
            a.currency === Currency.USD && a.type !== AccountType.SAVINGS,
        )
        .reduce((sum, a) => sum + a.balance, 0),
    );

    const pending = obligations.filter(
      (o) => o.status === ObligationStatus.PENDING,
    );
    const pendingObligationsArs = roundMoney(
      pending
        .filter((o) => o.currency === Currency.ARS)
        .reduce((sum, o) => sum + o.estimatedAmount, 0),
    );
    const pendingObligationsUsd = roundMoney(
      pending
        .filter((o) => o.currency === Currency.USD)
        .reduce((sum, o) => sum + o.estimatedAmount, 0),
    );

    const unpaidCardsArs = roundMoney(
      cardsSummary.cards.reduce((sum, c) => sum + c.unpaidArs, 0),
    );
    const unpaidCardsUsd = roundMoney(
      cardsSummary.cards.reduce((sum, c) => sum + c.unpaidUsd, 0),
    );

    return {
      cycleId: cycle.id,
      period: cycle.period,
      operatingBalanceArs,
      operatingBalanceUsd,
      pendingObligationsCount: pending.length,
      pendingObligationsArs,
      pendingObligationsUsd,
      unpaidCardsArs,
      unpaidCardsUsd,
    };
  }

  async closeCycle(
    id: string,
    dto: ClosePayCycleDto,
  ): Promise<PayCycleResponseDto> {
    const cycle = await this.cycleRepo.findById(id);
    if (!cycle) {
      throw new NotFoundException(`Ciclo "${id}" no encontrado.`);
    }
    if (cycle.status !== PayCycleStatus.OPEN) {
      throw new ConflictException(`El ciclo "${cycle.period}" ya está cerrado.`);
    }

    const closedAt = dto.closedAt ?? todayIsoDate();
    parseDateParts(closedAt);

    const accounts = await this.accountRepo.findAll(true);
    const remainingArs = roundMoney(
      accounts
        .filter(
          (a) =>
            a.currency === Currency.ARS && a.type !== AccountType.SAVINGS,
        )
        .reduce((sum, a) => sum + a.balance, 0),
    );
    const remainingUsd = roundMoney(
      accounts
        .filter(
          (a) =>
            a.currency === Currency.USD && a.type !== AccountType.SAVINGS,
        )
        .reduce((sum, a) => sum + a.balance, 0),
    );

    if (dto.closeAction === CycleCloseAction.ROLLOVER) {
      const updated = await this.cycleRepo.update(cycle.id, {
        status: PayCycleStatus.CLOSED,
        closedAt,
        closeAction: CycleCloseAction.ROLLOVER,
        closingRolloverArs: remainingArs,
        closingRolloverUsd: remainingUsd,
        sweptToSavingsArs: 0,
        sweptToSavingsUsd: 0,
        sweepTargetAccountIdArs: null,
        sweepTargetAccountIdUsd: null,
      });
      return updated!;
    }

    // SWEEP_TO_SAVINGS
    if (remainingArs > 0 && !dto.sweepTargetAccountIdArs) {
      throw new BadRequestException(
        'Debes seleccionar una cuenta SAVINGS en ARS para enviar el remanente.',
      );
    }
    if (remainingUsd > 0 && !dto.sweepTargetAccountIdUsd) {
      throw new BadRequestException(
        'Debes seleccionar una cuenta SAVINGS en USD para enviar el remanente.',
      );
    }

    let sweptArs = 0;
    let sweptUsd = 0;
    const sweepTxs = [];

    if (remainingArs > 0 && dto.sweepTargetAccountIdArs) {
      const resArs = await this.accountRepo.sweepOperatingToSavings(
        Currency.ARS,
        dto.sweepTargetAccountIdArs,
      );
      sweptArs = resArs.totalSwept;
      for (const item of resArs.sweptItems) {
        sweepTxs.push({
          payCycleId: cycle.id,
          type: TransactionType.CYCLE_SWEEP_TO_SAVINGS,
          currency: Currency.ARS,
          amount: item.amount,
          description: `Cierre ciclo ${cycle.period}: sobrante ${item.accountName} → Ahorro`,
          category: 'Ahorro',
          fromAccountId: item.accountId,
          toAccountId: dto.sweepTargetAccountIdArs,
          creditCardId: null,
          installmentPlanId: null,
          exchangeRate: null,
          exchangeGroupId: null,
          occurredAt: closedAt,
        });
      }
    }

    if (remainingUsd > 0 && dto.sweepTargetAccountIdUsd) {
      const resUsd = await this.accountRepo.sweepOperatingToSavings(
        Currency.USD,
        dto.sweepTargetAccountIdUsd,
      );
      sweptUsd = resUsd.totalSwept;
      for (const item of resUsd.sweptItems) {
        sweepTxs.push({
          payCycleId: cycle.id,
          type: TransactionType.CYCLE_SWEEP_TO_SAVINGS,
          currency: Currency.USD,
          amount: item.amount,
          description: `Cierre ciclo ${cycle.period}: sobrante ${item.accountName} → Ahorro`,
          category: 'Ahorro',
          fromAccountId: item.accountId,
          toAccountId: dto.sweepTargetAccountIdUsd,
          creditCardId: null,
          installmentPlanId: null,
          exchangeRate: null,
          exchangeGroupId: null,
          occurredAt: closedAt,
        });
      }
    }

    if (sweepTxs.length > 0) {
      await this.txRepo.createMany(sweepTxs);
    }

    const updated = await this.cycleRepo.update(cycle.id, {
      status: PayCycleStatus.CLOSED,
      closedAt,
      closeAction: CycleCloseAction.SWEEP_TO_SAVINGS,
      closingRolloverArs: 0,
      closingRolloverUsd: 0,
      sweptToSavingsArs: sweptArs,
      sweptToSavingsUsd: sweptUsd,
      sweepTargetAccountIdArs: dto.sweepTargetAccountIdArs ?? null,
      sweepTargetAccountIdUsd: dto.sweepTargetAccountIdUsd ?? null,
    });

    return updated!;
  }
}
