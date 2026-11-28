import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  CreateDailyExpenseDto,
  DailyExpenseResultDto,
  TransactionQueryDto,
  TransactionResponseDto,
} from './dto/transaction.dto';
import { TransactionsService } from './transactions.service';

@ApiTags('transactions')
@Controller('api/transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista movimientos financieros filtrados por ciclo, moneda o tipo',
  })
  @ApiResponse({ status: 200, type: [TransactionResponseDto] })
  findAll(
    @Query() query: TransactionQueryDto,
  ): Promise<TransactionResponseDto[]> {
    return this.transactionsService.findAll(query);
  }

  @Post('daily-expense')
  @ApiOperation({
    summary:
      'Registra un gasto diario/hormiga (descuenta al instante en cuenta o crea cuota 1/1 en tarjeta)',
  })
  @ApiResponse({ status: 201, type: DailyExpenseResultDto })
  createDailyExpense(
    @Body() dto: CreateDailyExpenseDto,
  ): Promise<DailyExpenseResultDto> {
    return this.transactionsService.createDailyExpense(dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary:
      'Revierte un gasto diario o ingreso extra en ciclo abierto restaurando el saldo',
  })
  @ApiResponse({ status: 200, type: TransactionResponseDto })
  @ApiResponse({
    status: 409,
    description: 'Movimiento no reversible o ciclo cerrado',
  })
  revert(@Param('id') id: string): Promise<TransactionResponseDto> {
    return this.transactionsService.revertTransaction(id);
  }
}
