import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import {
  IUserRepository,
  UserEntity,
} from '../interfaces/user-repository.interface';

const COLLECTION_FILE = 'users.json';

interface StoredUserRecord {
  id: string;
  username: string;
  usernameBlindIndex: string;
  passwordHash: string;
  mustChangePassword: boolean;
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

@Injectable()
export class JsonUserRepository implements IUserRepository {
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly crypto: CryptoService,
  ) {}

  private toStored(entity: UserEntity): StoredUserRecord {
    return {
      ...entity,
      username: this.crypto.encrypt(entity.username),
    };
  }

  private toEntity(record: StoredUserRecord): UserEntity {
    return {
      ...record,
      username: this.crypto.decrypt(record.username),
    };
  }

  private async readAllRecords(): Promise<StoredUserRecord[]> {
    return this.storage.readCollection<StoredUserRecord>(COLLECTION_FILE);
  }

  async count(): Promise<number> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const records = await this.readAllRecords();
      return records.length;
    });
  }

  async findById(id: string): Promise<UserEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const records = await this.readAllRecords();
      const found = records.find((u) => u.id === id);
      return found ? this.toEntity(found) : null;
    });
  }

  async findByUsernameBlindIndex(
    blindIndex: string,
  ): Promise<UserEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const records = await this.readAllRecords();
      const found = records.find((u) => u.usernameBlindIndex === blindIndex);
      return found ? this.toEntity(found) : null;
    });
  }

  async create(
    data: Omit<UserEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<UserEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const records = await this.readAllRecords();
      if (
        records.some((u) => u.usernameBlindIndex === data.usernameBlindIndex)
      ) {
        throw new ConflictException('El usuario ya existe.');
      }

      const now = new Date().toISOString();
      const entity: UserEntity = {
        ...data,
        id: randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      records.push(this.toStored(entity));
      await this.storage.writeCollection(COLLECTION_FILE, records);
      return entity;
    });
  }

  async update(
    id: string,
    patch: Partial<
      Pick<
        UserEntity,
        'passwordHash' | 'mustChangePassword' | 'tokenVersion' | 'lastLoginAt'
      >
    >,
  ): Promise<UserEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const records = await this.readAllRecords();
      const index = records.findIndex((u) => u.id === id);
      if (index < 0) {
        throw new NotFoundException(`Usuario "${id}" no encontrado.`);
      }

      const current = this.toEntity(records[index]);
      const updated: UserEntity = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      records[index] = this.toStored(updated);
      await this.storage.writeCollection(COLLECTION_FILE, records);
      return updated;
    });
  }
}
