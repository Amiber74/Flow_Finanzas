import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  CategoryEntity,
  CategoryScope,
} from '../../common/domain/finance.types';
import { ICollectionStorage } from '../../common/persistence/collection-storage.interface';
import { CryptoService } from '../../common/security/crypto.service';
import { ICategoryRepository } from '../interfaces/category-repository.interface';

const COLLECTION_FILE = 'categories.json';

const DEFAULT_CATEGORIES: Array<{
  name: string;
  scope: CategoryScope;
  color: string;
}> = [
  { name: 'Supermercado', scope: CategoryScope.EXPENSE, color: 'teal' },
  { name: 'Vivienda', scope: CategoryScope.EXPENSE, color: 'blue' },
  { name: 'Servicios', scope: CategoryScope.EXPENSE, color: 'amber' },
  { name: 'Salidas', scope: CategoryScope.EXPENSE, color: 'violet' },
  { name: 'Delivery', scope: CategoryScope.EXPENSE, color: 'rose' },
  { name: 'Transporte', scope: CategoryScope.EXPENSE, color: 'blue' },
  { name: 'Nafta', scope: CategoryScope.EXPENSE, color: 'amber' },
  { name: 'Salud / Farmacia', scope: CategoryScope.EXPENSE, color: 'emerald' },
  { name: 'Indumentaria', scope: CategoryScope.EXPENSE, color: 'violet' },
  { name: 'Suscripciones', scope: CategoryScope.EXPENSE, color: 'blue' },
  { name: 'Kiosco', scope: CategoryScope.EXPENSE, color: 'slate' },
  { name: 'Educación', scope: CategoryScope.EXPENSE, color: 'teal' },
  { name: 'Impuestos', scope: CategoryScope.EXPENSE, color: 'rose' },
  { name: 'Otros', scope: CategoryScope.BOTH, color: 'slate' },
  { name: 'Ingreso Extra', scope: CategoryScope.INCOME, color: 'emerald' },
  { name: 'Bono', scope: CategoryScope.INCOME, color: 'emerald' },
  { name: 'Reintegro', scope: CategoryScope.INCOME, color: 'teal' },
  { name: 'Venta', scope: CategoryScope.INCOME, color: 'blue' },
  { name: 'Freelance', scope: CategoryScope.INCOME, color: 'violet' },
];

@Injectable()
export class JsonCategoryRepository implements ICategoryRepository {
  constructor(
    private readonly storage: ICollectionStorage,
    private readonly _crypto: CryptoService,
  ) {}

  private async readOrSeedEntities(): Promise<CategoryEntity[]> {
    const existing =
      await this.storage.readCollection<CategoryEntity>(COLLECTION_FILE);
    if (existing.length > 0) {
      return existing;
    }

    const now = new Date().toISOString();
    const seeded: CategoryEntity[] = DEFAULT_CATEGORIES.map((item) => ({
      id: randomUUID(),
      name: item.name,
      scope: item.scope,
      color: item.color,
      isDefault: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    }));
    await this.storage.writeCollection(COLLECTION_FILE, seeded);
    return seeded;
  }

  async findAll(activeOnly = true): Promise<CategoryEntity[]> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readOrSeedEntities();
      return activeOnly ? items.filter((c) => c.isActive) : items;
    });
  }

  async findById(id: string): Promise<CategoryEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readOrSeedEntities();
      return items.find((c) => c.id === id) ?? null;
    });
  }

  async create(
    data: Omit<CategoryEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<CategoryEntity> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readOrSeedEntities();
      const now = new Date().toISOString();
      const created: CategoryEntity = {
        ...data,
        id: randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      items.push(created);
      await this.storage.writeCollection(COLLECTION_FILE, items);
      return created;
    });
  }

  async update(
    id: string,
    patch: Partial<
      Pick<CategoryEntity, 'name' | 'scope' | 'color' | 'isActive'>
    >,
  ): Promise<CategoryEntity | null> {
    return this.storage.runExclusive(COLLECTION_FILE, async () => {
      const items = await this.readOrSeedEntities();
      const idx = items.findIndex((c) => c.id === id);
      if (idx === -1) {
        return null;
      }
      const next: CategoryEntity = {
        ...items[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      items[idx] = next;
      await this.storage.writeCollection(COLLECTION_FILE, items);
      return next;
    });
  }
}
