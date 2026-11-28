import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class InternalTransferDto {
  @ApiProperty({ description: 'ID de la cuenta origen' })
  @IsString()
  @IsNotEmpty()
  sourceAccountId!: string;

  @ApiProperty({ description: 'ID de la cuenta destino (misma moneda)' })
  @IsString()
  @IsNotEmpty()
  targetAccountId!: string;

  @ApiProperty({ example: 50000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount!: number;

  @ApiPropertyOptional({ example: 'Pase a Mercado Pago' })
  @IsOptional()
  @IsString()
  @MaxLength(140)
  description?: string;

  @ApiPropertyOptional({ example: '2026-11-27' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  occurredAt?: string;
}

export class CurrencyExchangeDto {
  @ApiProperty({ description: 'ID de la cuenta origen' })
  @IsString()
  @IsNotEmpty()
  sourceAccountId!: string;

  @ApiProperty({ description: 'ID de la cuenta destino (moneda opuesta)' })
  @IsString()
  @IsNotEmpty()
  targetAccountId!: string;

  @ApiProperty({
    description: 'Monto debitado de la cuenta origen',
    example: 120000,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  sourceAmount!: number;

  @ApiPropertyOptional({
    description: 'Cotización aplicada (ARS por 1 USD)',
    example: 1200,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  exchangeRate?: number;

  @ApiPropertyOptional({
    description:
      'Monto acreditado en la cuenta destino (si se omite, se calcula con exchangeRate)',
    example: 100,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  targetAmount?: number;

  @ApiPropertyOptional({ example: 'Compra USD MEP' })
  @IsOptional()
  @IsString()
  @MaxLength(140)
  description?: string;

  @ApiPropertyOptional({ example: '2026-11-27' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  occurredAt?: string;
}
