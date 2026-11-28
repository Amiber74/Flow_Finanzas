import { SavingsRuleEntity } from '../../common/domain/finance.types';

export const SAVINGS_RULE_REPOSITORY = Symbol('SAVINGS_RULE_REPOSITORY');

export interface ISavingsRuleRepository {
  findAll(activeOnly?: boolean): Promise<SavingsRuleEntity[]>;
  findById(id: string): Promise<SavingsRuleEntity | null>;
  create(
    data: Omit<SavingsRuleEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<SavingsRuleEntity>;
  update(
    id: string,
    patch: Partial<
      Pick<
        SavingsRuleEntity,
        | 'name'
        | 'currency'
        | 'targetCurrency'
        | 'mode'
        | 'value'
        | 'sourceAccountId'
        | 'targetSavingsAccountId'
        | 'isActive'
      >
    >,
  ): Promise<SavingsRuleEntity | null>;
}
