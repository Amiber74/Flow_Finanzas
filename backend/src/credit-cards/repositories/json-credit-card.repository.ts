import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  decryptOptionalNumber,
  encryptOptionalNumber,
} from '../../common/domain/crypto-storage.helpers';
import { CardBrand, CreditCardEntity } from '../../common/domain/finance.types';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import { ICreditCardRepository } from '../interfaces/credit-card-repository.interface';

const COLLECTION_FILE = 'credit-cards.json';

interface StoredCreditCardRecord {
  id: string;
  name: string;
  brand: CardBrand;
  lastFourDigits: string;
  closingDay: number;
  dueDay: number;
  creditLimitArs: string | null;
  creditLimitUsd: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class JsonCreditCardRepository implements ICreditCardRepository {
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly crypto: CryptoService,
  ) {}

  private toStored(entity: CreditCardEntity): StoredCreditCardRecord {
    return {
      ...entity,
      lastFourDigits: this.crypto.encrypt(entity.lastFourDigits),
      creditLimitArs: encryptOptionalNumber(this.crypto, entity.creditLimitArs),
      creditLimitUsd: encryptOptionalNumber(this.crypto, entity.creditLimitUsd),
    };
  }

  private toEntity(record: StoredCreditCardRecord): CreditCardEntity {
    return {
      ...record,
      lastFourDigits: this.crypto.decrypt(record.lastFourDigits),
      creditLimitArs: decryptOptionalNumber(this.crypto, record.creditLimitArs),
      creditLimitUsd: decryptOptionalNumber(this.crypto, record.creditLimitUsd),
    };
  }

  private async readAllEntities(): Promise<CreditCardEntity[]> {
    const records =
      await this.storage.readCollection<StoredCreditCardRecord>(
        COLLECTION_FILE,
      );
    return records.map((r) => this.toEntity(r));
  }

  private async writeAllEntities(entities: CreditCardEntity[]): Promise<void> {
    await this.storage.writeCollection(
      COLLECTION_FILE,
      entities.map((e) => this.toStored(e)),
    );
  }

  async findAll(activeOnly = true): Promise<CreditCardEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return activeOnly ? items.filter((c) => c.isActive) : items;
    });
  }

  async findById(id: string): Promise<CreditCardEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.find((c) => c.id === id) ?? null;
    });
  }

  async create(
    data: Omit<CreditCardEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<CreditCardEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const now = new Date().toISOString();
      const created: CreditCardEntity = {
        ...data,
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
        CreditCardEntity,
        | 'name'
        | 'brand'
        | 'lastFourDigits'
        | 'closingDay'
        | 'dueDay'
        | 'creditLimitArs'
        | 'creditLimitUsd'
        | 'isActive'
      >
    >,
  ): Promise<CreditCardEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const idx = items.findIndex((c) => c.id === id);
      if (idx === -1) {
        return null;
      }
      const next: CreditCardEntity = {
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
