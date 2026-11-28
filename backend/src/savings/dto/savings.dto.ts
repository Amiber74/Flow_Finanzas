import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Currency, SavingsRuleMode } from '../../common/domain/finance.types';

export class CreateSavingsRuleDto {
  @ApiProperty({ example: 'Fondo de Emergencia' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @ApiProperty({ enum: Currency, example: Currency.ARS })
  @IsEnum(Currency)
  currency!: Currency;

  @ApiProperty({ enum: SavingsRuleMode, example: SavingsRuleMode.PERCENTAGE })
  @IsEnum(SavingsRuleMode)
  mode!: SavingsRuleMode;

  @ApiProperty({ example: 20, description: 'Monto fijo o porcentaje (1..100)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  value!: number;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  sourceAccountId?: string | null;

  @ApiProperty({ description: 'ID de cuenta SAVINGS destino' })
  @IsString()
  @IsNotEmpty()
  targetSavingsAccountId!: string;
}

export class UpdateSavingsRuleDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ enum: SavingsRuleMode })
  @IsOptional()
  @IsEnum(SavingsRuleMode)
  mode?: SavingsRuleMode;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  value?: number;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  sourceAccountId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  targetSavingsAccountId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ExecuteSavingsAllocationDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  savingsRuleId?: string | null;

  @ApiPropertyOptional({
    description: 'ID del ciclo activo (si se omite usa el ciclo OPEN)',
  })
  @IsOptional()
  @IsString()
  payCycleId?: string;

  @ApiProperty({ description: 'Cuenta operativa origen' })
  @IsString()
  @IsNotEmpty()
  sourceAccountId!: string;

  @ApiProperty({ description: 'Cuenta de ahorro (SAVINGS) destino' })
  @IsString()
  @IsNotEmpty()
  targetSavingsAccountId!: string;

  @ApiProperty({ example: 300000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount!: number;

  @ApiPropertyOptional({
    description:
      'Cotización ARS/USD cuando la cuenta origen y la cuenta SAVINGS destino tienen distinta moneda',
    example: 1200,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  exchangeRate?: number;

  @ApiPropertyOptional({
    description:
      'Monto acreditado en la cuenta destino (alternativo o complementario a exchangeRate cuando hay conversión)',
    example: 250,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  targetAmount?: number;

  @ApiPropertyOptional({ example: 'Ahorro mensual Pay Yourself First' })
  @IsOptional()
  @IsString()
  @MaxLength(140)
  description?: string;

  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  executedAt?: string;
}

export class SavingsRuleResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty({ enum: Currency })
  targetCurrency!: Currency;

  @ApiProperty({ enum: SavingsRuleMode })
  mode!: SavingsRuleMode;

  @ApiProperty()
  value!: number;

  @ApiPropertyOptional({ nullable: true })
  sourceAccountId!: string | null;

  @ApiProperty()
  targetSavingsAccountId!: string;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class SavingsAllocationResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  payCycleId!: string;

  @ApiPropertyOptional({ nullable: true })
  savingsRuleId!: string | null;

  @ApiProperty()
  sourceAccountId!: string;

  @ApiProperty()
  targetSavingsAccountId!: string;

  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty({ enum: Currency })
  targetCurrency!: Currency;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  targetAmount!: number;

  @ApiPropertyOptional({ nullable: true })
  exchangeRate!: number | null;

  @ApiPropertyOptional({ nullable: true })
  exchangeGroupId!: string | null;

  @ApiProperty()
  transactionId!: string;

  @ApiProperty()
  executedAt!: string;
}
