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
  CycleObligationEntity,
  ObligationStatus,
} from '../../common/domain/finance.types';
import { roundMoney } from '../../common/domain/money-date.utils';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import { ICycleObligationRepository } from '../interfaces/cycle-obligation-repository.interface';

const COLLECTION_FILE = 'cycle-obligations.json';

interface StoredCycleObligationRecord {
  id: string;
  payCycleId: string;
  recurringExpenseId: string | null;
  description: string;
  category: string;
  currency: Currency;
  estimatedAmount: string;
  paidAmount: string | null;
  dueDay: number;
  dueDate: string;
  status: ObligationStatus;
  paymentAccountId: string | null;
  transactionId: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class JsonCycleObligationRepository
  implements ICycleObligationRepository
{
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly crypto: CryptoService,
  ) {}

  private toStored(entity: CycleObligationEntity): StoredCycleObligationRecord {
    return {
      ...entity,
      estimatedAmount: encryptNumber(this.crypto, entity.estimatedAmount),
      paidAmount: encryptOptionalNumber(this.crypto, entity.paidAmount),
    };
  }

  private toEntity(record: StoredCycleObligationRecord): CycleObligationEntity {
    return {
      ...record,
      estimatedAmount: decryptNumber(this.crypto, record.estimatedAmount),
      paidAmount: decryptOptionalNumber(this.crypto, record.paidAmount),
    };
  }

  private async readAllEntities(): Promise<CycleObligationEntity[]> {
    const records =
      await this.storage.readCollection<StoredCycleObligationRecord>(
        COLLECTION_FILE,
      );
    return records.map((r) => this.toEntity(r));
  }

  private async writeAllEntities(
    entities: CycleObligationEntity[],
  ): Promise<void> {
    await this.storage.writeCollection(
      COLLECTION_FILE,
      entities.map((e) => this.toStored(e)),
    );
  }

  async findByCycleId(payCycleId: string): Promise<CycleObligationEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items
        .filter((o) => o.payCycleId === payCycleId)
        .sort(
          (a, b) =>
            a.dueDate.localeCompare(b.dueDate) ||
            a.description.localeCompare(b.description),
        );
    });
  }

  async findById(id: string): Promise<CycleObligationEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.find((o) => o.id === id) ?? null;
    });
  }

  async create(
    data: Omit<CycleObligationEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<CycleObligationEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const now = new Date().toISOString();
      const created: CycleObligationEntity = {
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

  async createMany(
    newItems: Array<Omit<CycleObligationEntity, 'id' | 'createdAt' | 'updatedAt'>>,
  ): Promise<CycleObligationEntity[]> {
    if (newItems.length === 0) {
      return [];
    }
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const now = new Date().toISOString();
      const createdList: CycleObligationEntity[] = newItems.map((data) => ({
        ...data,
        estimatedAmount: roundMoney(data.estimatedAmount),
        id: randomUUID(),
        createdAt: now,
        updatedAt: now,
      }));
      items.push(...createdList);
      await this.writeAllEntities(items);
      return createdList;
    });
  }

  async update(
    id: string,
    patch: Partial<
      Omit<CycleObligationEntity, 'id' | 'payCycleId' | 'createdAt'>
    >,
  ): Promise<CycleObligationEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const idx = items.findIndex((o) => o.id === id);
      if (idx === -1) {
        return null;
      }
      const next: CycleObligationEntity = {
        ...items[idx],
        ...patch,
        estimatedAmount:
          patch.estimatedAmount !== undefined
            ? roundMoney(patch.estimatedAmount)
            : items[idx].estimatedAmount,
        paidAmount:
          patch.paidAmount !== undefined && patch.paidAmount !== null
            ? roundMoney(patch.paidAmount)
            : patch.paidAmount === null
              ? null
              : items[idx].paidAmount,
        updatedAt: new Date().toISOString(),
      };
      items[idx] = next;
      await this.writeAllEntities(items);
      return next;
    });
  }

  async deleteById(id: string): Promise<CycleObligationEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const idx = items.findIndex((o) => o.id === id);
      if (idx === -1) {
        return null;
      }
      const [removed] = items.splice(idx, 1);
      await this.writeAllEntities(items);
      return removed;
    });
  }
}
