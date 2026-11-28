import { RecurringExpenseEntity } from '../../common/domain/finance.types';

export const RECURRING_EXPENSE_REPOSITORY = Symbol(
  'RECURRING_EXPENSE_REPOSITORY',
);

export interface IRecurringExpenseRepository {
  findAll(activeOnly?: boolean): Promise<RecurringExpenseEntity[]>;
  findById(id: string): Promise<RecurringExpenseEntity | null>;
  create(
    data: Omit<RecurringExpenseEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<RecurringExpenseEntity>;
  update(
    id: string,
    patch: Partial<
      Pick<
        RecurringExpenseEntity,
        | 'description'
        | 'category'
        | 'currency'
        | 'estimatedAmount'
        | 'dueDay'
        | 'defaultAccountId'
        | 'isActive'
      >
    >,
  ): Promise<RecurringExpenseEntity | null>;
}
