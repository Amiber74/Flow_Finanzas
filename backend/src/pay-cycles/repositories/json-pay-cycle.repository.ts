import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  decryptNumber,
  decryptOptionalNumber,
  encryptNumber,
  encryptOptionalNumber,
} from '../../common/domain/crypto-storage.helpers';
import {
  CycleCloseAction,
  PayCycleEntity,
  PayCycleStatus,
} from '../../common/domain/finance.types';
import { roundMoney } from '../../common/domain/money-date.utils';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import { IPayCycleRepository } from '../interfaces/pay-cycle-repository.interface';

const COLLECTION_FILE = 'pay-cycles.json';

interface StoredPayCycleRecord {
  id: string;
  period: string;
  status: PayCycleStatus;
  startDate: string;
  closedAt: string | null;
  initialRolloverArs: string;
  initialRolloverUsd: string;
  salaryAmountArs: string;
  salaryAmountUsd: string;
  salaryAccountIdArs: string | null;
  salaryAccountIdUsd: string | null;
  closeAction: CycleCloseAction | null;
  closingRolloverArs: string | null;
  closingRolloverUsd: string | null;
  sweptToSavingsArs: string | null;
  sweptToSavingsUsd: string | null;
  sweepTargetAccountIdArs: string | null;
  sweepTargetAccountIdUsd: string | null;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class JsonPayCycleRepository implements IPayCycleRepository {
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly crypto: CryptoService,
  ) {}

  private toStored(entity: PayCycleEntity): StoredPayCycleRecord {
    return {
      ...entity,
      initialRolloverArs: encryptNumber(this.crypto, entity.initialRolloverArs),
      initialRolloverUsd: encryptNumber(this.crypto, entity.initialRolloverUsd),
      salaryAmountArs: encryptNumber(this.crypto, entity.salaryAmountArs),
      salaryAmountUsd: encryptNumber(this.crypto, entity.salaryAmountUsd),
      closingRolloverArs: encryptOptionalNumber(
        this.crypto,
        entity.closingRolloverArs,
      ),
      closingRolloverUsd: encryptOptionalNumber(
        this.crypto,
        entity.closingRolloverUsd,
      ),
      sweptToSavingsArs: encryptOptionalNumber(
        this.crypto,
        entity.sweptToSavingsArs,
      ),
      sweptToSavingsUsd: encryptOptionalNumber(
        this.crypto,
        entity.sweptToSavingsUsd,
      ),
    };
  }

  private toEntity(record: StoredPayCycleRecord): PayCycleEntity {
    return {
      ...record,
      initialRolloverArs: decryptNumber(this.crypto, record.initialRolloverArs),
      initialRolloverUsd: decryptNumber(this.crypto, record.initialRolloverUsd),
      salaryAmountArs: decryptNumber(this.crypto, record.salaryAmountArs),
      salaryAmountUsd: decryptNumber(this.crypto, record.salaryAmountUsd),
      closingRolloverArs: decryptOptionalNumber(
        this.crypto,
        record.closingRolloverArs,
      ),
      closingRolloverUsd: decryptOptionalNumber(
        this.crypto,
        record.closingRolloverUsd,
      ),
      sweptToSavingsArs: decryptOptionalNumber(
        this.crypto,
        record.sweptToSavingsArs,
      ),
      sweptToSavingsUsd: decryptOptionalNumber(
        this.crypto,
        record.sweptToSavingsUsd,
      ),
    };
  }

  private async readAllEntities(): Promise<PayCycleEntity[]> {
    const records =
      await this.storage.readCollection<StoredPayCycleRecord>(COLLECTION_FILE);
    return records.map((r) => this.toEntity(r));
  }

  private async writeAllEntities(entities: PayCycleEntity[]): Promise<void> {
    await this.storage.writeCollection(
      COLLECTION_FILE,
      entities.map((e) => this.toStored(e)),
    );
  }

  async findAll(): Promise<PayCycleEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.sort((a, b) => b.period.localeCompare(a.period));
    });
  }

  async findOpen(): Promise<PayCycleEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.find((c) => c.status === PayCycleStatus.OPEN) ?? null;
    });
  }

  async findById(id: string): Promise<PayCycleEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.find((c) => c.id === id) ?? null;
    });
  }

  async findByPeriod(period: string): Promise<PayCycleEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.find((c) => c.period === period) ?? null;
    });
  }

  async create(
    data: Omit<PayCycleEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<PayCycleEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const now = new Date().toISOString();
      const created: PayCycleEntity = {
        ...data,
        initialRolloverArs: roundMoney(data.initialRolloverArs),
        initialRolloverUsd: roundMoney(data.initialRolloverUsd),
        salaryAmountArs: roundMoney(data.salaryAmountArs),
        salaryAmountUsd: roundMoney(data.salaryAmountUsd),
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
    patch: Partial<Omit<PayCycleEntity, 'id' | 'createdAt'>>,
  ): Promise<PayCycleEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const idx = items.findIndex((c) => c.id === id);
      if (idx === -1) {
        return null;
      }
      const next: PayCycleEntity = {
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
