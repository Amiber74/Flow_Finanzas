import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HealthResponseDto } from './dto/health-response.dto';
import { HealthService } from './health.service';

@ApiTags('health')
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
}
