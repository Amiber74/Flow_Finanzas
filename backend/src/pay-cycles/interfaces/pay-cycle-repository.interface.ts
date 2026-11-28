import { PayCycleEntity } from '../../common/domain/finance.types';

export const PAY_CYCLE_REPOSITORY = Symbol('PAY_CYCLE_REPOSITORY');

export interface IPayCycleRepository {
  findAll(): Promise<PayCycleEntity[]>;
  findOpen(): Promise<PayCycleEntity | null>;
  findById(id: string): Promise<PayCycleEntity | null>;
  findByPeriod(period: string): Promise<PayCycleEntity | null>;
  create(
    data: Omit<PayCycleEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<PayCycleEntity>;
  update(
    id: string,
    patch: Partial<Omit<PayCycleEntity, 'id' | 'createdAt'>>,
  ): Promise<PayCycleEntity | null>;
}
