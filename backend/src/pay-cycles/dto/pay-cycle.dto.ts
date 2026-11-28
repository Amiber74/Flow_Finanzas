import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  Currency,
  CycleCloseAction,
  ObligationStatus,
  PayCycleStatus,
} from '../../common/domain/finance.types';

export class CreatePayCycleDto {
  @ApiProperty({ example: '2026-12', description: 'Período YYYY-MM' })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'period debe tener formato YYYY-MM.',
  })
  period!: string;

  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate?: string;

  @ApiPropertyOptional({ example: 1500000, default: 0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  salaryAmountArs?: number;

  @ApiPropertyOptional({
    description: 'Cuenta operativa ARS donde ingresa el sueldo',
  })
  @IsOptional()
  @IsString()
  salaryAccountIdArs?: string;

  @ApiPropertyOptional({ example: 0, default: 0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  salaryAmountUsd?: number;

  @ApiPropertyOptional({
    description: 'Cuenta operativa USD donde ingresa el sueldo',
  })
  @IsOptional()
  @IsString()
  salaryAccountIdUsd?: string;
}

export class UpdatePayCycleDto {
  @ApiPropertyOptional({ example: 1600000 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  salaryAmountArs?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  salaryAccountIdArs?: string;

  @ApiPropertyOptional({ example: 500 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  salaryAmountUsd?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  salaryAccountIdUsd?: string;
}

export class ExtraIncomeDto {
  @ApiProperty({ description: 'Cuenta donde ingresa el dinero' })
  @IsString()
  @IsNotEmpty()
  accountId!: string;

  @ApiProperty({ example: 120000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount!: number;

  @ApiProperty({ example: 'Reintegro obra social' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(140)
  description!: string;

  @ApiPropertyOptional({ example: 'Ingreso Extra' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @ApiPropertyOptional({ example: '2026-12-10' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  occurredAt?: string;
}

export class CreateCycleObligationDto {
  @ApiProperty({ example: 'Patente Automotor' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(140)
  description!: string;

  @ApiProperty({ example: 'Impuestos' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  category!: string;

  @ApiProperty({ enum: Currency, example: Currency.ARS })
  @IsEnum(Currency)
  currency!: Currency;

  @ApiProperty({ example: 45000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  estimatedAmount!: number;

  @ApiProperty({ example: 15, minimum: 1, maximum: 31 })
  @IsInt()
  @Min(1)
  @Max(31)
  dueDay!: number;
}

export class PayObligationDto {
  @ApiProperty({ description: 'Cuenta desde la que se realiza el pago' })
  @IsString()
  @IsNotEmpty()
  accountId!: string;

  @ApiPropertyOptional({
    description:
      'Monto real pagado (si se omite, se usa el estimado de la obligación)',
    example: 32500,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  paidAmount?: number;

  @ApiPropertyOptional({ example: '2026-12-08' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  paidAt?: string;
}

export class ClosePayCycleDto {
  @ApiProperty({
    enum: CycleCloseAction,
    example: CycleCloseAction.SWEEP_TO_SAVINGS,
  })
  @IsEnum(CycleCloseAction)
  closeAction!: CycleCloseAction;

  @ApiPropertyOptional({
    description:
      'Cuenta SAVINGS en ARS destino cuando closeAction === SWEEP_TO_SAVINGS y hay saldo ARS > 0',
  })
  @IsOptional()
  @IsString()
  sweepTargetAccountIdArs?: string;

  @ApiPropertyOptional({
    description:
      'Cuenta SAVINGS en USD destino cuando closeAction === SWEEP_TO_SAVINGS y hay saldo USD > 0',
  })
  @IsOptional()
  @IsString()
  sweepTargetAccountIdUsd?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  closedAt?: string;
}

export class PayCycleResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  period!: string;

  @ApiProperty({ enum: PayCycleStatus })
  status!: PayCycleStatus;

  @ApiProperty()
  startDate!: string;

  @ApiPropertyOptional({ nullable: true })
  closedAt!: string | null;

  @ApiProperty()
  initialRolloverArs!: number;

  @ApiProperty()
  initialRolloverUsd!: number;

  @ApiProperty()
  salaryAmountArs!: number;

  @ApiProperty()
  salaryAmountUsd!: number;

  @ApiPropertyOptional({ nullable: true })
  salaryAccountIdArs!: string | null;

  @ApiPropertyOptional({ nullable: true })
  salaryAccountIdUsd!: string | null;

  @ApiPropertyOptional({ enum: CycleCloseAction, nullable: true })
  closeAction!: CycleCloseAction | null;

  @ApiPropertyOptional({ nullable: true })
  closingRolloverArs!: number | null;

  @ApiPropertyOptional({ nullable: true })
  closingRolloverUsd!: number | null;

  @ApiPropertyOptional({ nullable: true })
  sweptToSavingsArs!: number | null;

  @ApiPropertyOptional({ nullable: true })
  sweptToSavingsUsd!: number | null;

  @ApiPropertyOptional({ nullable: true })
  sweepTargetAccountIdArs!: string | null;

  @ApiPropertyOptional({ nullable: true })
  sweepTargetAccountIdUsd!: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class CycleObligationResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  payCycleId!: string;

  @ApiPropertyOptional({ nullable: true })
  recurringExpenseId!: string | null;

  @ApiProperty()
  description!: string;

  @ApiProperty()
  category!: string;

  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty()
  estimatedAmount!: number;

  @ApiPropertyOptional({ nullable: true })
  paidAmount!: number | null;

  @ApiProperty()
  dueDay!: number;

  @ApiProperty()
  dueDate!: string;

  @ApiProperty({ enum: ObligationStatus })
  status!: ObligationStatus;

  @ApiPropertyOptional({ nullable: true })
  paymentAccountId!: string | null;

  @ApiPropertyOptional({ nullable: true })
  transactionId!: string | null;

  @ApiPropertyOptional({ nullable: true })
  paidAt!: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class PayCycleDetailResponseDto {
  @ApiProperty({ type: PayCycleResponseDto })
  cycle!: PayCycleResponseDto;

  @ApiProperty({ type: [CycleObligationResponseDto] })
  obligations!: CycleObligationResponseDto[];
}

export class ClosePreviewResponseDto {
  @ApiProperty()
  cycleId!: string;

  @ApiProperty()
  period!: string;

  @ApiProperty()
  operatingBalanceArs!: number;

  @ApiProperty()
  operatingBalanceUsd!: number;

  @ApiProperty()
  pendingObligationsCount!: number;

  @ApiProperty()
  pendingObligationsArs!: number;

  @ApiProperty()
  pendingObligationsUsd!: number;

  @ApiProperty()
  unpaidCardsArs!: number;

  @ApiProperty()
  unpaidCardsUsd!: number;
}
