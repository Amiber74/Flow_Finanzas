import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  decryptNumber,
  decryptOptionalNumber,
  encryptNumber,
  encryptOptionalNumber,
} from '../../common/domain/crypto-storage.helpers';
import {
  Currency,
  SavingsAllocationEntity,
} from '../../common/domain/finance.types';
import { roundMoney } from '../../common/domain/money-date.utils';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import { ISavingsAllocationRepository } from '../interfaces/savings-allocation-repository.interface';

const COLLECTION_FILE = 'savings-allocations.json';

interface StoredSavingsAllocationRecord {
  id: string;
  payCycleId: string;
  savingsRuleId: string | null;
  sourceAccountId: string;
  targetSavingsAccountId: string;
  currency: Currency;
  targetCurrency?: Currency;
  amount: string;
  targetAmount?: string;
  exchangeRate?: string | null;
  exchangeGroupId?: string | null;
  transactionId: string;
  executedAt: string;
}

@Injectable()
export class JsonSavingsAllocationRepository
  implements ISavingsAllocationRepository
{
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly crypto: CryptoService,
  ) {}

  private toStored(
    entity: SavingsAllocationEntity,
  ): StoredSavingsAllocationRecord {
    return {
      ...entity,
      amount: encryptNumber(this.crypto, entity.amount),
      targetAmount: encryptNumber(this.crypto, entity.targetAmount),
      exchangeRate: encryptOptionalNumber(this.crypto, entity.exchangeRate),
    };
  }

  private toEntity(
    record: StoredSavingsAllocationRecord,
  ): SavingsAllocationEntity {
    const amount = decryptNumber(this.crypto, record.amount);
    const targetAmount = record.targetAmount
      ? decryptNumber(this.crypto, record.targetAmount)
      : amount;
    return {
      id: record.id,
      payCycleId: record.payCycleId,
      savingsRuleId: record.savingsRuleId,
      sourceAccountId: record.sourceAccountId,
      targetSavingsAccountId: record.targetSavingsAccountId,
      currency: record.currency,
      targetCurrency: record.targetCurrency ?? record.currency,
      amount,
      targetAmount,
      exchangeRate: decryptOptionalNumber(this.crypto, record.exchangeRate),
      exchangeGroupId: record.exchangeGroupId ?? null,
      transactionId: record.transactionId,
      executedAt: record.executedAt,
    };
  }

  private async readAllEntities(): Promise<SavingsAllocationEntity[]> {
    const records =
      await this.storage.readCollection<StoredSavingsAllocationRecord>(
        COLLECTION_FILE,
      );
    return records.map((r) => this.toEntity(r));
  }

  private async writeAllEntities(
    entities: SavingsAllocationEntity[],
  ): Promise<void> {
    await this.storage.writeCollection(
      COLLECTION_FILE,
      entities.map((e) => this.toStored(e)),
    );
  }

  async findByCycleId(payCycleId: string): Promise<SavingsAllocationEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.filter((a) => a.payCycleId === payCycleId);
    });
  }

  async create(
    data: Omit<SavingsAllocationEntity, 'id'>,
  ): Promise<SavingsAllocationEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const created: SavingsAllocationEntity = {
        ...data,
        amount: roundMoney(data.amount),
        targetAmount: roundMoney(data.targetAmount),
        id: randomUUID(),
      };
      items.push(created);
      await this.writeAllEntities(items);
      return created;
    });
  }
}
