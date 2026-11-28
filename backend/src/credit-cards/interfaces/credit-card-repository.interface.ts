import { CreditCardEntity } from '../../common/domain/finance.types';

export const CREDIT_CARD_REPOSITORY = Symbol('CREDIT_CARD_REPOSITORY');

export interface ICreditCardRepository {
  findAll(activeOnly?: boolean): Promise<CreditCardEntity[]>;
  findById(id: string): Promise<CreditCardEntity | null>;
  create(
    data: Omit<CreditCardEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<CreditCardEntity>;
  update(
    id: string,
    patch: Partial<
      Pick<
        CreditCardEntity,
        | 'name'
        | 'brand'
        | 'lastFourDigits'
        | 'closingDay'
        | 'dueDay'
        | 'creditLimitArs'
        | 'creditLimitUsd'
        | 'isActive'
      >
    >,
  ): Promise<CreditCardEntity | null>;
}
