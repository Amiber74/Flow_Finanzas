import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AccountResponseDto } from '../../accounts/dto/account-response.dto';
import { Currency, SavingsRuleMode } from '../../common/domain/finance.types';
import { CardPeriodSummaryDto } from '../../credit-cards/dto/credit-card-response.dto';
import {
  CycleObligationResponseDto,
  PayCycleResponseDto,
} from '../../pay-cycles/dto/pay-cycle.dto';
import { TransactionResponseDto } from '../../transactions/dto/transaction.dto';

export class FormulaBreakdownDto {
  @ApiProperty()
  initialRollover!: number;

  @ApiProperty()
  salaryCollected!: number;

  @ApiProperty()
  extraIncome!: number;

  @ApiProperty()
  netExchangeAdjustment!: number;

  @ApiProperty()
  savingsSeparated!: number;

  @ApiProperty()
  obligationsPaid!: number;

  @ApiProperty()
  obligationsPending!: number;

  @ApiProperty()
  creditCardsCycleTotal!: number;

  @ApiProperty()
  dailyCashDebitExpenses!: number;
}

export class CurrencyMetricsDto {
  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty()
  totalPhysicalBalance!: number;

  @ApiProperty()
  spendingAccountsBalance!: number;

  @ApiProperty()
  savingsAccountsBalance!: number;

  @ApiProperty()
  realFreeBalance!: number;

  @ApiProperty({ type: FormulaBreakdownDto })
  formula!: FormulaBreakdownDto;
}

export class CurrenciesDashboardDto {
  @ApiProperty({ type: CurrencyMetricsDto })
  ARS!: CurrencyMetricsDto;

  @ApiProperty({ type: CurrencyMetricsDto })
  USD!: CurrencyMetricsDto;
}

export class ObligationViewDto extends CycleObligationResponseDto {
  @ApiProperty({ enum: ['OK', 'DUE_SOON', 'OVERDUE'] })
  urgency!: 'OK' | 'DUE_SOON' | 'OVERDUE';

  @ApiProperty()
  daysUntilDue!: number;
}

export class SavingsRuleStatusDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty({ enum: Currency })
  targetCurrency!: Currency;

  @ApiProperty()
  requiresExchange!: boolean;

  @ApiProperty()
  targetAccountName!: string;

  @ApiProperty({ enum: SavingsRuleMode })
  mode!: SavingsRuleMode;

  @ApiProperty()
  value!: number;

  @ApiPropertyOptional({ nullable: true })
  sourceAccountId!: string | null;

  @ApiProperty()
  targetSavingsAccountId!: string;

  @ApiProperty()
  suggestedAmount!: number;

  @ApiProperty()
  allocatedInCycle!: number;

  @ApiProperty()
  allocatedTargetAmountInCycle!: number;

  @ApiProperty()
  remainingToAllocate!: number;

  @ApiProperty()
  isCompleted!: boolean;
}

export class DashboardAlertDto {
  @ApiProperty({ enum: ['OVERDUE', 'DUE_SOON', 'SAVINGS_PENDING'] })
  severity!: 'OVERDUE' | 'DUE_SOON' | 'SAVINGS_PENDING';

  @ApiProperty({ enum: ['OBLIGATION', 'CREDIT_CARD', 'SAVINGS'] })
  kind!: 'OBLIGATION' | 'CREDIT_CARD' | 'SAVINGS';

  @ApiProperty()
  title!: string;

  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty()
  amount!: number;

  @ApiPropertyOptional({ nullable: true })
  dueDate!: string | null;
}

export class DashboardResponseDto {
  @ApiProperty()
  referenceDate!: string;

  @ApiProperty()
  period!: string;

  @ApiPropertyOptional({ nullable: true, type: PayCycleResponseDto })
  activeCycle!: PayCycleResponseDto | null;

  @ApiProperty({ type: CurrenciesDashboardDto })
  currencies!: CurrenciesDashboardDto;

  @ApiProperty({ type: [AccountResponseDto] })
  accounts!: AccountResponseDto[];

  @ApiProperty({ type: [ObligationViewDto] })
  obligations!: ObligationViewDto[];

  @ApiProperty({ type: [CardPeriodSummaryDto] })
  creditCardSummaries!: CardPeriodSummaryDto[];

  @ApiProperty({ type: [SavingsRuleStatusDto] })
  savingsRulesStatus!: SavingsRuleStatusDto[];

  @ApiProperty({ type: [DashboardAlertDto] })
  alerts!: DashboardAlertDto[];

  @ApiProperty({ type: [TransactionResponseDto] })
  recentTransactions!: TransactionResponseDto[];
}
