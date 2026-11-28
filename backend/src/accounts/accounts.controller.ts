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
import { AccountsService } from './accounts.service';
import { CreateAccountDto, UpdateAccountDto } from './dto/account.dto';
import {
  CurrencyExchangeDto,
  InternalTransferDto,
} from './dto/account-operations.dto';
import {
  AccountResponseDto,
  ExchangeResultDto,
  TransferResultDto,
} from './dto/account-response.dto';

@ApiTags('accounts')
@Controller('api/accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Get()
  @ApiOperation({ summary: 'Lista las cuentas, billeteras y cajas de ahorro' })
  @ApiQuery({ name: 'includeArchived', required: false, type: Boolean })
  @ApiResponse({ status: 200, type: [AccountResponseDto] })
  findAll(
    @Query('includeArchived') includeArchived?: string,
  ): Promise<AccountResponseDto[]> {
    return this.accountsService.findAll(includeArchived === 'true');
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtiene el detalle de una cuenta' })
  @ApiResponse({ status: 200, type: AccountResponseDto })
  @ApiResponse({ status: 404, description: 'Cuenta no encontrada' })
  findOne(@Param('id') id: string): Promise<AccountResponseDto> {
    return this.accountsService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Crea una nueva cuenta o billetera en ARS o USD' })
  @ApiResponse({ status: 201, type: AccountResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos' })
  @ApiResponse({ status: 409, description: 'Identificador duplicado' })
  create(@Body() dto: CreateAccountDto): Promise<AccountResponseDto> {
    return this.accountsService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualiza datos de una cuenta existente' })
  @ApiResponse({ status: 200, type: AccountResponseDto })
  @ApiResponse({ status: 404, description: 'Cuenta no encontrada' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAccountDto,
  ): Promise<AccountResponseDto> {
    return this.accountsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Archiva lógicamente una cuenta (requiere saldo en 0)',
  })
  @ApiResponse({ status: 200, type: AccountResponseDto })
  @ApiResponse({ status: 409, description: 'La cuenta aún tiene saldo' })
  archive(@Param('id') id: string): Promise<AccountResponseDto> {
    return this.accountsService.archive(id);
  }

  @Post('transfer')
  @ApiOperation({
    summary: 'Transfiere dinero entre dos cuentas de la misma moneda',
  })
  @ApiResponse({ status: 201, type: TransferResultDto })
  @ApiResponse({ status: 400, description: 'Saldo insuficiente o moneda distinta' })
  transfer(@Body() dto: InternalTransferDto): Promise<TransferResultDto> {
    return this.accountsService.transfer(dto);
  }

  @Post('exchange')
  @ApiOperation({
    summary:
      'Registra un cambio de divisa ARS ↔ USD sin inflar ingresos ni gastos',
  })
  @ApiResponse({ status: 201, type: ExchangeResultDto })
  @ApiResponse({ status: 400, description: 'Moneda igual o saldo insuficiente' })
  exchange(@Body() dto: CurrencyExchangeDto): Promise<ExchangeResultDto> {
    return this.accountsService.exchange(dto);
  }
}
