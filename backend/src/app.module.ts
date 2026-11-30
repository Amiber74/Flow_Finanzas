import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AccountsModule } from './accounts/accounts.module';
import { AdvisorModule } from './advisor/advisor.module';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { FinanceRepositoriesModule } from './common/persistence/finance-repositories.module';
import { PersistenceModule } from './common/persistence/persistence.module';
import { SecurityModule } from './common/security/security.module';
import { CreditCardsModule } from './credit-cards/credit-cards.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { HealthModule } from './health/health.module';
import { PayCyclesModule } from './pay-cycles/pay-cycles.module';
import { RecurringExpensesModule } from './recurring-expenses/recurring-expenses.module';
import { SavingsModule } from './savings/savings.module';
import { TransactionsModule } from './transactions/transactions.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PersistenceModule,
    SecurityModule,
    FinanceRepositoriesModule,
    AuthModule,
    HealthModule,
    AccountsModule,
    CategoriesModule,
    CreditCardsModule,
    RecurringExpensesModule,
    SavingsModule,
    PayCyclesModule,
    TransactionsModule,
    DashboardModule,
    AdvisorModule,
  ],
})
export class AppModule {}
