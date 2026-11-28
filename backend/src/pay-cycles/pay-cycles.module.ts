import { Module } from '@nestjs/common';
import { CreditCardsModule } from '../credit-cards/credit-cards.module';
import { PayCyclesController } from './pay-cycles.controller';
import { PayCyclesService } from './pay-cycles.service';

@Module({
  imports: [CreditCardsModule],
  controllers: [PayCyclesController],
  providers: [PayCyclesService],
  exports: [PayCyclesService],
})
export class PayCyclesModule {}
