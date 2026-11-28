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
  CreateCreditCardDto,
  PayCardStatementDto,
  UpdateCreditCardDto,
} from './dto/credit-card.dto';
import {
  BillingPreviewResponseDto,
  CardStatementPaymentResponseDto,
  CardsProjectionResponseDto,
  CreditCardResponseDto,
  PeriodCardsSummaryResponseDto,
} from './dto/credit-card-response.dto';

@ApiTags('credit-cards')
@Controller('api/credit-cards')
export class CreditCardsController {
  constructor(private readonly creditCardsService: CreditCardsService) {}

  @Get()
  @ApiOperation({ summary: 'Lista las tarjetas de crédito registradas' })
  @ApiQuery({ name: 'includeArchived', required: false, type: Boolean })
  @ApiResponse({ status: 200, type: [CreditCardResponseDto] })
  findAll(
    @Query('includeArchived') includeArchived?: string,
  ): Promise<CreditCardResponseDto[]> {
    return this.creditCardsService.findAllCards(includeArchived === 'true');
  }

  @Get('projection')
  @ApiOperation({
    summary:
      'Proyección futura de cuotas y suscripciones por tarjeta y moneda (6-12+ meses)',
  })
  @ApiQuery({ name: 'fromPeriod', required: false, example: '2026-12' })
  @ApiQuery({ name: 'months', required: false, example: 12 })
  @ApiResponse({ status: 200, type: CardsProjectionResponseDto })
  getProjection(
    @Query('fromPeriod') fromPeriod?: string,
    @Query('months') months?: string,
  ): Promise<CardsProjectionResponseDto> {
    const parsedMonths = months ? Number(months) : 12;
    return this.creditCardsService.getProjection(
      fromPeriod,
      Number.isFinite(parsedMonths) ? parsedMonths : 12,
    );
  }

  @Get('summary/:period')
  @ApiOperation({
    summary:
      'Obtiene el resumen detallado de todas las tarjetas para un período (YYYY-MM)',
  })
  @ApiResponse({ status: 200, type: PeriodCardsSummaryResponseDto })
  getPeriodSummary(
    @Param('period') period: string,
  ): Promise<PeriodCardsSummaryResponseDto> {
    return this.creditCardsService.getPeriodSummary(period);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtiene el detalle de una tarjeta de crédito' })
  @ApiResponse({ status: 200, type: CreditCardResponseDto })
  @ApiResponse({ status: 404, description: 'Tarjeta no encontrada' })
  findOne(@Param('id') id: string): Promise<CreditCardResponseDto> {
    return this.creditCardsService.findCardById(id);
  }

  @Get(':id/preview-billing')
  @ApiOperation({
    summary:
      'Calcula en qué resumen impacta la cuota 1/N comparando fecha de compra y día de cierre',
  })
  @ApiQuery({ name: 'purchaseDate', required: true, example: '2026-11-25' })
  @ApiQuery({ name: 'override', required: false, example: '2027-01' })
  @ApiResponse({ status: 200, type: BillingPreviewResponseDto })
  previewBilling(
    @Param('id') id: string,
    @Query('purchaseDate') purchaseDate: string,
    @Query('override') override?: string,
  ): Promise<BillingPreviewResponseDto> {
    return this.creditCardsService.previewBilling(id, purchaseDate, override);
  }

  @Post()
  @ApiOperation({ summary: 'Crea una nueva tarjeta de crédito' })
  @ApiResponse({ status: 201, type: CreditCardResponseDto })
  create(@Body() dto: CreateCreditCardDto): Promise<CreditCardResponseDto> {
    return this.creditCardsService.createCard(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualiza datos o fechas de cierre/vencimiento' })
  @ApiResponse({ status: 200, type: CreditCardResponseDto })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCreditCardDto,
  ): Promise<CreditCardResponseDto> {
    return this.creditCardsService.updateCard(id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Archiva una tarjeta si no posee cuotas ni suscripciones futuras',
  })
  @ApiResponse({ status: 200, type: CreditCardResponseDto })
  @ApiResponse({ status: 409, description: 'Posee cuotas vigentes o futuras' })
  archive(@Param('id') id: string): Promise<CreditCardResponseDto> {
    return this.creditCardsService.archiveCard(id);
  }

  @Post(':id/pay-statement')
  @ApiOperation({
    summary:
      'Registra el pago del resumen de la tarjeta en una moneda debitando una cuenta',
  })
  @ApiResponse({ status: 201, type: CardStatementPaymentResponseDto })
  payStatement(
    @Param('id') id: string,
    @Body() dto: PayCardStatementDto,
  ): Promise<CardStatementPaymentResponseDto> {
    return this.creditCardsService.payStatement(id, dto);
  }
}
