import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import {
  AdvisorMessageEntity,
  AdvisorMessageRole,
  AdvisorResponseMode,
  IAdvisorMessageRepository,
} from '../interfaces/advisor-message-repository.interface';

const COLLECTION_FILE = 'advisor-messages.json';
const MAX_MESSAGES_PER_USER = 60;

interface StoredAdvisorMessageRecord {
  id: string;
  userId: string;
  role: AdvisorMessageRole;
  content: string;
  mode: AdvisorResponseMode;
  createdAt: string;
}

@Injectable()
export class JsonAdvisorMessageRepository
  implements IAdvisorMessageRepository
{
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly crypto: CryptoService,
  ) {}

  private toStored(entity: AdvisorMessageEntity): StoredAdvisorMessageRecord {
    return {
      ...entity,
      content: this.crypto.encrypt(entity.content),
    };
  }

  private toEntity(record: StoredAdvisorMessageRecord): AdvisorMessageEntity {
    return {
      ...record,
      content: this.crypto.decrypt(record.content),
    };
  }

  async findByUserId(userId: string): Promise<AdvisorMessageEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const records =
        await this.storage.readCollection<StoredAdvisorMessageRecord>(
          COLLECTION_FILE,
        );
      return records
        .filter((record) => record.userId === userId)
        .map((record) => this.toEntity(record))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });
  }

  async append(
    data: Omit<AdvisorMessageEntity, 'id' | 'createdAt'>,
  ): Promise<AdvisorMessageEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const records =
        await this.storage.readCollection<StoredAdvisorMessageRecord>(
          COLLECTION_FILE,
        );

      const entity: AdvisorMessageEntity = {
        ...data,
        id: randomUUID(),
        createdAt: new Date().toISOString(),
      };

      const otherUserRecords = records.filter(
        (record) => record.userId !== data.userId,
      );
      const userRecords = records
        .filter((record) => record.userId === data.userId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      userRecords.push(this.toStored(entity));
      const trimmedUserRecords = userRecords.slice(-MAX_MESSAGES_PER_USER);

      await this.storage.writeCollection(COLLECTION_FILE, [
        ...otherUserRecords,
        ...trimmedUserRecords,
      ]);

      return entity;
    });
  }

  async clearByUserId(userId: string): Promise<number> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const records =
        await this.storage.readCollection<StoredAdvisorMessageRecord>(
          COLLECTION_FILE,
        );
      const remaining = records.filter((record) => record.userId !== userId);
      const removedCount = records.length - remaining.length;
      if (removedCount > 0) {
        await this.storage.writeCollection(COLLECTION_FILE, remaining);
      }
      return removedCount;
    });
  }
}
