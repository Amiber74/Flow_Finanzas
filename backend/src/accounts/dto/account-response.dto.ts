import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AccountType, Currency } from '../../common/domain/finance.types';

export class AccountResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: AccountType })
  type!: AccountType;

  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty()
  balance!: number;

  @ApiPropertyOptional({
    nullable: true,
    example: '••••••••••••••••••8901',
  })
  maskedIdentifier!: string | null;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class TransferResultDto {
  @ApiProperty({ type: AccountResponseDto })
  sourceAccount!: AccountResponseDto;

  @ApiProperty({ type: AccountResponseDto })
  targetAccount!: AccountResponseDto;

  @ApiProperty()
  transactionId!: string;
}

export class ExchangeResultDto {
  @ApiProperty({ type: AccountResponseDto })
  sourceAccount!: AccountResponseDto;

  @ApiProperty({ type: AccountResponseDto })
  targetAccount!: AccountResponseDto;

  @ApiProperty()
  sourceAmount!: number;

  @ApiProperty()
  targetAmount!: number;

  @ApiProperty()
  exchangeRate!: number;

  @ApiProperty()
  exchangeGroupId!: string;
}
