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
  CreateRecurringExpenseDto,
  RecurringExpenseResponseDto,
  UpdateRecurringExpenseDto,
} from './dto/recurring-expense.dto';
import { RecurringExpensesService } from './recurring-expenses.service';

@ApiTags('recurring-expenses')
@Controller('api/recurring-expenses')
export class RecurringExpensesController {
  constructor(private readonly service: RecurringExpensesService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista las plantillas maestras de obligaciones fijas mensuales',
  })
  @ApiQuery({ name: 'includeInactive', required: false, type: Boolean })
  @ApiResponse({ status: 200, type: [RecurringExpenseResponseDto] })
  findAll(
    @Query('includeInactive') includeInactive?: string,
  ): Promise<RecurringExpenseResponseDto[]> {
    return this.service.findAll(includeInactive === 'true');
  }

  @Post()
  @ApiOperation({ summary: 'Crea una plantilla de obligación fija recurrente' })
  @ApiResponse({ status: 201, type: RecurringExpenseResponseDto })
  create(
    @Body() dto: CreateRecurringExpenseDto,
  ): Promise<RecurringExpenseResponseDto> {
    return this.service.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualiza una plantilla de obligación fija' })
  @ApiResponse({ status: 200, type: RecurringExpenseResponseDto })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateRecurringExpenseDto,
  ): Promise<RecurringExpenseResponseDto> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Desactiva lógicamente una plantilla fija' })
  @ApiResponse({ status: 200, type: RecurringExpenseResponseDto })
  archive(@Param('id') id: string): Promise<RecurringExpenseResponseDto> {
    return this.service.archive(id);
  }
}
