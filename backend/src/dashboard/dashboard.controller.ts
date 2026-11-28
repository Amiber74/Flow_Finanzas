import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { DashboardResponseDto } from './dto/dashboard.dto';

@ApiTags('dashboard')
@Controller('api/dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  @ApiOperation({
    summary:
      'Calcula Dinero Físico Total, Saldo Libre Real (ARS/USD), obligaciones, tarjetas y alertas del ciclo activo',
  })
  @ApiQuery({ name: 'cycleId', required: false })
  @ApiResponse({ status: 200, type: DashboardResponseDto })
  getDashboard(
    @Query('cycleId') cycleId?: string,
  ): Promise<DashboardResponseDto> {
    return this.dashboardService.getDashboard(cycleId);
  }
}
