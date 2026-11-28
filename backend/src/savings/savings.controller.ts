import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  CreateSavingsRuleDto,
  ExecuteSavingsAllocationDto,
  SavingsAllocationResponseDto,
  SavingsRuleResponseDto,
  UpdateSavingsRuleDto,
} from './dto/savings.dto';
import { SavingsService } from './savings.service';

@ApiTags('savings')
@Controller('api/savings')
export class SavingsController {
  constructor(private readonly savingsService: SavingsService) {}

  @Get('rules')
  @ApiOperation({
    summary: 'Lista las reglas preconfiguradas de separación de ahorro',
  })
  @ApiQuery({ name: 'includeInactive', required: false, type: Boolean })
  @ApiResponse({ status: 200, type: [SavingsRuleResponseDto] })
  findAllRules(
    @Query('includeInactive') includeInactive?: string,
  ): Promise<SavingsRuleResponseDto[]> {
    return this.savingsService.findAllRules(includeInactive === 'true');
  }

  @Post('rules')
  @ApiOperation({ summary: 'Crea una regla de ahorro (monto fijo o porcentaje)' })
  @ApiResponse({ status: 201, type: SavingsRuleResponseDto })
  createRule(
    @Body() dto: CreateSavingsRuleDto,
  ): Promise<SavingsRuleResponseDto> {
    return this.savingsService.createRule(dto);
  }

  @Patch('rules/:id')
  @ApiOperation({ summary: 'Actualiza una regla de ahorro' })
  @ApiResponse({ status: 200, type: SavingsRuleResponseDto })
  updateRule(
    @Param('id') id: string,
    @Body() dto: UpdateSavingsRuleDto,
  ): Promise<SavingsRuleResponseDto> {
    return this.savingsService.updateRule(id, dto);
  }

  @Delete('rules/:id')
  @ApiOperation({ summary: 'Desactiva lógicamente una regla de ahorro' })
  @ApiResponse({ status: 200, type: SavingsRuleResponseDto })
  archiveRule(@Param('id') id: string): Promise<SavingsRuleResponseDto> {
    return this.savingsService.archiveRule(id);
  }

  @Post('allocate')
  @ApiOperation({
    summary:
      'Ejecuta la separación inmediata de ahorro ("Pay Yourself First") hacia una cuenta SAVINGS',
  })
  @ApiResponse({ status: 201, type: SavingsAllocationResponseDto })
  allocate(
    @Body() dto: ExecuteSavingsAllocationDto,
  ): Promise<SavingsAllocationResponseDto> {
    return this.savingsService.allocate(dto);
  }
}
