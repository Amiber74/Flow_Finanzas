import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  decryptNumber,
  encryptNumber,
} from '../../common/domain/crypto-storage.helpers';
import {
  CardStatementPaymentEntity,
  Currency,
} from '../../common/domain/finance.types';
import { roundMoney } from '../../common/domain/money-date.utils';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import { ICardStatementPaymentRepository } from '../interfaces/card-statement-payment-repository.interface';

const COLLECTION_FILE = 'card-statement-payments.json';

interface StoredCardStatementPaymentRecord {
  id: string;
  creditCardId: string;
  period: string;
  currency: Currency;
  projectedAmount: string;
  paidAmount: string;
  accountId: string;
  transactionId: string;
  paidAt: string;
}

@Injectable()
export class JsonCardStatementPaymentRepository
  implements ICardStatementPaymentRepository
{
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly crypto: CryptoService,
  ) {}

  private toStored(
    entity: CardStatementPaymentEntity,
  ): StoredCardStatementPaymentRecord {
    return {
      ...entity,
      projectedAmount: encryptNumber(this.crypto, entity.projectedAmount),
      paidAmount: encryptNumber(this.crypto, entity.paidAmount),
    };
  }

  private toEntity(
    record: StoredCardStatementPaymentRecord,
  ): CardStatementPaymentEntity {
    return {
      ...record,
      projectedAmount: decryptNumber(this.crypto, record.projectedAmount),
      paidAmount: decryptNumber(this.crypto, record.paidAmount),
    };
  }

  private async readAllEntities(): Promise<CardStatementPaymentEntity[]> {
    const records =
      await this.storage.readCollection<StoredCardStatementPaymentRecord>(
        COLLECTION_FILE,
      );
    return records.map((r) => this.toEntity(r));
  }

  private async writeAllEntities(
    entities: CardStatementPaymentEntity[],
  ): Promise<void> {
    await this.storage.writeCollection(
      COLLECTION_FILE,
      entities.map((e) => this.toStored(e)),
    );
  }

  async findAll(): Promise<CardStatementPaymentEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      return this.readAllEntities();
    });
  }

  async findByPeriod(period: string): Promise<CardStatementPaymentEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return items.filter((p) => p.period === period);
    });
  }

  async findByCardPeriodCurrency(
    creditCardId: string,
    period: string,
    currency: Currency,
  ): Promise<CardStatementPaymentEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      return (
        items.find(
          (p) =>
            p.creditCardId === creditCardId &&
            p.period === period &&
            p.currency === currency,
        ) ?? null
      );
    });
  }

  async create(
    data: Omit<CardStatementPaymentEntity, 'id'>,
  ): Promise<CardStatementPaymentEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readAllEntities();
      const created: CardStatementPaymentEntity = {
        ...data,
        projectedAmount: roundMoney(data.projectedAmount),
        paidAmount: roundMoney(data.paidAmount),
        id: randomUUID(),
      };
      items.push(created);
      await this.writeAllEntities(items);
      return created;
    });
  }
}
