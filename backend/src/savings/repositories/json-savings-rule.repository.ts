import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  decryptNumber,
  encryptNumber,
} from '../../common/domain/crypto-storage.helpers';
import {
  Currency,
  SavingsRuleEntity,
  SavingsRuleMode,
} from '../../common/domain/finance.types';
import { roundMoney } from '../../common/domain/money-date.utils';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import { ISavingsRuleRepository } from '../interfaces/savings-rule-repository.interface';

const COLLECTION_FILE = 'savings-rules.json';

interface StoredSavingsRuleRecord {
  id: string;
  name: string;
  currency: Currency;
  targetCurrency?: Currency;
  mode: SavingsRuleMode;
  value: string;
  sourceAccountId: string | null;
  targetSavingsAccountId: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class JsonSavingsRuleRepository implements ISavingsRuleRepository {
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly crypto: CryptoService,
  ) {}

  private toStored(entity: SavingsRuleEntity): StoredSavingsRuleRecord {
    return {
      ...entity,
      value: encryptNumber(this.crypto, entity.value),
    };
  }

  private toEntity(record: StoredSavingsRuleRecord): SavingsRuleEntity {
    return {
      ...record,
      targetCurrency: record.targetCurrency ?? record.currency,
      value: decryptNumber(this.crypto, record.value),
    };
  }

  private async readAllEntities(): Promise<SavingsRuleEntity[]> {
    const records =
      await this.storage.readCollection<StoredSavingsRuleRecord>(
        COLLECTION_FILE,
      );
    return records.map((r) => this.toEntity(r));
  }

  private async writeAllEntities(entities: SavingsRuleEntity[]): Promise<void> {
    await this.storage.writeCollection(
      COLLECTION_FILE,
      entities.map((e) => this.toStored(e)),
    );
  }

  async findAll(activeOnly = true): Promise<SavingsRuleEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return activeOnly ? items.filter((r) => r.isActive) : items;
    });
  }

  async findById(id: string): Promise<SavingsRuleEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.find((r) => r.id === id) ?? null;
    });
  }

  async create(
    data: Omit<SavingsRuleEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<SavingsRuleEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const now = new Date().toISOString();
      const created: SavingsRuleEntity = {
        ...data,
        value: roundMoney(data.value),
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
        SavingsRuleEntity,
        | 'name'
        | 'currency'
        | 'targetCurrency'
        | 'mode'
        | 'value'
        | 'sourceAccountId'
        | 'targetSavingsAccountId'
        | 'isActive'
      >
    >,
  ): Promise<SavingsRuleEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const idx = items.findIndex((r) => r.id === id);
      if (idx === -1) {
        return null;
      }
      const next: SavingsRuleEntity = {
        ...items[idx],
        ...patch,
        value:
          patch.value !== undefined
            ? roundMoney(patch.value)
            : items[idx].value,
        updatedAt: new Date().toISOString(),
      };
      items[idx] = next;
      await this.writeAllEntities(items);
      return next;
    });
  }
}
