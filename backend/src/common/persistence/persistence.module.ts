import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  COLLECTION_STORAGE,
  ICollectionStorage,
  normalizeDbDriver,
} from './collection-storage.interface';
import { JsonStorageService } from './json-storage.service';
import { PostgresStorageService } from './postgres-storage.service';

@Global()
@Module({
  providers: [
    JsonStorageService,
    PostgresStorageService,
    {
      provide: COLLECTION_STORAGE,
      inject: [ConfigService, JsonStorageService, PostgresStorageService],
      useFactory: (
        configService: ConfigService,
        jsonStorage: JsonStorageService,
        postgresStorage: PostgresStorageService,
      ): ICollectionStorage => {
        const driver = normalizeDbDriver(
          configService.get<string>('DB_DRIVER'),
        );
        return driver === 'postgres' ? postgresStorage : jsonStorage;
      },
    },
  ],
  exports: [COLLECTION_STORAGE, JsonStorageService, PostgresStorageService],
})
export class PersistenceModule {}
