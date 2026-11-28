import { CycleObligationEntity } from '../../common/domain/finance.types';

export const CYCLE_OBLIGATION_REPOSITORY = Symbol(
  'CYCLE_OBLIGATION_REPOSITORY',
);

export interface ICycleObligationRepository {
  findByCycleId(payCycleId: string): Promise<CycleObligationEntity[]>;
  findById(id: string): Promise<CycleObligationEntity | null>;
  create(
    data: Omit<CycleObligationEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<CycleObligationEntity>;
  createMany(
    items: Array<Omit<CycleObligationEntity, 'id' | 'createdAt' | 'updatedAt'>>,
  ): Promise<CycleObligationEntity[]>;
  update(
    id: string,
    patch: Partial<Omit<CycleObligationEntity, 'id' | 'payCycleId' | 'createdAt'>>,
  ): Promise<CycleObligationEntity | null>;
  deleteById(id: string): Promise<CycleObligationEntity | null>;
}
