import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HealthResponseDto } from './dto/health-response.dto';

@Injectable()
export class HealthService {
  constructor(private readonly configService: ConfigService) {}

  getStatus(): HealthResponseDto {
    return {
      status: 'ok',
      service: 'finanzas-flow-backend',
      dbDriver: this.configService.get<string>('DB_DRIVER') || 'json',
      timestamp: new Date().toISOString(),
    };
  }
}
