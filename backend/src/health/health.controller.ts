import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { HealthResponseDto } from './dto/health-response.dto';
import { HealthService } from './health.service';

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Verifica que la API esté operativa' })
  @ApiResponse({
    status: 200,
    description: 'Servicio operativo',
    type: HealthResponseDto,
  })
  getHealth(): HealthResponseDto {
    return this.healthService.getStatus();
  }

  @Get('db')
  @ApiOperation({
    summary:
      'Verifica conectividad real con el almacenamiento activo (JSON o PostgreSQL/Neon)',
  })
  @ApiResponse({
    status: 200,
    description: 'Almacenamiento accesible',
    type: HealthResponseDto,
  })
  @ApiResponse({
    status: 503,
    description: 'Base de datos inaccesible',
  })
  getDatabaseHealth(): Promise<HealthResponseDto> {
    return this.healthService.checkDatabase();
  }
}
