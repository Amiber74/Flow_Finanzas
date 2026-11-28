import { CategoryEntity } from '../../common/domain/finance.types';

export const CATEGORY_REPOSITORY = Symbol('CATEGORY_REPOSITORY');

export interface ICategoryRepository {
  findAll(activeOnly?: boolean): Promise<CategoryEntity[]>;
  findById(id: string): Promise<CategoryEntity | null>;
  create(
    data: Omit<CategoryEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<CategoryEntity>;
  update(
    id: string,
    patch: Partial<
      Pick<CategoryEntity, 'name' | 'scope' | 'color' | 'isActive'>
    >,
  ): Promise<CategoryEntity | null>;
}
