export const COLLECTION_STORAGE = Symbol('COLLECTION_STORAGE');

export type DbDriver = 'json' | 'postgres';

export function normalizeDbDriver(raw?: string | null): DbDriver {
  const normalized = (raw || 'json').trim().toLowerCase();
  if (!normalized || normalized === 'json') {
    return 'json';
  }
  if (
    normalized === 'postgres' ||
    normalized === 'postgresql' ||
    normalized === 'neon'
  ) {
    return 'postgres';
  }
  throw new Error(
    `DB_DRIVER="${raw}" no es válido. Usa DB_DRIVER=json o DB_DRIVER=postgres.`,
  );
}

export interface ICollectionStorage {
  runExclusive<T>(lockKey: string, task: () => Promise<T>): Promise<T>;
  readCollection<T>(collectionName: string): Promise<T[]>;
  writeCollection<T>(collectionName: string, data: T[]): Promise<void>;
  checkConnection(): Promise<void>;
}
