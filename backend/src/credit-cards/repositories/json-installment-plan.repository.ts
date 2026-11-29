import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  decryptNumber,
  encryptNumber,
} from '../../common/domain/crypto-storage.helpers';
import {
  Currency,
  InstallmentPlanEntity,
  PlanType,
} from '../../common/domain/finance.types';
import { roundMoney } from '../../common/domain/money-date.utils';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import { IInstallmentPlanRepository } from '../interfaces/installment-plan-repository.interface';

const COLLECTION_FILE = 'installment-plans.json';

interface StoredInstallmentPlanRecord {
  id: string;
  creditCardId: string;
  planType: PlanType;
  description: string;
  category: string;
  currency: Currency;
  purchaseDate: string;
  totalAmount: string;
  installmentAmount: string;
  totalInstallments: number;
  firstBillingPeriod: string;
  firstBillingPeriodOverride: string | null;
  endBillingPeriod: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class JsonInstallmentPlanRepository
  implements IInstallmentPlanRepository
{
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly crypto: CryptoService,
  ) {}

  private toStored(entity: InstallmentPlanEntity): StoredInstallmentPlanRecord {
    return {
      ...entity,
      description: this.crypto.encrypt(entity.description),
      totalAmount: encryptNumber(this.crypto, entity.totalAmount),
      installmentAmount: encryptNumber(this.crypto, entity.installmentAmount),
    };
  }

  private toEntity(record: StoredInstallmentPlanRecord): InstallmentPlanEntity {
    return {
      ...record,
      description: this.crypto.decrypt(record.description),
      totalAmount: decryptNumber(this.crypto, record.totalAmount),
      installmentAmount: decryptNumber(this.crypto, record.installmentAmount),
    };
  }

  private async readAllEntities(): Promise<InstallmentPlanEntity[]> {
    const records =
      await this.storage.readCollection<StoredInstallmentPlanRecord>(
        COLLECTION_FILE,
      );
    return records.map((r) => this.toEntity(r));
  }

  private async writeAllEntities(
    entities: InstallmentPlanEntity[],
  ): Promise<void> {
    await this.storage.writeCollection(
      COLLECTION_FILE,
      entities.map((e) => this.toStored(e)),
    );
  }

  async findAll(activeOnly = true): Promise<InstallmentPlanEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return activeOnly ? items.filter((p) => p.isActive) : items;
    });
  }

  async findById(id: string): Promise<InstallmentPlanEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.find((p) => p.id === id) ?? null;
    });
  }

  async findByCreditCardId(
    creditCardId: string,
    activeOnly = true,
  ): Promise<InstallmentPlanEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.filter(
        (p) =>
          p.creditCardId === creditCardId && (!activeOnly || p.isActive),
      );
    });
  }

  async create(
    data: Omit<InstallmentPlanEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<InstallmentPlanEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const now = new Date().toISOString();
      const created: InstallmentPlanEntity = {
        ...data,
        totalAmount: roundMoney(data.totalAmount),
        installmentAmount: roundMoney(data.installmentAmount),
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
        InstallmentPlanEntity,
        | 'description'
        | 'category'
        | 'firstBillingPeriod'
        | 'firstBillingPeriodOverride'
        | 'endBillingPeriod'
        | 'isActive'
      >
    >,
  ): Promise<InstallmentPlanEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const idx = items.findIndex((p) => p.id === id);
      if (idx === -1) {
        return null;
      }
      const next: InstallmentPlanEntity = {
        ...items[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      items[idx] = next;
      await this.writeAllEntities(items);
      return next;
    });
  }
}
