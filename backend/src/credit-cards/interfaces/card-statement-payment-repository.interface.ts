import {
  CardStatementPaymentEntity,
  Currency,
} from '../../common/domain/finance.types';

export const CARD_STATEMENT_PAYMENT_REPOSITORY = Symbol(
  'CARD_STATEMENT_PAYMENT_REPOSITORY',
);

export interface ICardStatementPaymentRepository {
  findAll(): Promise<CardStatementPaymentEntity[]>;
  findByPeriod(period: string): Promise<CardStatementPaymentEntity[]>;
  findByCardPeriodCurrency(
    creditCardId: string,
    period: string,
    currency: Currency,
  ): Promise<CardStatementPaymentEntity | null>;
  create(
    data: Omit<CardStatementPaymentEntity, 'id'>,
  ): Promise<CardStatementPaymentEntity>;
}
