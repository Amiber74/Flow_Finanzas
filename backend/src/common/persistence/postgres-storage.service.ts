import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolConfig } from 'pg';
import {
  ICollectionStorage,
  normalizeDbDriver,
} from './collection-storage.interface';

export function normalizeCollectionName(name: string): string {
  return name.trim().replace(/\.json$/i, '');
}

@Injectable()
export class PostgresStorageService
  implements ICollectionStorage, OnModuleInit, OnModuleDestroy
{
  private readonly locks = new Map<string, Promise<unknown>>();
  private readonly pool: Pool | null;
  private schemaReadyPromise: Promise<void> | null = null;

  constructor(private readonly configService: ConfigService) {
    const driver = normalizeDbDriver(
      this.configService.get<string>('DB_DRIVER'),
    );
    if (driver !== 'postgres') {
      this.pool = null;
      return;
    }

    const databaseUrl = (
      this.configService.get<string>('DATABASE_URL') || ''
    ).trim();
    if (!databaseUrl) {
      throw new Error(
        'DATABASE_URL es obligatorio cuando DB_DRIVER=postgres.',
      );
    }

    const poolMax = Number(
      this.configService.get<string>('PG_POOL_MAX') || 5,
    );
    const rawSsl = (this.configService.get<string>('DATABASE_SSL') || '')
      .trim()
      .toLowerCase();

    let ssl: PoolConfig['ssl'] | undefined;
    if (rawSsl === 'false') {
      ssl = false;
    } else if (rawSsl === 'true') {
      ssl = { rejectUnauthorized: true };
    } else if (
      !/sslmode=/i.test(databaseUrl) &&
      (databaseUrl.includes('neon.tech') || databaseUrl.includes('render.com'))
    ) {
      ssl = { rejectUnauthorized: true };
    }

    const enableChannelBinding =
      ssl !== false && /channel_binding=(require|prefer)/i.test(databaseUrl);

    this.pool = new Pool({
      connectionString: databaseUrl,
      max: Number.isFinite(poolMax) && poolMax > 0 ? poolMax : 5,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 15000,
      ...(ssl !== undefined ? { ssl } : {}),
      ...(enableChannelBinding ? { enableChannelBinding: true } : {}),
    });

    this.pool.on('error', (err) => {
      console.error(
        '[PostgresStorageService] Idle client error:',
        err.message,
      );
    });
  }

  async onModuleInit(): Promise<void> {
    if (!this.pool) {
      return;
    }
    await this.ensureSchema();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
    }
  }

  private ensureSchema(): Promise<void> {
    if (!this.pool) {
      return Promise.resolve();
    }
    if (!this.schemaReadyPromise) {
      this.schemaReadyPromise = this.pool
        .query(
          `
          CREATE TABLE IF NOT EXISTS ff_collections (
            collection_name TEXT PRIMARY KEY,
            data JSONB NOT NULL DEFAULT '[]'::jsonb,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
          `,
        )
        .then(() => undefined)
        .catch((err) => {
          this.schemaReadyPromise = null;
          throw err;
        });
    }
    return this.schemaReadyPromise;
  }

  private async getReadyPool(): Promise<Pool> {
    if (!this.pool) {
      throw new Error(
        'PostgresStorageService no está activo porque DB_DRIVER no es postgres.',
      );
    }
    await this.ensureSchema();
    return this.pool;
  }

  async runExclusive<T>(lockKey: string, task: () => Promise<T>): Promise<T> {
    const normalizedKey = normalizeCollectionName(lockKey);
    const previous = this.locks.get(normalizedKey) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });

    const chained = previous.then(() => current);
    this.locks.set(normalizedKey, chained);

    await previous;
    try {
      return await task();
    } finally {
      release();
      if (this.locks.get(normalizedKey) === chained) {
        this.locks.delete(normalizedKey);
      }
    }
  }

  async readCollection<T>(collectionName: string): Promise<T[]> {
    const pool = await this.getReadyPool();
    const normalizedName = normalizeCollectionName(collectionName);
    const result = await pool.query<{ data: unknown }>(
      'SELECT data FROM ff_collections WHERE collection_name = $1',
      [normalizedName],
    );

    if (result.rows.length === 0) {
      return [];
    }

    const rawData = result.rows[0].data;
    if (Array.isArray(rawData)) {
      return rawData as T[];
    }
    if (typeof rawData === 'string') {
      const parsed = JSON.parse(rawData) as unknown;
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    }
    return [];
  }

  async writeCollection<T>(collectionName: string, data: T[]): Promise<void> {
    const pool = await this.getReadyPool();
    const normalizedName = normalizeCollectionName(collectionName);
    await pool.query(
      `
      INSERT INTO ff_collections (collection_name, data, updated_at)
      VALUES ($1, $2::jsonb, NOW())
      ON CONFLICT (collection_name)
      DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
      `,
      [normalizedName, JSON.stringify(data)],
    );
  }

  async checkConnection(): Promise<void> {
    if (!this.pool) {
      throw new Error('Postgres pool no inicializado.');
    }
    await this.pool.query('SELECT 1');
  }
}
