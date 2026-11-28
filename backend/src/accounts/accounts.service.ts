import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  AccountEntity,
  AccountType,
  Currency,
  TransactionType,
} from '../common/domain/finance.types';
import {
  parseDateParts,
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
import { CreateAccountDto, UpdateAccountDto } from './dto/account.dto';
import {
  CurrencyExchangeDto,
  InternalTransferDto,
} from './dto/account-operations.dto';
import {
  AccountResponseDto,
  ExchangeResultDto,
  TransferResultDto,
} from './dto/account-response.dto';
import {
  ACCOUNT_REPOSITORY,
  IAccountRepository,
} from './interfaces/account-repository.interface';

@Injectable()
export class AccountsService {
  constructor(
    @Inject(ACCOUNT_REPOSITORY)
    private readonly accountRepo: IAccountRepository,
    @Inject(TRANSACTION_REPOSITORY)
    private readonly txRepo: ITransactionRepository,
    @Inject(PAY_CYCLE_REPOSITORY)
    private readonly payCycleRepo: IPayCycleRepository,
    private readonly crypto: CryptoService,
  ) {}

  toResponseDto(entity: AccountEntity): AccountResponseDto {
    return {
      id: entity.id,
      name: entity.name,
      type: entity.type,
      currency: entity.currency,
      balance: entity.balance,
      maskedIdentifier: entity.identifier
        ? this.crypto.maskSensitive(entity.identifier, 4)
        : null,
      isActive: entity.isActive,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  private normalizeIdentifier(raw?: string | null): {
    identifier: string | null;
    blindIndex: string | null;
  } {
    const trimmed = raw?.trim();
    if (!trimmed) {
      return { identifier: null, blindIndex: null };
    }
    return {
      identifier: trimmed,
      blindIndex: this.crypto.createBlindIndex(
        trimmed.toLowerCase(),
        'account-identifier',
      ),
    };
  }

  async findAll(includeArchived = false): Promise<AccountResponseDto[]> {
    const accounts = await this.accountRepo.findAll(!includeArchived);
    return accounts.map((a) => this.toResponseDto(a));
  }

  async findOne(id: string): Promise<AccountResponseDto> {
    const account = await this.accountRepo.findById(id);
    if (!account) {
      throw new NotFoundException(`Cuenta "${id}" no encontrada.`);
    }
    return this.toResponseDto(account);
  }

  async create(dto: CreateAccountDto): Promise<AccountResponseDto> {
    const { identifier, blindIndex } = this.normalizeIdentifier(dto.identifier);
    if (blindIndex) {
      const duplicate =
        await this.accountRepo.findByIdentifierBlindIndex(blindIndex);
      if (duplicate) {
        throw new ConflictException(
          'Ya existe otra cuenta activa con ese CBU/CVU/Alias.',
        );
      }
    }

    const initialBalance = roundMoney(dto.balance ?? 0);
    const created = await this.accountRepo.create({
      name: dto.name.trim(),
      type: dto.type,
      currency: dto.currency,
      balance: initialBalance,
      identifier,
      identifierBlindIndex: blindIndex,
      isActive: true,
    });

    if (initialBalance > 0 && created.type !== AccountType.SAVINGS) {
      const openCycle = await this.payCycleRepo.findOpen();
      if (openCycle) {
        if (created.currency === Currency.ARS) {
          await this.payCycleRepo.update(openCycle.id, {
            initialRolloverArs: roundMoney(
              openCycle.initialRolloverArs + initialBalance,
            ),
          });
        } else {
          await this.payCycleRepo.update(openCycle.id, {
            initialRolloverUsd: roundMoney(
              openCycle.initialRolloverUsd + initialBalance,
            ),
          });
        }
      }
    }

    return this.toResponseDto(created);
  }

  async update(id: string, dto: UpdateAccountDto): Promise<AccountResponseDto> {
    const existing = await this.accountRepo.findById(id);
    if (!existing) {
      throw new NotFoundException(`Cuenta "${id}" no encontrada.`);
    }
    if (!existing.isActive) {
      throw new ConflictException('No se puede editar una cuenta archivada.');
    }

    if (dto.type && dto.type !== existing.type && existing.balance > 0) {
      const switchingSavings =
        dto.type === AccountType.SAVINGS ||
        existing.type === AccountType.SAVINGS;
      if (switchingSavings) {
        const openCycle = await this.payCycleRepo.findOpen();
        if (openCycle) {
          throw new ConflictException(
            'No se puede cambiar el tipo entre Cuenta Operativa y Ahorro con saldo positivo mientras hay un ciclo abierto.',
          );
        }
      }
    }

    const patch: Partial<AccountEntity> = {};
    if (dto.name !== undefined) {
      patch.name = dto.name.trim();
    }
    if (dto.type !== undefined) {
      patch.type = dto.type;
    }
    if (dto.identifier !== undefined) {
      const { identifier, blindIndex } = this.normalizeIdentifier(
        dto.identifier,
      );
      if (blindIndex) {
        const duplicate =
          await this.accountRepo.findByIdentifierBlindIndex(blindIndex);
        if (duplicate && duplicate.id !== id) {
          throw new ConflictException(
            'Ya existe otra cuenta activa con ese CBU/CVU/Alias.',
          );
        }
      }
      patch.identifier = identifier;
      patch.identifierBlindIndex = blindIndex;
    }

    const updated = await this.accountRepo.update(id, patch);
    if (!updated) {
      throw new NotFoundException(`Cuenta "${id}" no encontrada.`);
    }
    return this.toResponseDto(updated);
  }

  async archive(id: string): Promise<AccountResponseDto> {
    const existing = await this.accountRepo.findById(id);
    if (!existing) {
      throw new NotFoundException(`Cuenta "${id}" no encontrada.`);
    }
    if (!existing.isActive) {
      return this.toResponseDto(existing);
    }
    if (existing.balance !== 0) {
      throw new ConflictException(
        `La cuenta "${existing.name}" tiene saldo (${existing.currency} ${existing.balance.toFixed(2)}). Transfiere o retira el saldo a 0 antes de archivarla.`,
      );
    }
    const updated = await this.accountRepo.update(id, { isActive: false });
    return this.toResponseDto(updated!);
  }

  async transfer(dto: InternalTransferDto): Promise<TransferResultDto> {
    const source = await this.accountRepo.findById(dto.sourceAccountId);
    const target = await this.accountRepo.findById(dto.targetAccountId);
    if (!source) {
      throw new NotFoundException(
        `Cuenta origen "${dto.sourceAccountId}" no encontrada.`,
      );
    }
    if (!target) {
      throw new NotFoundException(
        `Cuenta destino "${dto.targetAccountId}" no encontrada.`,
      );
    }
    if (source.currency !== target.currency) {
      throw new BadRequestException(
        `Las transferencias internas requieren la misma moneda (${source.currency} ≠ ${target.currency}). Usa el módulo de Cambio de Divisa.`,
      );
    }

    const amount = roundMoney(dto.amount);
    const occurredAt = dto.occurredAt ?? todayIsoDate();
    parseDateParts(occurredAt);

    const { source: updatedSource, target: updatedTarget } =
      await this.accountRepo.transferBetweenAccounts(
        source.id,
        target.id,
        amount,
        amount,
      );

    const openCycle = await this.payCycleRepo.findOpen();
    const tx = await this.txRepo.create({
      payCycleId: openCycle?.id ?? null,
      type: TransactionType.INTERNAL_TRANSFER,
      currency: source.currency,
      amount,
      description:
        dto.description?.trim() ||
        `Transferencia: ${source.name} → ${target.name}`,
      category: 'Transferencia',
      fromAccountId: source.id,
      toAccountId: target.id,
      creditCardId: null,
      installmentPlanId: null,
      exchangeRate: null,
      exchangeGroupId: null,
      occurredAt,
    });

    return {
      sourceAccount: this.toResponseDto(updatedSource),
      targetAccount: this.toResponseDto(updatedTarget),
      transactionId: tx.id,
    };
  }

  async exchange(dto: CurrencyExchangeDto): Promise<ExchangeResultDto> {
    const source = await this.accountRepo.findById(dto.sourceAccountId);
    const target = await this.accountRepo.findById(dto.targetAccountId);
    if (!source) {
      throw new NotFoundException(
        `Cuenta origen "${dto.sourceAccountId}" no encontrada.`,
      );
    }
    if (!target) {
      throw new NotFoundException(
        `Cuenta destino "${dto.targetAccountId}" no encontrada.`,
      );
    }
    if (source.currency === target.currency) {
      throw new BadRequestException(
        'El cambio de divisa requiere cuentas de distinta moneda (ARS ↔ USD).',
      );
    }

    const sourceAmount = roundMoney(dto.sourceAmount);
    let targetAmount: number;
    let exchangeRate: number;

    if (dto.targetAmount !== undefined && dto.exchangeRate !== undefined) {
      targetAmount = roundMoney(dto.targetAmount);
      exchangeRate = Number(dto.exchangeRate.toFixed(4));
    } else if (dto.exchangeRate !== undefined) {
      exchangeRate = Number(dto.exchangeRate.toFixed(4));
      targetAmount =
        source.currency === Currency.ARS
          ? roundMoney(sourceAmount / exchangeRate)
          : roundMoney(sourceAmount * exchangeRate);
    } else if (dto.targetAmount !== undefined) {
      targetAmount = roundMoney(dto.targetAmount);
      exchangeRate =
        source.currency === Currency.ARS
          ? Number((sourceAmount / targetAmount).toFixed(4))
          : Number((targetAmount / sourceAmount).toFixed(4));
    } else {
      throw new BadRequestException(
        'Debes indicar al menos el tipo de cambio (exchangeRate) o el monto destino (targetAmount).',
      );
    }

    if (targetAmount <= 0 || exchangeRate <= 0) {
      throw new BadRequestException(
        'El monto resultante y el tipo de cambio deben ser mayores a cero.',
      );
    }

    const occurredAt = dto.occurredAt ?? todayIsoDate();
    parseDateParts(occurredAt);

    const { source: updatedSource, target: updatedTarget } =
      await this.accountRepo.transferBetweenAccounts(
        source.id,
        target.id,
        sourceAmount,
        targetAmount,
      );

    const openCycle = await this.payCycleRepo.findOpen();
    const exchangeGroupId = randomUUID();
    const label =
      dto.description?.trim() ||
      `Cambio ${source.currency} → ${target.currency} (TC ${exchangeRate})`;

    await this.txRepo.createMany([
      {
        payCycleId: openCycle?.id ?? null,
        type: TransactionType.CURRENCY_EXCHANGE_OUT,
        currency: source.currency,
        amount: sourceAmount,
        description: label,
        category: 'Cambio de Divisa',
        fromAccountId: source.id,
        toAccountId: null,
        creditCardId: null,
        installmentPlanId: null,
        exchangeRate,
        exchangeGroupId,
        occurredAt,
      },
      {
        payCycleId: openCycle?.id ?? null,
        type: TransactionType.CURRENCY_EXCHANGE_IN,
        currency: target.currency,
        amount: targetAmount,
        description: label,
        category: 'Cambio de Divisa',
        fromAccountId: null,
        toAccountId: target.id,
        creditCardId: null,
        installmentPlanId: null,
        exchangeRate,
        exchangeGroupId,
        occurredAt,
      },
    ]);

    return {
      sourceAccount: this.toResponseDto(updatedSource),
      targetAccount: this.toResponseDto(updatedTarget),
      sourceAmount,
      targetAmount,
      exchangeRate,
      exchangeGroupId,
    };
  }
}
