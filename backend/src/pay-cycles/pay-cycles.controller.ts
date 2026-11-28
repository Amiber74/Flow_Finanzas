import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  ClosePayCycleDto,
  ClosePreviewResponseDto,
  CreateCycleObligationDto,
  CreatePayCycleDto,
  CycleObligationResponseDto,
  ExtraIncomeDto,
  PayCycleDetailResponseDto,
  PayCycleResponseDto,
  PayObligationDto,
  UpdatePayCycleDto,
} from './dto/pay-cycle.dto';
import { PayCyclesService } from './pay-cycles.service';

@ApiTags('pay-cycles')
@Controller('api/pay-cycles')
export class PayCyclesController {
  constructor(private readonly payCyclesService: PayCyclesService) {}

  @Get()
  @ApiOperation({ summary: 'Lista todos los ciclos de sueldo (abiertos y cerrados)' })
  @ApiResponse({ status: 200, type: [PayCycleResponseDto] })
  findAll(): Promise<PayCycleResponseDto[]> {
    return this.payCyclesService.findAll();
  }

  @Get('active')
  @ApiOperation({ summary: 'Obtiene el ciclo activo abierto (o null si no hay)' })
  @ApiResponse({ status: 200, type: PayCycleDetailResponseDto })
  findActive(): Promise<PayCycleDetailResponseDto | null> {
    return this.payCyclesService.findActive();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtiene un ciclo de sueldo con sus obligaciones' })
  @ApiResponse({ status: 200, type: PayCycleDetailResponseDto })
  findOne(@Param('id') id: string): Promise<PayCycleDetailResponseDto> {
    return this.payCyclesService.findOne(id);
  }

  @Post()
  @ApiOperation({
    summary:
      'Registra el cobro del sueldo, abre el ciclo mensual y clona las obligaciones fijas',
  })
  @ApiResponse({ status: 201, type: PayCycleDetailResponseDto })
  @ApiResponse({ status: 409, description: 'Ya hay un ciclo abierto o período duplicado' })
  create(@Body() dto: CreatePayCycleDto): Promise<PayCycleDetailResponseDto> {
    return this.payCyclesService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({
    summary:
      'Actualiza montos del sueldo en el ciclo activo de forma idempotente',
  })
  @ApiResponse({ status: 200, type: PayCycleDetailResponseDto })
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePayCycleDto,
  ): Promise<PayCycleDetailResponseDto> {
    return this.payCyclesService.update(id, dto);
  }

  @Post(':id/sync-obligations')
  @ApiOperation({
    summary:
      'Sincroniza nuevas plantillas de gastos fijos al ciclo abierto sin duplicar existentes',
  })
  @ApiResponse({ status: 201, type: PayCycleDetailResponseDto })
  syncObligations(@Param('id') id: string): Promise<PayCycleDetailResponseDto> {
    return this.payCyclesService.syncObligations(id);
  }

  @Post(':id/extra-income')
  @ApiOperation({
    summary: 'Registra un ingreso extra (bono, reintegro, venta) en el ciclo activo',
  })
  @ApiResponse({ status: 201 })
  addExtraIncome(
    @Param('id') id: string,
    @Body() dto: ExtraIncomeDto,
  ) {
    return this.payCyclesService.addExtraIncome(id, dto);
  }

  @Post(':id/obligations')
  @ApiOperation({ summary: 'Agrega una obligación puntual al ciclo abierto' })
  @ApiResponse({ status: 201, type: CycleObligationResponseDto })
  addObligation(
    @Param('id') id: string,
    @Body() dto: CreateCycleObligationDto,
  ): Promise<CycleObligationResponseDto> {
    return this.payCyclesService.addAdHocObligation(id, dto);
  }

  @Patch(':cycleId/obligations/:obligationId/pay')
  @ApiOperation({
    summary:
      'Marca una obligación como pagada confirmando cuenta y monto real pagado',
  })
  @ApiResponse({ status: 200, type: CycleObligationResponseDto })
  payObligation(
    @Param('cycleId') cycleId: string,
    @Param('obligationId') obligationId: string,
    @Body() dto: PayObligationDto,
  ): Promise<CycleObligationResponseDto> {
    return this.payCyclesService.payObligation(cycleId, obligationId, dto);
  }

  @Patch(':cycleId/obligations/:obligationId/unpay')
  @ApiOperation({
    summary: 'Revierte el pago de una obligación en el ciclo abierto',
  })
  @ApiResponse({ status: 200, type: CycleObligationResponseDto })
  unpayObligation(
    @Param('cycleId') cycleId: string,
    @Param('obligationId') obligationId: string,
  ): Promise<CycleObligationResponseDto> {
    return this.payCyclesService.unpayObligation(cycleId, obligationId);
  }

  @Delete(':cycleId/obligations/:obligationId')
  @ApiOperation({
    summary: 'Elimina una obligación pendiente del ciclo abierto',
  })
  @ApiResponse({ status: 200 })
  deleteObligation(
    @Param('cycleId') cycleId: string,
    @Param('obligationId') obligationId: string,
  ) {
    return this.payCyclesService.deleteObligation(cycleId, obligationId);
  }

  @Get(':id/close-preview')
  @ApiOperation({
    summary:
      'Obtiene remanentes y pendientes antes de decidir ROLLOVER vs SWEEP_TO_SAVINGS',
  })
  @ApiResponse({ status: 200, type: ClosePreviewResponseDto })
  getClosePreview(@Param('id') id: string): Promise<ClosePreviewResponseDto> {
    return this.payCyclesService.getClosePreview(id);
  }

  @Post(':id/close')
  @ApiOperation({
    summary:
      'Cierra el ciclo mensual eligiendo ROLLOVER (arrastrar) o SWEEP_TO_SAVINGS (enviar a ahorro)',
  })
  @ApiResponse({ status: 201, type: PayCycleResponseDto })
  closeCycle(
    @Param('id') id: string,
    @Body() dto: ClosePayCycleDto,
  ): Promise<PayCycleResponseDto> {
    return this.payCyclesService.closeCycle(id, dto);
  }
}
