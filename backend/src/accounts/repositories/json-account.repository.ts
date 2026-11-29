import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  decryptNumber,
  decryptOptionalString,
  encryptNumber,
  encryptOptionalString,
} from '../../common/domain/crypto-storage.helpers';
import {
  AccountEntity,
  AccountType,
  Currency,
} from '../../common/domain/finance.types';
import { roundMoney } from '../../common/domain/money-date.utils';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import {
  IAccountRepository,
  SweepItemResult,
} from '../interfaces/account-repository.interface';

const COLLECTION_FILE = 'accounts.json';

interface StoredAccountRecord {
  id: string;
  name: string;
  type: AccountType;
  currency: Currency;
  balance: string;
  identifier: string | null;
  identifierBlindIndex: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class JsonAccountRepository implements IAccountRepository {
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly crypto: CryptoService,
  ) {}

  private toStored(entity: AccountEntity): StoredAccountRecord {
    return {
      id: entity.id,
      name: entity.name,
      type: entity.type,
      currency: entity.currency,
      balance: encryptNumber(this.crypto, entity.balance),
      identifier: encryptOptionalString(this.crypto, entity.identifier),
      identifierBlindIndex: entity.identifierBlindIndex,
      isActive: entity.isActive,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  private toEntity(record: StoredAccountRecord): AccountEntity {
    return {
      id: record.id,
      name: record.name,
      type: record.type,
      currency: record.currency,
      balance: decryptNumber(this.crypto, record.balance),
      identifier: decryptOptionalString(this.crypto, record.identifier),
      identifierBlindIndex: record.identifierBlindIndex,
      isActive: record.isActive,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  private async readAllEntities(): Promise<AccountEntity[]> {
    const records =
      await this.storage.readCollection<StoredAccountRecord>(COLLECTION_FILE);
    return records.map((r) => this.toEntity(r));
  }

  private async writeAllEntities(entities: AccountEntity[]): Promise<void> {
    await this.storage.writeCollection(
      COLLECTION_FILE,
      entities.map((e) => this.toStored(e)),
    );
  }

  async findAll(activeOnly = true): Promise<AccountEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const entities = await this.readAllEntities();
      return activeOnly ? entities.filter((a) => a.isActive) : entities;
    });
  }

  async findById(id: string): Promise<AccountEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const entities = await this.readAllEntities();
      return entities.find((a) => a.id === id) ?? null;
    });
  }

  async findByIdentifierBlindIndex(
    blindIndex: string,
  ): Promise<AccountEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const entities = await this.readAllEntities();
      return (
        entities.find(
          (a) => a.isActive && a.identifierBlindIndex === blindIndex,
        ) ?? null
      );
    });
  }

  async create(
    data: Omit<AccountEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<AccountEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const entities = await this.readAllEntities();
      const now = new Date().toISOString();
      const created: AccountEntity = {
        ...data,
        balance: roundMoney(data.balance),
        id: randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      entities.push(created);
      await this.writeAllEntities(entities);
      return created;
    });
  }

  async update(
    id: string,
    patch: Partial<
      Pick<
        AccountEntity,
        | 'name'
        | 'type'
        | 'balance'
        | 'identifier'
        | 'identifierBlindIndex'
        | 'isActive'
      >
    >,
  ): Promise<AccountEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const entities = await this.readAllEntities();
      const idx = entities.findIndex((a) => a.id === id);
      if (idx === -1) {
        return null;
      }
      const next: AccountEntity = {
        ...entities[idx],
        ...patch,
        balance:
          patch.balance !== undefined
            ? roundMoney(patch.balance)
            : entities[idx].balance,
        updatedAt: new Date().toISOString(),
      };
      entities[idx] = next;
      await this.writeAllEntities(entities);
      return next;
    });
  }

  async adjustBalance(
    id: string,
    delta: number,
    requireActive = true,
  ): Promise<AccountEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const entities = await this.readAllEntities();
      const idx = entities.findIndex((a) => a.id === id);
      if (idx === -1) {
        throw new NotFoundException(`Cuenta "${id}" no encontrada.`);
      }
      const account = entities[idx];
      if (requireActive && !account.isActive) {
        throw new ConflictException(
          `La cuenta "${account.name}" se encuentra archivada.`,
        );
      }
      const nextBalance = roundMoney(account.balance + delta);
      if (nextBalance < 0) {
        throw new BadRequestException(
          `Saldo insuficiente en "${account.name}" (${account.currency} ${account.balance.toFixed(2)} disponibles).`,
        );
      }
      const updated: AccountEntity = {
        ...account,
        balance: nextBalance,
        updatedAt: new Date().toISOString(),
      };
      entities[idx] = updated;
      await this.writeAllEntities(entities);
      return updated;
    });
  }

  async transferBetweenAccounts(
    sourceId: string,
    targetId: string,
    debitAmount: number,
    creditAmount: number,
  ): Promise<{ source: AccountEntity; target: AccountEntity }> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      if (sourceId === targetId) {
        throw new BadRequestException(
          'La cuenta origen y destino no pueden ser la misma.',
        );
      }
      const entities = await this.readAllEntities();
      const sourceIdx = entities.findIndex((a) => a.id === sourceId);
      const targetIdx = entities.findIndex((a) => a.id === targetId);
      if (sourceIdx === -1) {
        throw new NotFoundException(`Cuenta origen "${sourceId}" no encontrada.`);
      }
      if (targetIdx === -1) {
        throw new NotFoundException(`Cuenta destino "${targetId}" no encontrada.`);
      }
      const source = entities[sourceIdx];
      const target = entities[targetIdx];
      if (!source.isActive || !target.isActive) {
        throw new ConflictException(
          'Ambas cuentas deben estar activas para operar.',
        );
      }
      const normalizedDebit = roundMoney(debitAmount);
      const normalizedCredit = roundMoney(creditAmount);
      if (normalizedDebit <= 0 || normalizedCredit <= 0) {
        throw new BadRequestException('Los montos deben ser mayores a cero.');
      }
      if (source.balance < normalizedDebit) {
        throw new BadRequestException(
          `Saldo insuficiente en "${source.name}" (${source.currency} ${source.balance.toFixed(2)} disponibles).`,
        );
      }

      const now = new Date().toISOString();
      const updatedSource: AccountEntity = {
        ...source,
        balance: roundMoney(source.balance - normalizedDebit),
        updatedAt: now,
      };
      const updatedTarget: AccountEntity = {
        ...target,
        balance: roundMoney(target.balance + normalizedCredit),
        updatedAt: now,
      };
      entities[sourceIdx] = updatedSource;
      entities[targetIdx] = updatedTarget;
      await this.writeAllEntities(entities);
      return { source: updatedSource, target: updatedTarget };
    });
  }

  async sweepOperatingToSavings(
    currency: Currency,
    targetSavingsAccountId: string,
  ): Promise<{ sweptItems: SweepItemResult[]; totalSwept: number }> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const entities = await this.readAllEntities();
      const targetIdx = entities.findIndex(
        (a) => a.id === targetSavingsAccountId,
      );
      if (targetIdx === -1 || !entities[targetIdx].isActive) {
        throw new NotFoundException(
          `Cuenta de ahorro destino "${targetSavingsAccountId}" no encontrada o inactiva.`,
        );
      }
      const target = entities[targetIdx];
      if (target.type !== AccountType.SAVINGS) {
        throw new BadRequestException(
          `La cuenta "${target.name}" debe ser de tipo SAVINGS para recibir sobrantes.`,
        );
      }
      if (target.currency !== currency) {
        throw new BadRequestException(
          `La cuenta de ahorro "${target.name}" (${target.currency}) no coincide con la moneda ${currency}.`,
        );
      }

      const now = new Date().toISOString();
      const sweptItems: SweepItemResult[] = [];
      let totalSwept = 0;

      for (let i = 0; i < entities.length; i += 1) {
        const acc = entities[i];
        if (
          acc.isActive &&
          acc.currency === currency &&
          acc.type !== AccountType.SAVINGS &&
          acc.balance > 0
        ) {
          const amount = roundMoney(acc.balance);
          sweptItems.push({
            accountId: acc.id,
            accountName: acc.name,
            amount,
          });
          totalSwept = roundMoney(totalSwept + amount);
          entities[i] = {
            ...acc,
            balance: 0,
            updatedAt: now,
          };
        }
      }

      if (totalSwept > 0) {
        entities[targetIdx] = {
          ...entities[targetIdx],
          balance: roundMoney(entities[targetIdx].balance + totalSwept),
          updatedAt: now,
        };
        await this.writeAllEntities(entities);
      }

      return { sweptItems, totalSwept };
    });
  }
}
