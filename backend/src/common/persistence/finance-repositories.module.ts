import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ACCOUNT_REPOSITORY } from '../../accounts/interfaces/account-repository.interface';
import { JsonAccountRepository } from '../../accounts/repositories/json-account.repository';
import { CATEGORY_REPOSITORY } from '../../categories/interfaces/category-repository.interface';
import { JsonCategoryRepository } from '../../categories/repositories/json-category.repository';
import { CARD_STATEMENT_PAYMENT_REPOSITORY } from '../../credit-cards/interfaces/card-statement-payment-repository.interface';
import { CREDIT_CARD_REPOSITORY } from '../../credit-cards/interfaces/credit-card-repository.interface';
import { INSTALLMENT_PLAN_REPOSITORY } from '../../credit-cards/interfaces/installment-plan-repository.interface';
import { JsonCardStatementPaymentRepository } from '../../credit-cards/repositories/json-card-statement-payment.repository';
import { JsonCreditCardRepository } from '../../credit-cards/repositories/json-credit-card.repository';
import { JsonInstallmentPlanRepository } from '../../credit-cards/repositories/json-installment-plan.repository';
import { CYCLE_OBLIGATION_REPOSITORY } from '../../pay-cycles/interfaces/cycle-obligation-repository.interface';
import { PAY_CYCLE_REPOSITORY } from '../../pay-cycles/interfaces/pay-cycle-repository.interface';
import { JsonCycleObligationRepository } from '../../pay-cycles/repositories/json-cycle-obligation.repository';
import { JsonPayCycleRepository } from '../../pay-cycles/repositories/json-pay-cycle.repository';
import { RECURRING_EXPENSE_REPOSITORY } from '../../recurring-expenses/interfaces/recurring-expense-repository.interface';
import { JsonRecurringExpenseRepository } from '../../recurring-expenses/repositories/json-recurring-expense.repository';
import { SAVINGS_ALLOCATION_REPOSITORY } from '../../savings/interfaces/savings-allocation-repository.interface';
import { SAVINGS_RULE_REPOSITORY } from '../../savings/interfaces/savings-rule-repository.interface';
import { JsonSavingsAllocationRepository } from '../../savings/repositories/json-savings-allocation.repository';
import { JsonSavingsRuleRepository } from '../../savings/repositories/json-savings-rule.repository';
import { TRANSACTION_REPOSITORY } from '../../transactions/interfaces/transaction-repository.interface';
import { JsonTransactionRepository } from '../../transactions/repositories/json-transaction.repository';
import { CryptoService } from '../security/crypto.service';
import { JsonStorageService } from './json-storage.service';

function ensureJsonDriver(configService: ConfigService): void {
  const driver = (configService.get<string>('DB_DRIVER') || 'json')
    .trim()
    .toLowerCase();
  if (driver !== 'json') {
    throw new Error(
      `DB_DRIVER="${driver}" aún no tiene adaptador configurado. Usa DB_DRIVER=json.`,
    );
  }
}

function jsonRepoFactory<T>(
  RepoClass: new (storage: JsonStorageService, crypto: CryptoService) => T,
) {
  return (
    configService: ConfigService,
    storage: JsonStorageService,
    crypto: CryptoService,
  ): T => {
    ensureJsonDriver(configService);
    return new RepoClass(storage, crypto);
  };
}

const repositoryProviders = [
  {
    provide: ACCOUNT_REPOSITORY,
    inject: [ConfigService, JsonStorageService, CryptoService],
    useFactory: jsonRepoFactory(JsonAccountRepository),
  },
  {
    provide: TRANSACTION_REPOSITORY,
    inject: [ConfigService, JsonStorageService, CryptoService],
    useFactory: jsonRepoFactory(JsonTransactionRepository),
  },
  {
    provide: CREDIT_CARD_REPOSITORY,
    inject: [ConfigService, JsonStorageService, CryptoService],
    useFactory: jsonRepoFactory(JsonCreditCardRepository),
  },
  {
    provide: INSTALLMENT_PLAN_REPOSITORY,
    inject: [ConfigService, JsonStorageService, CryptoService],
    useFactory: jsonRepoFactory(JsonInstallmentPlanRepository),
  },
  {
    provide: CARD_STATEMENT_PAYMENT_REPOSITORY,
    inject: [ConfigService, JsonStorageService, CryptoService],
    useFactory: jsonRepoFactory(JsonCardStatementPaymentRepository),
  },
  {
    provide: RECURRING_EXPENSE_REPOSITORY,
    inject: [ConfigService, JsonStorageService, CryptoService],
    useFactory: jsonRepoFactory(JsonRecurringExpenseRepository),
  },
  {
    provide: SAVINGS_RULE_REPOSITORY,
    inject: [ConfigService, JsonStorageService, CryptoService],
    useFactory: jsonRepoFactory(JsonSavingsRuleRepository),
  },
  {
    provide: SAVINGS_ALLOCATION_REPOSITORY,
    inject: [ConfigService, JsonStorageService, CryptoService],
    useFactory: jsonRepoFactory(JsonSavingsAllocationRepository),
  },
  {
    provide: PAY_CYCLE_REPOSITORY,
    inject: [ConfigService, JsonStorageService, CryptoService],
    useFactory: jsonRepoFactory(JsonPayCycleRepository),
  },
  {
    provide: CYCLE_OBLIGATION_REPOSITORY,
    inject: [ConfigService, JsonStorageService, CryptoService],
    useFactory: jsonRepoFactory(JsonCycleObligationRepository),
  },
  {
    provide: CATEGORY_REPOSITORY,
    inject: [ConfigService, JsonStorageService, CryptoService],
    useFactory: jsonRepoFactory(JsonCategoryRepository),
  },
];

@Global()
@Module({
  providers: repositoryProviders,
  exports: repositoryProviders,
})
export class FinanceRepositoriesModule {}
