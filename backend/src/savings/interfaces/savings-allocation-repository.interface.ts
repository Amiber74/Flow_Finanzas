import { SavingsAllocationEntity } from '../../common/domain/finance.types';

export const SAVINGS_ALLOCATION_REPOSITORY = Symbol(
  'SAVINGS_ALLOCATION_REPOSITORY',
);

export interface ISavingsAllocationRepository {
  findByCycleId(payCycleId: string): Promise<SavingsAllocationEntity[]>;
  create(
    data: Omit<SavingsAllocationEntity, 'id'>,
  ): Promise<SavingsAllocationEntity>;
}
