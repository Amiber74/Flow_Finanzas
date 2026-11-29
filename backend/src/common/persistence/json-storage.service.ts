import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs/promises';
import * as path from 'path';
import {
  ICollectionStorage,
  normalizeDbDriver,
} from './collection-storage.interface';

/**
 * Servicio de almacenamiento local en archivos .json con mutex en memoria
 * y escritura atómica (archivo temporal + rename) para evitar condiciones de carrera.
 */
@Injectable()
export class JsonStorageService implements ICollectionStorage, OnModuleInit {
  private readonly locks = new Map<string, Promise<unknown>>();
  private readonly basePath: string;

  constructor(private readonly configService: ConfigService) {
    const configuredPath =
      this.configService.get<string>('JSON_DB_PATH') || './data';
    this.basePath = path.resolve(process.cwd(), configuredPath);
  }

  async onModuleInit(): Promise<void> {
    const driver = normalizeDbDriver(
      this.configService.get<string>('DB_DRIVER'),
    );
    if (driver === 'json') {
      await fs.mkdir(this.basePath, { recursive: true });
    }
  }

  async checkConnection(): Promise<void> {
    await fs.mkdir(this.basePath, { recursive: true });
  }

  /**
   * Ejecuta una operación de forma exclusiva por clave (mutex en memoria).
   */
  async runExclusive<T>(lockKey: string, task: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(lockKey) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });

    this.locks.set(
      lockKey,
      previous.then(() => current),
    );

    await previous;
    try {
      return await task();
    } finally {
      release();
    }
  }

  private getFilePath(fileName: string): string {
    return path.join(this.basePath, fileName);
  }

  async readCollection<T>(fileName: string): Promise<T[]> {
    await fs.mkdir(this.basePath, { recursive: true });
    const filePath = this.getFilePath(fileName);
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      if (!content.trim()) {
        return [];
      }
      return JSON.parse(content) as T[];
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string }).code === 'ENOENT'
      ) {
        await this.writeCollection<T>(fileName, []);
        return [];
      }
      throw error;
    }
  }

  async writeCollection<T>(fileName: string, data: T[]): Promise<void> {
    await fs.mkdir(this.basePath, { recursive: true });
    const filePath = this.getFilePath(fileName);
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf-8');
    await fs.rename(tempPath, filePath);
  }
}
