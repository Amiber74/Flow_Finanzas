import { InstallmentPlanEntity } from '../../common/domain/finance.types';

export const INSTALLMENT_PLAN_REPOSITORY = Symbol(
  'INSTALLMENT_PLAN_REPOSITORY',
);

export interface IInstallmentPlanRepository {
  findAll(activeOnly?: boolean): Promise<InstallmentPlanEntity[]>;
  findById(id: string): Promise<InstallmentPlanEntity | null>;
  findByCreditCardId(
    creditCardId: string,
    activeOnly?: boolean,
  ): Promise<InstallmentPlanEntity[]>;
  create(
    data: Omit<InstallmentPlanEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<InstallmentPlanEntity>;
  update(
    id: string,
    patch: Partial<
      Pick<
        InstallmentPlanEntity,
        | 'description'
        | 'category'
        | 'firstBillingPeriod'
        | 'firstBillingPeriodOverride'
        | 'endBillingPeriod'
        | 'isActive'
      >
    >,
  ): Promise<InstallmentPlanEntity | null>;
}
