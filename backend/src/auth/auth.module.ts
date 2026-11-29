import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  COLLECTION_STORAGE,
  ICollectionStorage,
} from '../common/persistence/collection-storage.interface';
import { CryptoService } from '../common/security/crypto.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthGuard } from './guards/auth.guard';
import { USER_REPOSITORY } from './interfaces/user-repository.interface';
import { JsonUserRepository } from './repositories/json-user.repository';
import { TokenService } from './token.service';

@Module({
  controllers: [AuthController],
  providers: [
    {
      provide: USER_REPOSITORY,
      inject: [COLLECTION_STORAGE, CryptoService],
      useFactory: (storage: ICollectionStorage, crypto: CryptoService) =>
        new JsonUserRepository(storage, crypto),
    },
    TokenService,
    AuthService,
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
  ],
  exports: [AuthService, TokenService],
})
export class AuthModule {}
