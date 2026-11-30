import { Module } from '@nestjs/common';
import {
  COLLECTION_STORAGE,
  ICollectionStorage,
} from '../common/persistence/collection-storage.interface';
import { CryptoService } from '../common/security/crypto.service';
import { CreditCardsModule } from '../credit-cards/credit-cards.module';
import { DashboardModule } from '../dashboard/dashboard.module';
import { AdvisorInsightsService } from './advisor-insights.service';
import { AdvisorController } from './advisor.controller';
import { AdvisorService } from './advisor.service';
import { GeminiAdvisorClient } from './gemini-advisor.client';
import { ADVISOR_MESSAGE_REPOSITORY } from './interfaces/advisor-message-repository.interface';
import { JsonAdvisorMessageRepository } from './repositories/json-advisor-message.repository';

@Module({
  imports: [DashboardModule, CreditCardsModule],
  controllers: [AdvisorController],
  providers: [
    {
      provide: ADVISOR_MESSAGE_REPOSITORY,
      inject: [COLLECTION_STORAGE, CryptoService],
      useFactory: (storage: ICollectionStorage, crypto: CryptoService) =>
        new JsonAdvisorMessageRepository(storage, crypto),
    },
    AdvisorInsightsService,
    GeminiAdvisorClient,
    AdvisorService,
  ],
  exports: [AdvisorService],
})
export class AdvisorModule {}
