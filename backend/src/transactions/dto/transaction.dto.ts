import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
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
import { Currency, TransactionType } from '../../common/domain/finance.types';

export enum DailyExpensePaymentMethod {
  ACCOUNT = 'ACCOUNT',
  CREDIT_CARD = 'CREDIT_CARD',
}

export class CreateDailyExpenseDto {
  @ApiProperty({ example: 18500 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount!: number;

  @ApiProperty({ enum: Currency, example: Currency.ARS })
  @IsEnum(Currency)
  currency!: Currency;

  @ApiProperty({ example: 'Supermercado' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  category!: string;

  @ApiPropertyOptional({ example: 'Compra semanal' })
  @IsOptional()
  @IsString()
  @MaxLength(140)
  description?: string;

  @ApiProperty({
    enum: DailyExpensePaymentMethod,
    example: DailyExpensePaymentMethod.ACCOUNT,
  })
  @IsEnum(DailyExpensePaymentMethod)
  paymentMethod!: DailyExpensePaymentMethod;

  @ApiPropertyOptional({
    description: 'Requerido cuando paymentMethod === ACCOUNT',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  accountId?: string;

  @ApiPropertyOptional({
    description: 'Requerido cuando paymentMethod === CREDIT_CARD',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  creditCardId?: string;

  @ApiPropertyOptional({ example: '2026-11-27' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'occurredAt debe tener formato YYYY-MM-DD.',
  })
  occurredAt?: string;

  @ApiPropertyOptional({
    description: 'Override manual de resumen cuando paymentMethod === CREDIT_CARD',
    example: '2026-12',
    nullable: true,
  })
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  firstBillingPeriodOverride?: string | null;
}

export class TransactionQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  payCycleId?: string;

  @ApiPropertyOptional({ enum: Currency })
  @IsOptional()
  @IsEnum(Currency)
  currency?: Currency;

  @ApiPropertyOptional({ enum: TransactionType })
  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  accountId?: string;

  @ApiPropertyOptional({ example: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;
}

export class TransactionResponseDto {
  @ApiProperty()
  id!: string;

  @ApiPropertyOptional({ nullable: true })
  payCycleId!: string | null;

  @ApiProperty({ enum: TransactionType })
  type!: TransactionType;

  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  description!: string;

  @ApiProperty()
  category!: string;

  @ApiPropertyOptional({ nullable: true })
  fromAccountId!: string | null;

  @ApiPropertyOptional({ nullable: true })
  toAccountId!: string | null;

  @ApiPropertyOptional({ nullable: true })
  creditCardId!: string | null;

  @ApiPropertyOptional({ nullable: true })
  installmentPlanId!: string | null;

  @ApiPropertyOptional({ nullable: true })
  exchangeRate!: number | null;

  @ApiPropertyOptional({ nullable: true })
  exchangeGroupId!: string | null;

  @ApiProperty()
  occurredAt!: string;

  @ApiProperty()
  createdAt!: string;
}

export class DailyExpenseResultDto {
  @ApiProperty({ enum: DailyExpensePaymentMethod })
  kind!: DailyExpensePaymentMethod;

  @ApiPropertyOptional({ type: TransactionResponseDto, nullable: true })
  transaction!: TransactionResponseDto | null;

  @ApiPropertyOptional({ nullable: true })
  installmentPlanId!: string | null;

  @ApiPropertyOptional({ nullable: true })
  firstBillingPeriod!: string | null;

  @ApiPropertyOptional({ nullable: true })
  accountBalance!: number | null;
}
