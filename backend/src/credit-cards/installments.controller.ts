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
import { CreditCardsService } from './credit-cards.service';
import {
  CreateInstallmentPlanDto,
  UpdateInstallmentPlanDto,
} from './dto/credit-card.dto';
import { InstallmentPlanResponseDto } from './dto/credit-card-response.dto';

@ApiTags('installments')
@Controller('api/installments')
export class InstallmentsController {
  constructor(private readonly creditCardsService: CreditCardsService) {}

  @Get()
  @ApiOperation({ summary: 'Lista compras en cuotas, 1 pago y suscripciones' })
  @ApiQuery({ name: 'creditCardId', required: false })
  @ApiQuery({ name: 'includeInactive', required: false, type: Boolean })
  @ApiResponse({ status: 200, type: [InstallmentPlanResponseDto] })
  findAll(
    @Query('creditCardId') creditCardId?: string,
    @Query('includeInactive') includeInactive?: string,
  ): Promise<InstallmentPlanResponseDto[]> {
    return this.creditCardsService.findAllPlans(
      creditCardId,
      includeInactive === 'true',
    );
  }

  @Post()
  @ApiOperation({
    summary:
      'Registra una compra en cuotas, 1 pago o suscripción con imputación automática por fecha de cierre',
  })
  @ApiResponse({ status: 201, type: InstallmentPlanResponseDto })
  create(
    @Body() dto: CreateInstallmentPlanDto,
  ): Promise<InstallmentPlanResponseDto> {
    return this.creditCardsService.createPlan(dto);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Edita descripción o realiza override manual del primer período',
  })
  @ApiResponse({ status: 200, type: InstallmentPlanResponseDto })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateInstallmentPlanDto,
  ): Promise<InstallmentPlanResponseDto> {
    return this.creditCardsService.updatePlan(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Desactiva lógicamente un plan o suscripción' })
  @ApiResponse({ status: 200, type: InstallmentPlanResponseDto })
  deactivate(@Param('id') id: string): Promise<InstallmentPlanResponseDto> {
    return this.creditCardsService.deactivatePlan(id);
  }
}
