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
  TransactionEntity,
  TransactionType,
} from '../../common/domain/finance.types';
import { roundMoney } from '../../common/domain/money-date.utils';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import {
  ITransactionRepository,
  TransactionFilter,
} from '../interfaces/transaction-repository.interface';

const COLLECTION_FILE = 'transactions.json';

interface StoredTransactionRecord {
  id: string;
  payCycleId: string | null;
  type: TransactionType;
  currency: Currency;
  amount: string;
  description: string;
  category: string;
  fromAccountId: string | null;
  toAccountId: string | null;
  creditCardId: string | null;
  installmentPlanId: string | null;
  exchangeRate: string | null;
  exchangeGroupId: string | null;
  occurredAt: string;
  createdAt: string;
}

@Injectable()
export class JsonTransactionRepository implements ITransactionRepository {
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly crypto: CryptoService,
  ) {}

  private toStored(entity: TransactionEntity): StoredTransactionRecord {
    return {
      ...entity,
      amount: encryptNumber(this.crypto, entity.amount),
      description: this.crypto.encrypt(entity.description),
      exchangeRate: encryptOptionalNumber(this.crypto, entity.exchangeRate),
    };
  }

  private toEntity(record: StoredTransactionRecord): TransactionEntity {
    return {
      ...record,
      amount: decryptNumber(this.crypto, record.amount),
      description: this.crypto.decrypt(record.description),
      exchangeRate: decryptOptionalNumber(this.crypto, record.exchangeRate),
    };
  }

  private async readAllEntities(): Promise<TransactionEntity[]> {
    const records =
      await this.storage.readCollection<StoredTransactionRecord>(
        COLLECTION_FILE,
      );
    return records.map((r) => this.toEntity(r));
  }

  private async writeAllEntities(entities: TransactionEntity[]): Promise<void> {
    await this.storage.writeCollection(
      COLLECTION_FILE,
      entities.map((e) => this.toStored(e)),
    );
  }

  async findAll(filter: TransactionFilter = {}): Promise<TransactionEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      let items = await this.readAllEntities();
      if (filter.payCycleId) {
        items = items.filter((t) => t.payCycleId === filter.payCycleId);
      }
      if (filter.currency) {
        items = items.filter((t) => t.currency === filter.currency);
      }
      if (filter.type) {
        items = items.filter((t) => t.type === filter.type);
      }
      if (filter.accountId) {
        items = items.filter(
          (t) =>
            t.fromAccountId === filter.accountId ||
            t.toAccountId === filter.accountId,
        );
      }
      items.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt));
      if (filter.limit && filter.limit > 0) {
        items = items.slice(0, filter.limit);
      }
      return items;
    });
  }

  async findById(id: string): Promise<TransactionEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.find((t) => t.id === id) ?? null;
    });
  }

  async create(
    data: Omit<TransactionEntity, 'id' | 'createdAt'>,
  ): Promise<TransactionEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const created: TransactionEntity = {
        ...data,
        amount: roundMoney(data.amount),
        id: randomUUID(),
        createdAt: new Date().toISOString(),
      };
      items.push(created);
      await this.writeAllEntities(items);
      return created;
    });
  }

  async createMany(
    newItems: Array<Omit<TransactionEntity, 'id' | 'createdAt'>>,
  ): Promise<TransactionEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const now = new Date().toISOString();
      const createdList = newItems.map((data) => ({
        ...data,
        amount: roundMoney(data.amount),
        id: randomUUID(),
        createdAt: now,
      }));
      items.push(...createdList);
      await this.writeAllEntities(items);
      return createdList;
    });
  }

  async deleteById(id: string): Promise<TransactionEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const idx = items.findIndex((t) => t.id === id);
      if (idx === -1) {
        return null;
      }
      const [removed] = items.splice(idx, 1);
      await this.writeAllEntities(items);
      return removed;
    });
  }
}
