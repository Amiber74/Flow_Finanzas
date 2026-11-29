import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  decryptNumber,
  encryptNumber,
} from '../../common/domain/crypto-storage.helpers';
import {
  Currency,
  RecurringExpenseEntity,
} from '../../common/domain/finance.types';
import { roundMoney } from '../../common/domain/money-date.utils';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import { IRecurringExpenseRepository } from '../interfaces/recurring-expense-repository.interface';

const COLLECTION_FILE = 'recurring-expenses.json';

interface StoredRecurringExpenseRecord {
  id: string;
  description: string;
  category: string;
  currency: Currency;
  estimatedAmount: string;
  dueDay: number;
  defaultAccountId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class JsonRecurringExpenseRepository
  implements IRecurringExpenseRepository
{
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly crypto: CryptoService,
  ) {}

  private toStored(
    entity: RecurringExpenseEntity,
  ): StoredRecurringExpenseRecord {
    return {
      ...entity,
      description: this.crypto.encrypt(entity.description),
      estimatedAmount: encryptNumber(this.crypto, entity.estimatedAmount),
    };
  }

  private toEntity(
    record: StoredRecurringExpenseRecord,
  ): RecurringExpenseEntity {
    return {
      ...record,
      description: this.crypto.decrypt(record.description),
      estimatedAmount: decryptNumber(this.crypto, record.estimatedAmount),
    };
  }

  private async readAllEntities(): Promise<RecurringExpenseEntity[]> {
    const records =
      await this.storage.readCollection<StoredRecurringExpenseRecord>(
        COLLECTION_FILE,
      );
    return records.map((r) => this.toEntity(r));
  }

  private async writeAllEntities(
    entities: RecurringExpenseEntity[],
  ): Promise<void> {
    await this.storage.writeCollection(
      COLLECTION_FILE,
      entities.map((e) => this.toStored(e)),
    );
  }

  async findAll(activeOnly = true): Promise<RecurringExpenseEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const filtered = activeOnly ? items.filter((e) => e.isActive) : items;
      return filtered.sort((a, b) => a.dueDay - b.dueDay);
    });
  }

  async findById(id: string): Promise<RecurringExpenseEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.find((e) => e.id === id) ?? null;
    });
  }

  async create(
    data: Omit<RecurringExpenseEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<RecurringExpenseEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const now = new Date().toISOString();
      const created: RecurringExpenseEntity = {
        ...data,
        estimatedAmount: roundMoney(data.estimatedAmount),
        id: randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      items.push(created);
      await this.writeAllEntities(items);
      return created;
    });
  }

  async update(
    id: string,
    patch: Partial<
      Pick<
        RecurringExpenseEntity,
        | 'description'
        | 'category'
        | 'currency'
        | 'estimatedAmount'
        | 'dueDay'
        | 'defaultAccountId'
        | 'isActive'
      >
    >,
  ): Promise<RecurringExpenseEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const idx = items.findIndex((e) => e.id === id);
      if (idx === -1) {
        return null;
      }
      const next: RecurringExpenseEntity = {
        ...items[idx],
        ...patch,
        estimatedAmount:
          patch.estimatedAmount !== undefined
            ? roundMoney(patch.estimatedAmount)
            : items[idx].estimatedAmount,
        updatedAt: new Date().toISOString(),
      };
      items[idx] = next;
      await this.writeAllEntities(items);
      return next;
    });
  }
}
