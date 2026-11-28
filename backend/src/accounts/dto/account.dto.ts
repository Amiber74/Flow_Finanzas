import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { AccountType, Currency } from '../../common/domain/finance.types';

export class CreateAccountDto {
  @ApiProperty({ example: 'Banco Principal' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @ApiProperty({ enum: AccountType, example: AccountType.BANK })
  @IsEnum(AccountType)
  type!: AccountType;

  @ApiProperty({ enum: Currency, example: Currency.ARS })
  @IsEnum(Currency)
  currency!: Currency;

  @ApiPropertyOptional({ example: 150000, default: 0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  balance?: number;

  @ApiPropertyOptional({
    description: 'CBU, CVU o alias (se almacena cifrado AES-256-GCM)',
    example: '0000003100012345678901',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  identifier?: string;
}

export class UpdateAccountDto {
  @ApiPropertyOptional({ example: 'Banco Galicia' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ enum: AccountType })
  @IsOptional()
  @IsEnum(AccountType)
  type?: AccountType;

  @ApiPropertyOptional({
    description: 'Nuevo CBU/CVU/Alias (string vacío para borrar)',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  identifier?: string | null;
}
