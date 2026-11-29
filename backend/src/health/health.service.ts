import { Inject, Injectable, Optional, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  COLLECTION_STORAGE,
  ICollectionStorage,
  normalizeDbDriver,
} from '../common/persistence/collection-storage.interface';
import { HealthResponseDto } from './dto/health-response.dto';

@Injectable()
export class HealthService {
  constructor(
    private readonly configService: ConfigService,
    @Optional()
    @Inject(COLLECTION_STORAGE)
    private readonly storage?: ICollectionStorage,
  ) {}

  getStatus(): HealthResponseDto {
    const dbDriver = normalizeDbDriver(
      this.configService.get<string>('DB_DRIVER'),
    );
    return {
      status: 'ok',
      service: 'finanzas-flow-backend',
      dbDriver,
      timestamp: new Date().toISOString(),
    };
  }

  async checkDatabase(): Promise<HealthResponseDto> {
    const dbDriver = normalizeDbDriver(
      this.configService.get<string>('DB_DRIVER'),
    );
    if (!this.storage) {
      throw new ServiceUnavailableException(
        'Almacenamiento no inicializado en HealthService.',
      );
    }

    try {
      await this.storage.checkConnection();
      return {
        status: 'ok',
        service: 'finanzas-flow-backend',
        dbDriver,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : 'Error de conectividad';
      throw new ServiceUnavailableException(
        `Fallo al conectar con el almacenamiento (${dbDriver}): ${detail}`,
      );
    }
  }
}
