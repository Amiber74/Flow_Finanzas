import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  ACCOUNT_REPOSITORY,
  IAccountRepository,
} from '../accounts/interfaces/account-repository.interface';
import {
  AccountType,
  Currency,
  PayCycleStatus,
  SavingsRuleMode,
  TransactionType,
} from '../common/domain/finance.types';
import {
  parseDateParts,
  roundMoney,
  todayIsoDate,
} from '../common/domain/money-date.utils';
import {
  IPayCycleRepository,
  PAY_CYCLE_REPOSITORY,
} from '../pay-cycles/interfaces/pay-cycle-repository.interface';
import {
  ITransactionRepository,
  TRANSACTION_REPOSITORY,
} from '../transactions/interfaces/transaction-repository.interface';
import {
  CreateSavingsRuleDto,
  ExecuteSavingsAllocationDto,
  SavingsAllocationResponseDto,
  SavingsRuleResponseDto,
  UpdateSavingsRuleDto,
} from './dto/savings.dto';
import {
  ISavingsAllocationRepository,
  SAVINGS_ALLOCATION_REPOSITORY,
} from './interfaces/savings-allocation-repository.interface';
import {
  ISavingsRuleRepository,
  SAVINGS_RULE_REPOSITORY,
} from './interfaces/savings-rule-repository.interface';

@Injectable()
export class SavingsService {
  constructor(
    @Inject(SAVINGS_RULE_REPOSITORY)
    private readonly ruleRepo: ISavingsRuleRepository,
    @Inject(SAVINGS_ALLOCATION_REPOSITORY)
    private readonly allocationRepo: ISavingsAllocationRepository,
    @Inject(ACCOUNT_REPOSITORY)
    private readonly accountRepo: IAccountRepository,
    @Inject(PAY_CYCLE_REPOSITORY)
    private readonly payCycleRepo: IPayCycleRepository,
    @Inject(TRANSACTION_REPOSITORY)
    private readonly txRepo: ITransactionRepository,
  ) {}

  private async validateRuleAccounts(
    sourceCurrency: Currency,
    targetSavingsAccountId: string,
    sourceAccountId?: string | null,
  ): Promise<Currency> {
    const target = await this.accountRepo.findById(targetSavingsAccountId);
    if (!target || !target.isActive) {
      throw new NotFoundException(
        `Cuenta de ahorro destino "${targetSavingsAccountId}" no encontrada o inactiva.`,
      );
    }
    if (target.type !== AccountType.SAVINGS) {
      throw new BadRequestException(
        `La cuenta destino "${target.name}" debe ser de tipo SAVINGS.`,
      );
    }

    if (sourceAccountId) {
      const source = await this.accountRepo.findById(sourceAccountId);
      if (!source || !source.isActive) {
        throw new NotFoundException(
          `Cuenta origen "${sourceAccountId}" no encontrada o inactiva.`,
        );
      }
      if (source.currency !== sourceCurrency) {
        throw new BadRequestException(
          `La cuenta origen "${source.name}" (${source.currency}) no coincide con la moneda del aporte (${sourceCurrency}).`,
        );
      }
    }

    return target.currency;
  }

  async findAllRules(includeInactive = false): Promise<SavingsRuleResponseDto[]> {
    return this.ruleRepo.findAll(!includeInactive);
  }

  async createRule(dto: CreateSavingsRuleDto): Promise<SavingsRuleResponseDto> {
    if (dto.mode === SavingsRuleMode.PERCENTAGE && dto.value > 100) {
      throw new BadRequestException(
        'El porcentaje de ahorro no puede superar 100%.',
      );
    }
    const targetCurrency = await this.validateRuleAccounts(
      dto.currency,
      dto.targetSavingsAccountId,
      dto.sourceAccountId,
    );

    return this.ruleRepo.create({
      name: dto.name.trim(),
      currency: dto.currency,
      targetCurrency,
      mode: dto.mode,
      value: roundMoney(dto.value),
      sourceAccountId: dto.sourceAccountId ?? null,
      targetSavingsAccountId: dto.targetSavingsAccountId,
      isActive: true,
    });
  }

  async updateRule(
    id: string,
    dto: UpdateSavingsRuleDto,
  ): Promise<SavingsRuleResponseDto> {
    const existing = await this.ruleRepo.findById(id);
    if (!existing) {
      throw new NotFoundException(`Regla de ahorro "${id}" no encontrada.`);
    }
    const nextMode = dto.mode ?? existing.mode;
    const nextValue = dto.value ?? existing.value;
    if (nextMode === SavingsRuleMode.PERCENTAGE && nextValue > 100) {
      throw new BadRequestException(
        'El porcentaje de ahorro no puede superar 100%.',
      );
    }

    const nextTarget =
      dto.targetSavingsAccountId ?? existing.targetSavingsAccountId;
    const nextSource =
      dto.sourceAccountId !== undefined
        ? dto.sourceAccountId
        : existing.sourceAccountId;

    const targetCurrency = await this.validateRuleAccounts(
      existing.currency,
      nextTarget,
      nextSource,
    );

    const updated = await this.ruleRepo.update(id, {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.mode !== undefined ? { mode: dto.mode } : {}),
      ...(dto.value !== undefined ? { value: roundMoney(dto.value) } : {}),
      ...(dto.sourceAccountId !== undefined
        ? { sourceAccountId: dto.sourceAccountId }
        : {}),
      ...(dto.targetSavingsAccountId !== undefined
        ? { targetSavingsAccountId: dto.targetSavingsAccountId }
        : {}),
      targetCurrency,
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
    });
    return updated!;
  }

  async archiveRule(id: string): Promise<SavingsRuleResponseDto> {
    const existing = await this.ruleRepo.findById(id);
    if (!existing) {
      throw new NotFoundException(`Regla de ahorro "${id}" no encontrada.`);
    }
    const updated = await this.ruleRepo.update(id, { isActive: false });
    return updated!;
  }

  async allocate(
    dto: ExecuteSavingsAllocationDto,
  ): Promise<SavingsAllocationResponseDto> {
    const cycle = dto.payCycleId
      ? await this.payCycleRepo.findById(dto.payCycleId)
      : await this.payCycleRepo.findOpen();
    if (!cycle) {
      throw new ConflictException(
        'No hay un ciclo activo abierto para registrar la separación de ahorro.',
      );
    }
    if (cycle.status !== PayCycleStatus.OPEN) {
      throw new ConflictException(
        `El ciclo "${cycle.period}" ya está cerrado.`,
      );
    }

    const source = await this.accountRepo.findById(dto.sourceAccountId);
    const target = await this.accountRepo.findById(dto.targetSavingsAccountId);
    if (!source || !source.isActive) {
      throw new NotFoundException(
        `Cuenta origen "${dto.sourceAccountId}" no encontrada o inactiva.`,
      );
    }
    if (!target || !target.isActive) {
      throw new NotFoundException(
        `Cuenta de ahorro destino "${dto.targetSavingsAccountId}" no encontrada o inactiva.`,
      );
    }
    if (target.type !== AccountType.SAVINGS) {
      throw new BadRequestException(
        `La cuenta destino "${target.name}" debe ser de tipo SAVINGS.`,
      );
    }

    let ruleName = '';
    if (dto.savingsRuleId) {
      const rule = await this.ruleRepo.findById(dto.savingsRuleId);
      if (!rule) {
        throw new NotFoundException(
          `Regla de ahorro "${dto.savingsRuleId}" no encontrada.`,
        );
      }
      ruleName = rule.name;
    }

    const amount = roundMoney(dto.amount);
    const occurredAt = dto.executedAt ?? todayIsoDate();
    parseDateParts(occurredAt);

    const baseDesc =
      dto.description?.trim() ||
      (ruleName
        ? `Ahorro: ${ruleName}`
        : `Separación de ahorro → ${target.name}`);

    if (source.currency === target.currency) {
      await this.accountRepo.transferBetweenAccounts(
        source.id,
        target.id,
        amount,
        amount,
      );

      const tx = await this.txRepo.create({
        payCycleId: cycle.id,
        type: TransactionType.SAVINGS_ALLOCATION,
        currency: source.currency,
        amount,
        description: baseDesc,
        category: 'Ahorro',
        fromAccountId: source.id,
        toAccountId: target.id,
        creditCardId: null,
        installmentPlanId: null,
        exchangeRate: null,
        exchangeGroupId: null,
        occurredAt,
      });

      return this.allocationRepo.create({
        payCycleId: cycle.id,
        savingsRuleId: dto.savingsRuleId ?? null,
        sourceAccountId: source.id,
        targetSavingsAccountId: target.id,
        currency: source.currency,
        targetCurrency: target.currency,
        amount,
        targetAmount: amount,
        exchangeRate: null,
        exchangeGroupId: null,
        transactionId: tx.id,
        executedAt: occurredAt,
      });
    }

    let targetAmount: number;
    let exchangeRate: number;

    if (dto.targetAmount !== undefined && dto.exchangeRate !== undefined) {
      targetAmount = roundMoney(dto.targetAmount);
      exchangeRate = Number(dto.exchangeRate.toFixed(4));
    } else if (dto.exchangeRate !== undefined) {
      exchangeRate = Number(dto.exchangeRate.toFixed(4));
      targetAmount =
        source.currency === Currency.ARS
          ? roundMoney(amount / exchangeRate)
          : roundMoney(amount * exchangeRate);
    } else if (dto.targetAmount !== undefined) {
      targetAmount = roundMoney(dto.targetAmount);
      exchangeRate =
        source.currency === Currency.ARS
          ? Number((amount / targetAmount).toFixed(4))
          : Number((targetAmount / amount).toFixed(4));
    } else {
      throw new BadRequestException(
        `Para separar ahorro de ${source.currency} a ${target.currency} debés indicar el tipo de cambio (exchangeRate) o el monto acreditado (targetAmount).`,
      );
    }

    if (targetAmount <= 0 || exchangeRate <= 0) {
      throw new BadRequestException(
        'El monto convertido y el tipo de cambio deben ser mayores a cero.',
      );
    }

    await this.accountRepo.transferBetweenAccounts(
      source.id,
      target.id,
      amount,
      targetAmount,
    );

    const exchangeGroupId = randomUUID();
    const descWithRate = `${baseDesc} (${source.currency}→${target.currency} TC ${exchangeRate})`;

    const [debitTx] = await this.txRepo.createMany([
      {
        payCycleId: cycle.id,
        type: TransactionType.SAVINGS_ALLOCATION,
        currency: source.currency,
        amount,
        description: descWithRate,
        category: 'Ahorro',
        fromAccountId: source.id,
        toAccountId: target.id,
        creditCardId: null,
        installmentPlanId: null,
        exchangeRate,
        exchangeGroupId,
        occurredAt,
      },
      {
        payCycleId: cycle.id,
        type: TransactionType.CURRENCY_EXCHANGE_IN,
        currency: target.currency,
        amount: targetAmount,
        description: descWithRate,
        category: 'Ahorro',
        fromAccountId: null,
        toAccountId: target.id,
        creditCardId: null,
        installmentPlanId: null,
        exchangeRate,
        exchangeGroupId,
        occurredAt,
      },
    ]);

    return this.allocationRepo.create({
      payCycleId: cycle.id,
      savingsRuleId: dto.savingsRuleId ?? null,
      sourceAccountId: source.id,
      targetSavingsAccountId: target.id,
      currency: source.currency,
      targetCurrency: target.currency,
      amount,
      targetAmount,
      exchangeRate,
      exchangeGroupId,
      transactionId: debitTx.id,
      executedAt: occurredAt,
    });
  }
}
