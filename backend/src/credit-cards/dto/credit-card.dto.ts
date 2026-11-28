import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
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
  CardBrand,
  Currency,
  PlanType,
} from '../../common/domain/finance.types';

export class CreateCreditCardDto {
  @ApiProperty({ example: 'Visa Galicia' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @ApiProperty({ enum: CardBrand, example: CardBrand.VISA })
  @IsEnum(CardBrand)
  brand!: CardBrand;

  @ApiProperty({ example: '4512', description: 'Últimos 4 dígitos' })
  @Matches(/^\d{4}$/, {
    message: 'lastFourDigits debe contener exactamente 4 dígitos numéricos.',
  })
  lastFourDigits!: string;

  @ApiProperty({ example: 24, minimum: 1, maximum: 31 })
  @IsInt()
  @Min(1)
  @Max(31)
  closingDay!: number;

  @ApiProperty({ example: 5, minimum: 1, maximum: 31 })
  @IsInt()
  @Min(1)
  @Max(31)
  dueDay!: number;

  @ApiPropertyOptional({ example: 3000000, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  creditLimitArs?: number | null;

  @ApiPropertyOptional({ example: 2500, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  creditLimitUsd?: number | null;
}

export class UpdateCreditCardDto {
  @ApiPropertyOptional({ example: 'Visa Signature Galicia' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ enum: CardBrand })
  @IsOptional()
  @IsEnum(CardBrand)
  brand?: CardBrand;

  @ApiPropertyOptional({ example: '4512' })
  @IsOptional()
  @Matches(/^\d{4}$/, {
    message: 'lastFourDigits debe contener exactamente 4 dígitos numéricos.',
  })
  lastFourDigits?: string;

  @ApiPropertyOptional({ example: 24, minimum: 1, maximum: 31 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  closingDay?: number;

  @ApiPropertyOptional({ example: 5, minimum: 1, maximum: 31 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  dueDay?: number;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  creditLimitArs?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  creditLimitUsd?: number | null;
}

export class CreateInstallmentPlanDto {
  @ApiProperty({ description: 'ID de la tarjeta de crédito' })
  @IsString()
  @IsNotEmpty()
  creditCardId!: string;

  @ApiPropertyOptional({
    enum: PlanType,
    default: PlanType.INSTALLMENTS,
  })
  @IsOptional()
  @IsEnum(PlanType)
  planType?: PlanType;

  @ApiProperty({ example: 'Zapatillas Running' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(140)
  description!: string;

  @ApiProperty({ example: 'Indumentaria' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  category!: string;

  @ApiProperty({ enum: Currency, example: Currency.ARS })
  @IsEnum(Currency)
  currency!: Currency;

  @ApiProperty({ example: '2026-10-15' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'purchaseDate debe tener formato YYYY-MM-DD.',
  })
  purchaseDate!: string;

  @ApiPropertyOptional({
    description: 'Monto total de la compra (alternativo a installmentAmount)',
    example: 180000,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  totalAmount?: number;

  @ApiPropertyOptional({
    description: 'Valor de cada cuota (alternativo a totalAmount)',
    example: 30000,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  installmentAmount?: number;

  @ApiProperty({ example: 6, minimum: 1, maximum: 120 })
  @IsInt()
  @Min(1)
  @Max(120)
  totalInstallments!: number;

  @ApiPropertyOptional({
    description: 'Override manual del primer resumen (YYYY-MM)',
    example: '2026-11',
    nullable: true,
  })
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'firstBillingPeriodOverride debe tener formato YYYY-MM.',
  })
  firstBillingPeriodOverride?: string | null;

  @ApiPropertyOptional({
    description: 'Último período para suscripciones (YYYY-MM)',
    nullable: true,
  })
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'endBillingPeriod debe tener formato YYYY-MM.',
  })
  endBillingPeriod?: string | null;
}

export class UpdateInstallmentPlanDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(140)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  category?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'firstBillingPeriodOverride debe tener formato YYYY-MM.',
  })
  firstBillingPeriodOverride?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'endBillingPeriod debe tener formato YYYY-MM.',
  })
  endBillingPeriod?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class PayCardStatementDto {
  @ApiProperty({ example: '2026-12' })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'period debe tener formato YYYY-MM.',
  })
  period!: string;

  @ApiProperty({ enum: Currency, example: Currency.ARS })
  @IsEnum(Currency)
  currency!: Currency;

  @ApiProperty({ description: 'Cuenta desde la cual se debita el pago' })
  @IsString()
  @IsNotEmpty()
  accountId!: string;

  @ApiPropertyOptional({
    description:
      'Monto real pagado (si se omite, se paga el total proyectado del resumen)',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  paidAmount?: number;

  @ApiPropertyOptional({ example: '2026-12-05' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  paidAt?: string;
}
