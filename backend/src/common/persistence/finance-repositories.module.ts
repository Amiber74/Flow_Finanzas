import { Global, Module } from '@nestjs/common';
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
import {
  COLLECTION_STORAGE,
  ICollectionStorage,
} from './collection-storage.interface';

function repoFactory<T>(
  RepoClass: new (storage: ICollectionStorage, crypto: CryptoService) => T,
) {
  return (storage: ICollectionStorage, crypto: CryptoService): T =>
    new RepoClass(storage, crypto);
}

const repositoryProviders = [
  {
    provide: ACCOUNT_REPOSITORY,
    inject: [COLLECTION_STORAGE, CryptoService],
    useFactory: repoFactory(JsonAccountRepository),
  },
  {
    provide: TRANSACTION_REPOSITORY,
    inject: [COLLECTION_STORAGE, CryptoService],
    useFactory: repoFactory(JsonTransactionRepository),
  },
  {
    provide: CREDIT_CARD_REPOSITORY,
    inject: [COLLECTION_STORAGE, CryptoService],
    useFactory: repoFactory(JsonCreditCardRepository),
  },
  {
    provide: INSTALLMENT_PLAN_REPOSITORY,
    inject: [COLLECTION_STORAGE, CryptoService],
    useFactory: repoFactory(JsonInstallmentPlanRepository),
  },
  {
    provide: CARD_STATEMENT_PAYMENT_REPOSITORY,
    inject: [COLLECTION_STORAGE, CryptoService],
    useFactory: repoFactory(JsonCardStatementPaymentRepository),
  },
  {
    provide: RECURRING_EXPENSE_REPOSITORY,
    inject: [COLLECTION_STORAGE, CryptoService],
    useFactory: repoFactory(JsonRecurringExpenseRepository),
  },
  {
    provide: SAVINGS_RULE_REPOSITORY,
    inject: [COLLECTION_STORAGE, CryptoService],
    useFactory: repoFactory(JsonSavingsRuleRepository),
  },
  {
    provide: SAVINGS_ALLOCATION_REPOSITORY,
    inject: [COLLECTION_STORAGE, CryptoService],
    useFactory: repoFactory(JsonSavingsAllocationRepository),
  },
  {
    provide: PAY_CYCLE_REPOSITORY,
    inject: [COLLECTION_STORAGE, CryptoService],
    useFactory: repoFactory(JsonPayCycleRepository),
  },
  {
    provide: CYCLE_OBLIGATION_REPOSITORY,
    inject: [COLLECTION_STORAGE, CryptoService],
    useFactory: repoFactory(JsonCycleObligationRepository),
  },
  {
    provide: CATEGORY_REPOSITORY,
    inject: [COLLECTION_STORAGE, CryptoService],
    useFactory: repoFactory(JsonCategoryRepository),
  },
];

@Global()
@Module({
  providers: repositoryProviders,
  exports: repositoryProviders,
})
export class FinanceRepositoriesModule {}
