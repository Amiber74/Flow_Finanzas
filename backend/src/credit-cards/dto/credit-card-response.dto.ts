import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CardBrand,
  Currency,
  PlanType,
} from '../../common/domain/finance.types';

export class CreditCardResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: CardBrand })
  brand!: CardBrand;

  @ApiProperty({ example: '••••4512' })
  maskedCard!: string;

  @ApiProperty()
  closingDay!: number;

  @ApiProperty()
  dueDay!: number;

  @ApiPropertyOptional({ nullable: true })
  creditLimitArs!: number | null;

  @ApiPropertyOptional({ nullable: true })
  creditLimitUsd!: number | null;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class InstallmentPlanResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  creditCardId!: string;

  @ApiProperty({ enum: PlanType })
  planType!: PlanType;

  @ApiProperty()
  description!: string;

  @ApiProperty()
  category!: string;

  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty()
  purchaseDate!: string;

  @ApiProperty()
  totalAmount!: number;

  @ApiProperty()
  installmentAmount!: number;

  @ApiProperty()
  totalInstallments!: number;

  @ApiProperty()
  firstBillingPeriod!: string;

  @ApiPropertyOptional({ nullable: true })
  firstBillingPeriodOverride!: string | null;

  @ApiPropertyOptional({ nullable: true })
  endBillingPeriod!: string | null;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class BillingPreviewResponseDto {
  @ApiProperty()
  creditCardId!: string;

  @ApiProperty()
  closingDay!: number;

  @ApiProperty()
  purchaseDate!: string;

  @ApiProperty()
  computedFirstBillingPeriod!: string;

  @ApiProperty()
  effectiveFirstBillingPeriod!: string;

  @ApiProperty()
  isOverridden!: boolean;
}

export class CardStatementLineItemDto {
  @ApiProperty()
  planId!: string;

  @ApiProperty({ enum: PlanType })
  planType!: PlanType;

  @ApiProperty()
  description!: string;

  @ApiProperty()
  category!: string;

  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty()
  purchaseDate!: string;

  @ApiProperty()
  amount!: number;

  @ApiPropertyOptional({ nullable: true })
  installmentNumber!: number | null;

  @ApiPropertyOptional({ nullable: true })
  totalInstallments!: number | null;

  @ApiPropertyOptional({ nullable: true })
  remainingInstallments!: number | null;

  @ApiProperty({ example: '3/12' })
  label!: string;
}

export class CardStatementPaymentResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  creditCardId!: string;

  @ApiProperty()
  period!: string;

  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty()
  projectedAmount!: number;

  @ApiProperty()
  paidAmount!: number;

  @ApiProperty()
  accountId!: string;

  @ApiProperty()
  transactionId!: string;

  @ApiProperty()
  paidAt!: string;
}

export class CardPeriodSummaryDto {
  @ApiProperty()
  creditCardId!: string;

  @ApiProperty()
  cardName!: string;

  @ApiProperty({ enum: CardBrand })
  brand!: CardBrand;

  @ApiProperty()
  maskedCard!: string;

  @ApiProperty()
  closingDay!: number;

  @ApiProperty()
  dueDay!: number;

  @ApiProperty()
  dueDate!: string;

  @ApiProperty()
  period!: string;

  @ApiProperty()
  projectedArs!: number;

  @ApiProperty()
  projectedUsd!: number;

  @ApiProperty()
  effectiveArs!: number;

  @ApiProperty()
  effectiveUsd!: number;

  @ApiProperty()
  unpaidArs!: number;

  @ApiProperty()
  unpaidUsd!: number;

  @ApiProperty()
  isPaidArs!: boolean;

  @ApiProperty()
  isPaidUsd!: boolean;

  @ApiPropertyOptional({ nullable: true, type: CardStatementPaymentResponseDto })
  paymentArs!: CardStatementPaymentResponseDto | null;

  @ApiPropertyOptional({ nullable: true, type: CardStatementPaymentResponseDto })
  paymentUsd!: CardStatementPaymentResponseDto | null;

  @ApiProperty({ type: [CardStatementLineItemDto] })
  itemsArs!: CardStatementLineItemDto[];

  @ApiProperty({ type: [CardStatementLineItemDto] })
  itemsUsd!: CardStatementLineItemDto[];
}

export class PeriodCardsSummaryResponseDto {
  @ApiProperty()
  period!: string;

  @ApiProperty()
  totalArs!: number;

  @ApiProperty()
  totalUsd!: number;

  @ApiProperty({ type: [CardPeriodSummaryDto] })
  cards!: CardPeriodSummaryDto[];
}

export class CardProjectionSliceDto {
  @ApiProperty()
  creditCardId!: string;

  @ApiProperty()
  cardName!: string;

  @ApiProperty()
  maskedCard!: string;

  @ApiProperty()
  amountArs!: number;

  @ApiProperty()
  amountUsd!: number;

  @ApiProperty()
  itemsCount!: number;
}

export class ProjectionMonthDto {
  @ApiProperty()
  period!: string;

  @ApiProperty()
  totalArs!: number;

  @ApiProperty()
  totalUsd!: number;

  @ApiProperty({ type: [CardProjectionSliceDto] })
  byCard!: CardProjectionSliceDto[];
}

export class CardsProjectionResponseDto {
  @ApiProperty()
  fromPeriod!: string;

  @ApiProperty()
  months!: number;

  @ApiProperty({ type: [ProjectionMonthDto] })
  timeline!: ProjectionMonthDto[];
}
