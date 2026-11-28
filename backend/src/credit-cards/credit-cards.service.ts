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
  CreditCardEntity,
  Currency,
  InstallmentPlanEntity,
  PlanType,
  TransactionType,
} from '../common/domain/finance.types';
import {
  addMonthsToPeriod,
  computeDueDateForPeriod,
  computeFirstBillingPeriod,
  computeInstallmentAmountForNumber,
  currentPeriod,
  diffMonths,
  parseDateParts,
  parsePeriodParts,
  roundMoney,
  todayIsoDate,
} from '../common/domain/money-date.utils';
import { CryptoService } from '../common/security/crypto.service';
import {
  IPayCycleRepository,
  PAY_CYCLE_REPOSITORY,
} from '../pay-cycles/interfaces/pay-cycle-repository.interface';
import {
  ITransactionRepository,
  TRANSACTION_REPOSITORY,
} from '../transactions/interfaces/transaction-repository.interface';
import {
  CreateCreditCardDto,
  CreateInstallmentPlanDto,
  PayCardStatementDto,
  UpdateCreditCardDto,
  UpdateInstallmentPlanDto,
} from './dto/credit-card.dto';
import {
  BillingPreviewResponseDto,
  CardPeriodSummaryDto,
  CardStatementLineItemDto,
  CardStatementPaymentResponseDto,
  CardsProjectionResponseDto,
  CreditCardResponseDto,
  InstallmentPlanResponseDto,
  PeriodCardsSummaryResponseDto,
  ProjectionMonthDto,
} from './dto/credit-card-response.dto';
import {
  CARD_STATEMENT_PAYMENT_REPOSITORY,
  ICardStatementPaymentRepository,
} from './interfaces/card-statement-payment-repository.interface';
import {
  CREDIT_CARD_REPOSITORY,
  ICreditCardRepository,
} from './interfaces/credit-card-repository.interface';
import {
  IInstallmentPlanRepository,
  INSTALLMENT_PLAN_REPOSITORY,
} from './interfaces/installment-plan-repository.interface';

@Injectable()
export class CreditCardsService {
  constructor(
    @Inject(CREDIT_CARD_REPOSITORY)
    private readonly cardRepo: ICreditCardRepository,
    @Inject(INSTALLMENT_PLAN_REPOSITORY)
    private readonly planRepo: IInstallmentPlanRepository,
    @Inject(CARD_STATEMENT_PAYMENT_REPOSITORY)
    private readonly paymentRepo: ICardStatementPaymentRepository,
    @Inject(ACCOUNT_REPOSITORY)
    private readonly accountRepo: IAccountRepository,
    @Inject(TRANSACTION_REPOSITORY)
    private readonly txRepo: ITransactionRepository,
    @Inject(PAY_CYCLE_REPOSITORY)
    private readonly payCycleRepo: IPayCycleRepository,
    private readonly crypto: CryptoService,
  ) {}

  private formatMaskedCard(lastFourDigits: string): string {
    return this.crypto.maskSensitive(`0000${lastFourDigits}`, 4);
  }

  toCardResponse(card: CreditCardEntity): CreditCardResponseDto {
    return {
      id: card.id,
      name: card.name,
      brand: card.brand,
      maskedCard: this.formatMaskedCard(card.lastFourDigits),
      closingDay: card.closingDay,
      dueDay: card.dueDay,
      creditLimitArs: card.creditLimitArs,
      creditLimitUsd: card.creditLimitUsd,
      isActive: card.isActive,
      createdAt: card.createdAt,
      updatedAt: card.updatedAt,
    };
  }

  toPlanResponse(plan: InstallmentPlanEntity): InstallmentPlanResponseDto {
    return { ...plan };
  }

  async findAllCards(includeArchived = false): Promise<CreditCardResponseDto[]> {
    const cards = await this.cardRepo.findAll(!includeArchived);
    return cards.map((c) => this.toCardResponse(c));
  }

  async findCardById(id: string): Promise<CreditCardResponseDto> {
    const card = await this.cardRepo.findById(id);
    if (!card) {
      throw new NotFoundException(`Tarjeta "${id}" no encontrada.`);
    }
    return this.toCardResponse(card);
  }

  async createCard(dto: CreateCreditCardDto): Promise<CreditCardResponseDto> {
    const created = await this.cardRepo.create({
      name: dto.name.trim(),
      brand: dto.brand,
      lastFourDigits: dto.lastFourDigits,
      closingDay: dto.closingDay,
      dueDay: dto.dueDay,
      creditLimitArs: dto.creditLimitArs ?? null,
      creditLimitUsd: dto.creditLimitUsd ?? null,
      isActive: true,
    });
    return this.toCardResponse(created);
  }

  async updateCard(
    id: string,
    dto: UpdateCreditCardDto,
  ): Promise<CreditCardResponseDto> {
    const existing = await this.cardRepo.findById(id);
    if (!existing) {
      throw new NotFoundException(`Tarjeta "${id}" no encontrada.`);
    }
    if (!existing.isActive) {
      throw new ConflictException('No se puede editar una tarjeta archivada.');
    }
    const updated = await this.cardRepo.update(id, {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.brand !== undefined ? { brand: dto.brand } : {}),
      ...(dto.lastFourDigits !== undefined
        ? { lastFourDigits: dto.lastFourDigits }
        : {}),
      ...(dto.closingDay !== undefined ? { closingDay: dto.closingDay } : {}),
      ...(dto.dueDay !== undefined ? { dueDay: dto.dueDay } : {}),
      ...(dto.creditLimitArs !== undefined
        ? { creditLimitArs: dto.creditLimitArs }
        : {}),
      ...(dto.creditLimitUsd !== undefined
        ? { creditLimitUsd: dto.creditLimitUsd }
        : {}),
    });
    return this.toCardResponse(updated!);
  }

  async archiveCard(id: string): Promise<CreditCardResponseDto> {
    const existing = await this.cardRepo.findById(id);
    if (!existing) {
      throw new NotFoundException(`Tarjeta "${id}" no encontrada.`);
    }
    if (!existing.isActive) {
      return this.toCardResponse(existing);
    }
    const plans = await this.planRepo.findByCreditCardId(id, true);
    const activePeriod =
      (await this.payCycleRepo.findOpen())?.period ?? currentPeriod();
    const hasFutureOrCurrentCommitment = plans.some((plan) => {
      if (plan.planType === PlanType.SUBSCRIPTION) {
        return !plan.endBillingPeriod || plan.endBillingPeriod >= activePeriod;
      }
      const lastPeriod = addMonthsToPeriod(
        plan.firstBillingPeriod,
        plan.totalInstallments - 1,
      );
      return lastPeriod >= activePeriod;
    });
    if (hasFutureOrCurrentCommitment) {
      throw new ConflictException(
        `La tarjeta "${existing.name}" posee cuotas o suscripciones vigentes/futuras y no puede archivarse.`,
      );
    }

    const updated = await this.cardRepo.update(id, { isActive: false });
    return this.toCardResponse(updated!);
  }

  async previewBilling(
    creditCardId: string,
    purchaseDate: string,
    manualOverride?: string,
  ): Promise<BillingPreviewResponseDto> {
    const card = await this.cardRepo.findById(creditCardId);
    if (!card || !card.isActive) {
      throw new NotFoundException(
        `Tarjeta "${creditCardId}" no encontrada o inactiva.`,
      );
    }
    try {
      parseDateParts(purchaseDate);
      if (manualOverride) {
        parsePeriodParts(manualOverride);
      }
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Fecha o período inválido.',
      );
    }
    const computed = computeFirstBillingPeriod(purchaseDate, card.closingDay);
    const effective = computeFirstBillingPeriod(
      purchaseDate,
      card.closingDay,
      manualOverride,
    );
    return {
      creditCardId: card.id,
      closingDay: card.closingDay,
      purchaseDate,
      computedFirstBillingPeriod: computed,
      effectiveFirstBillingPeriod: effective,
      isOverridden: Boolean(manualOverride && manualOverride !== computed),
    };
  }

  async findAllPlans(
    creditCardId?: string,
    includeInactive = false,
  ): Promise<InstallmentPlanResponseDto[]> {
    const plans = creditCardId
      ? await this.planRepo.findByCreditCardId(creditCardId, !includeInactive)
      : await this.planRepo.findAll(!includeInactive);
    return plans
      .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate))
      .map((p) => this.toPlanResponse(p));
  }

  async createPlan(
    dto: CreateInstallmentPlanDto,
  ): Promise<InstallmentPlanResponseDto> {
    const card = await this.cardRepo.findById(dto.creditCardId);
    if (!card || !card.isActive) {
      throw new NotFoundException(
        `Tarjeta "${dto.creditCardId}" no encontrada o inactiva.`,
      );
    }

    try {
      parseDateParts(dto.purchaseDate);
      if (dto.firstBillingPeriodOverride) {
        parsePeriodParts(dto.firstBillingPeriodOverride);
      }
      if (dto.endBillingPeriod) {
        parsePeriodParts(dto.endBillingPeriod);
      }
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Fecha o período inválido.',
      );
    }

    const planType =
      dto.planType ??
      (dto.totalInstallments === 1
        ? PlanType.SINGLE_PAYMENT
        : PlanType.INSTALLMENTS);

    const effectiveInstallments =
      planType === PlanType.SUBSCRIPTION || planType === PlanType.SINGLE_PAYMENT
        ? 1
        : dto.totalInstallments;

    if (
      dto.totalAmount === undefined &&
      dto.installmentAmount === undefined
    ) {
      throw new BadRequestException(
        'Debes indicar totalAmount o installmentAmount.',
      );
    }

    let totalAmount: number;
    let installmentAmount: number;

    if (dto.totalAmount !== undefined) {
      totalAmount = roundMoney(dto.totalAmount);
      installmentAmount = roundMoney(totalAmount / effectiveInstallments);
    } else {
      installmentAmount = roundMoney(dto.installmentAmount!);
      totalAmount = roundMoney(installmentAmount * effectiveInstallments);
    }

    const firstBillingPeriod = computeFirstBillingPeriod(
      dto.purchaseDate,
      card.closingDay,
      dto.firstBillingPeriodOverride ?? null,
    );

    if (
      dto.endBillingPeriod &&
      dto.endBillingPeriod < firstBillingPeriod
    ) {
      throw new BadRequestException(
        'endBillingPeriod no puede ser anterior a firstBillingPeriod.',
      );
    }

    const created = await this.planRepo.create({
      creditCardId: card.id,
      planType,
      description: dto.description.trim(),
      category: dto.category.trim(),
      currency: dto.currency,
      purchaseDate: dto.purchaseDate,
      totalAmount,
      installmentAmount,
      totalInstallments: effectiveInstallments,
      firstBillingPeriod,
      firstBillingPeriodOverride: dto.firstBillingPeriodOverride ?? null,
      endBillingPeriod: dto.endBillingPeriod ?? null,
      isActive: true,
    });

    return this.toPlanResponse(created);
  }

  async updatePlan(
    id: string,
    dto: UpdateInstallmentPlanDto,
  ): Promise<InstallmentPlanResponseDto> {
    const plan = await this.planRepo.findById(id);
    if (!plan) {
      throw new NotFoundException(`Plan de cuotas "${id}" no encontrado.`);
    }
    const card = await this.cardRepo.findById(plan.creditCardId);
    if (!card) {
      throw new NotFoundException(`Tarjeta asociada no encontrada.`);
    }

    const patch: Partial<InstallmentPlanEntity> = {};
    if (dto.description !== undefined) {
      patch.description = dto.description.trim();
    }
    if (dto.category !== undefined) {
      patch.category = dto.category.trim();
    }
    if (dto.isActive !== undefined) {
      patch.isActive = dto.isActive;
    }
    if (dto.endBillingPeriod !== undefined) {
      if (dto.endBillingPeriod) {
        parsePeriodParts(dto.endBillingPeriod);
      }
      patch.endBillingPeriod = dto.endBillingPeriod;
    }
    if (dto.firstBillingPeriodOverride !== undefined) {
      if (dto.firstBillingPeriodOverride) {
        parsePeriodParts(dto.firstBillingPeriodOverride);
      }
      patch.firstBillingPeriodOverride = dto.firstBillingPeriodOverride;
      patch.firstBillingPeriod = computeFirstBillingPeriod(
        plan.purchaseDate,
        card.closingDay,
        dto.firstBillingPeriodOverride,
      );
    }

    const updated = await this.planRepo.update(id, patch);
    return this.toPlanResponse(updated!);
  }

  async deactivatePlan(id: string): Promise<InstallmentPlanResponseDto> {
    const plan = await this.planRepo.findById(id);
    if (!plan) {
      throw new NotFoundException(`Plan de cuotas "${id}" no encontrado.`);
    }
    const updated = await this.planRepo.update(id, { isActive: false });
    return this.toPlanResponse(updated!);
  }

  private evaluatePlanInPeriod(
    plan: InstallmentPlanEntity,
    period: string,
  ): CardStatementLineItemDto | null {
    if (!plan.isActive) {
      return null;
    }

    if (plan.planType === PlanType.SUBSCRIPTION) {
      if (period < plan.firstBillingPeriod) {
        return null;
      }
      if (plan.endBillingPeriod && period > plan.endBillingPeriod) {
        return null;
      }
      return {
        planId: plan.id,
        planType: plan.planType,
        description: plan.description,
        category: plan.category,
        currency: plan.currency,
        purchaseDate: plan.purchaseDate,
        amount: roundMoney(plan.installmentAmount),
        installmentNumber: null,
        totalInstallments: null,
        remainingInstallments: null,
        label: 'Suscripción',
      };
    }

    const installmentNumber = diffMonths(plan.firstBillingPeriod, period) + 1;
    if (installmentNumber < 1 || installmentNumber > plan.totalInstallments) {
      return null;
    }

    const amount = computeInstallmentAmountForNumber(
      plan.totalAmount,
      plan.totalInstallments,
      installmentNumber,
    );
    const remainingInstallments = plan.totalInstallments - installmentNumber;
    const label = `${installmentNumber}/${plan.totalInstallments}`;

    return {
      planId: plan.id,
      planType: plan.planType,
      description: plan.description,
      category: plan.category,
      currency: plan.currency,
      purchaseDate: plan.purchaseDate,
      amount,
      installmentNumber,
      totalInstallments: plan.totalInstallments,
      remainingInstallments,
      label,
    };
  }

  async getPeriodSummary(
    period: string,
  ): Promise<PeriodCardsSummaryResponseDto> {
    try {
      parsePeriodParts(period);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Período inválido.',
      );
    }

    const [allCards, activePlans, periodPayments] = await Promise.all([
      this.cardRepo.findAll(false),
      this.planRepo.findAll(true),
      this.paymentRepo.findByPeriod(period),
    ]);

    const cardsSummary: CardPeriodSummaryDto[] = [];
    let totalArs = 0;
    let totalUsd = 0;

    for (const card of allCards) {
      const cardPlans = activePlans.filter((p) => p.creditCardId === card.id);
      const itemsArs: CardStatementLineItemDto[] = [];
      const itemsUsd: CardStatementLineItemDto[] = [];

      for (const plan of cardPlans) {
        const line = this.evaluatePlanInPeriod(plan, period);
        if (!line) {
          continue;
        }
        if (line.currency === Currency.ARS) {
          itemsArs.push(line);
        } else {
          itemsUsd.push(line);
        }
      }

      const paymentArs =
        periodPayments.find(
          (p) => p.creditCardId === card.id && p.currency === Currency.ARS,
        ) ?? null;
      const paymentUsd =
        periodPayments.find(
          (p) => p.creditCardId === card.id && p.currency === Currency.USD,
        ) ?? null;

      if (
        !card.isActive &&
        itemsArs.length === 0 &&
        itemsUsd.length === 0 &&
        !paymentArs &&
        !paymentUsd
      ) {
        continue;
      }

      const projectedArs = roundMoney(
        itemsArs.reduce((sum, i) => sum + i.amount, 0),
      );
      const projectedUsd = roundMoney(
        itemsUsd.reduce((sum, i) => sum + i.amount, 0),
      );

      const unpaidArs = paymentArs
        ? roundMoney(Math.max(0, projectedArs - paymentArs.projectedAmount))
        : projectedArs;
      const unpaidUsd = paymentUsd
        ? roundMoney(Math.max(0, projectedUsd - paymentUsd.projectedAmount))
        : projectedUsd;

      const effectiveArs = paymentArs
        ? roundMoney(paymentArs.paidAmount + unpaidArs)
        : projectedArs;
      const effectiveUsd = paymentUsd
        ? roundMoney(paymentUsd.paidAmount + unpaidUsd)
        : projectedUsd;

      totalArs = roundMoney(totalArs + effectiveArs);
      totalUsd = roundMoney(totalUsd + effectiveUsd);

      cardsSummary.push({
        creditCardId: card.id,
        cardName: card.name,
        brand: card.brand,
        maskedCard: this.formatMaskedCard(card.lastFourDigits),
        closingDay: card.closingDay,
        dueDay: card.dueDay,
        dueDate: computeDueDateForPeriod(period, card.dueDay),
        period,
        projectedArs,
        projectedUsd,
        effectiveArs,
        effectiveUsd,
        unpaidArs,
        unpaidUsd,
        isPaidArs: Boolean(paymentArs && unpaidArs === 0),
        isPaidUsd: Boolean(paymentUsd && unpaidUsd === 0),
        paymentArs,
        paymentUsd,
        itemsArs,
        itemsUsd,
      });
    }

    return {
      period,
      totalArs,
      totalUsd,
      cards: cardsSummary,
    };
  }

  async getProjection(
    fromPeriod?: string,
    months = 12,
  ): Promise<CardsProjectionResponseDto> {
    const resolvedFrom =
      fromPeriod ??
      (await this.payCycleRepo.findOpen())?.period ??
      currentPeriod();
    try {
      parsePeriodParts(resolvedFrom);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Período inválido.',
      );
    }
    const safeMonths = Math.min(Math.max(1, months), 36);
    const [cards, activePlans] = await Promise.all([
      this.cardRepo.findAll(true),
      this.planRepo.findAll(true),
    ]);

    const timeline: ProjectionMonthDto[] = [];
    for (let offset = 0; offset < safeMonths; offset += 1) {
      const targetPeriod = addMonthsToPeriod(resolvedFrom, offset);
      let totalArs = 0;
      let totalUsd = 0;

      const byCard = cards.map((card) => {
        const cardPlans = activePlans.filter((p) => p.creditCardId === card.id);
        let amountArs = 0;
        let amountUsd = 0;
        let itemsCount = 0;

        for (const plan of cardPlans) {
          const item = this.evaluatePlanInPeriod(plan, targetPeriod);
          if (!item) {
            continue;
          }
          itemsCount += 1;
          if (item.currency === Currency.ARS) {
            amountArs = roundMoney(amountArs + item.amount);
          } else {
            amountUsd = roundMoney(amountUsd + item.amount);
          }
        }

        totalArs = roundMoney(totalArs + amountArs);
        totalUsd = roundMoney(totalUsd + amountUsd);

        return {
          creditCardId: card.id,
          cardName: card.name,
          maskedCard: this.formatMaskedCard(card.lastFourDigits),
          amountArs,
          amountUsd,
          itemsCount,
        };
      });

      timeline.push({
        period: targetPeriod,
        totalArs,
        totalUsd,
        byCard,
      });
    }

    return {
      fromPeriod: resolvedFrom,
      months: safeMonths,
      timeline,
    };
  }

  async payStatement(
    creditCardId: string,
    dto: PayCardStatementDto,
  ): Promise<CardStatementPaymentResponseDto> {
    const card = await this.cardRepo.findById(creditCardId);
    if (!card) {
      throw new NotFoundException(`Tarjeta "${creditCardId}" no encontrada.`);
    }

    const existing = await this.paymentRepo.findByCardPeriodCurrency(
      creditCardId,
      dto.period,
      dto.currency,
    );
    if (existing) {
      throw new ConflictException(
        `El resumen ${dto.period} (${dto.currency}) de "${card.name}" ya fue pagado.`,
      );
    }

    const summary = await this.getPeriodSummary(dto.period);
    const cardSummary = summary.cards.find(
      (c) => c.creditCardId === creditCardId,
    );
    const projectedAmount = cardSummary
      ? dto.currency === Currency.ARS
        ? cardSummary.projectedArs
        : cardSummary.projectedUsd
      : 0;

    const paidAmount = roundMoney(dto.paidAmount ?? projectedAmount);
    if (paidAmount <= 0) {
      throw new BadRequestException(
        `El monto a pagar debe ser mayor a cero (proyectado: ${projectedAmount}).`,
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
        `La cuenta "${account.name}" es en ${account.currency} y el resumen es en ${dto.currency}.`,
      );
    }

    const occurredAt = dto.paidAt ?? todayIsoDate();
    parseDateParts(occurredAt);

    await this.accountRepo.adjustBalance(account.id, -paidAmount);

    const openCycle = await this.payCycleRepo.findOpen();
    const tx = await this.txRepo.create({
      payCycleId: openCycle?.id ?? null,
      type: TransactionType.CARD_STATEMENT_PAYMENT,
      currency: dto.currency,
      amount: paidAmount,
      description: `Pago resumen ${card.name} (${dto.period})`,
      category: 'Tarjetas de Crédito',
      fromAccountId: account.id,
      toAccountId: null,
      creditCardId: card.id,
      installmentPlanId: null,
      exchangeRate: null,
      exchangeGroupId: null,
      occurredAt,
    });

    return this.paymentRepo.create({
      creditCardId: card.id,
      period: dto.period,
      currency: dto.currency,
      projectedAmount,
      paidAmount,
      accountId: account.id,
      transactionId: tx.id,
      paidAt: occurredAt,
    });
  }
}
