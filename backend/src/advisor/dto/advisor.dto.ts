import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import {
  AdvisorMessageRole,
  AdvisorResponseMode,
} from '../interfaces/advisor-message-repository.interface';

export type AdvisorTipPriority = 'HIGH' | 'MEDIUM' | 'POSITIVE';

export type AdvisorHealthLevel = 'EXCELLENT' | 'GOOD' | 'WARNING' | 'CRITICAL';

export class AdvisorChatRequestDto {
  @ApiProperty({
    example:
      '¿Me conviene comprar una notebook de $600.000 en 6 cuotas con mi situación actual?',
    minLength: 2,
    maxLength: 1500,
    description: 'Consulta o escenario financiero planteado por el usuario',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2, {
    message: 'Escribí una consulta de al menos 2 caracteres.',
  })
  @MaxLength(1500, {
    message: 'La consulta no puede superar los 1500 caracteres.',
  })
  message!: string;
}

export class AdvisorTipDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: ['HIGH', 'MEDIUM', 'POSITIVE'] })
  priority!: AdvisorTipPriority;

  @ApiProperty()
  category!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  description!: string;

  @ApiPropertyOptional({ nullable: true })
  impactLabel!: string | null;

  @ApiPropertyOptional({ nullable: true })
  actionLabel!: string | null;

  @ApiPropertyOptional({ nullable: true })
  actionRoute!: string | null;
}

export class AdvisorMessageDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: ['user', 'assistant'] })
  role!: AdvisorMessageRole;

  @ApiProperty()
  content!: string;

  @ApiProperty({ enum: ['GEMINI', 'LOCAL_ENGINE'] })
  mode!: AdvisorResponseMode;

  @ApiProperty()
  createdAt!: string;
}

export class AdvisorMetricsSummaryDto {
  @ApiProperty()
  period!: string;

  @ApiProperty()
  hasActiveCycle!: boolean;

  @ApiProperty()
  freeBalanceArs!: number;

  @ApiProperty()
  freeBalanceUsd!: number;

  @ApiProperty()
  totalSavingsArs!: number;

  @ApiProperty()
  totalSavingsUsd!: number;

  @ApiProperty()
  monthlyIncomeArs!: number;

  @ApiProperty()
  monthlyIncomeUsd!: number;

  @ApiProperty()
  pendingObligationsCount!: number;

  @ApiProperty()
  overdueObligationsCount!: number;

  @ApiProperty()
  pendingObligationsArs!: number;

  @ApiProperty()
  pendingObligationsUsd!: number;

  @ApiProperty()
  creditCardsCycleArs!: number;

  @ApiProperty()
  creditCardsCycleUsd!: number;

  @ApiPropertyOptional({ nullable: true })
  savingsRateArsPct!: number | null;

  @ApiPropertyOptional({ nullable: true })
  fixedObligationsRatioArsPct!: number | null;

  @ApiPropertyOptional({ nullable: true })
  creditCardRatioArsPct!: number | null;

  @ApiProperty()
  pendingSavingsRulesCount!: number;
}

export class AdvisorOverviewResponseDto {
  @ApiProperty()
  aiEnabled!: boolean;

  @ApiProperty()
  aiModel!: string;

  @ApiProperty({ minimum: 0, maximum: 100 })
  healthScore!: number;

  @ApiProperty({ enum: ['EXCELLENT', 'GOOD', 'WARNING', 'CRITICAL'] })
  healthLevel!: AdvisorHealthLevel;

  @ApiProperty()
  summary!: string;

  @ApiProperty({ type: [AdvisorTipDto] })
  tips!: AdvisorTipDto[];

  @ApiProperty({ type: [String] })
  suggestedPrompts!: string[];

  @ApiProperty({ type: AdvisorMetricsSummaryDto })
  metricsSummary!: AdvisorMetricsSummaryDto;

  @ApiProperty({ type: [AdvisorMessageDto] })
  messages!: AdvisorMessageDto[];
}

export class AdvisorChatResponseDto {
  @ApiProperty({ type: AdvisorMessageDto })
  userMessage!: AdvisorMessageDto;

  @ApiProperty({ type: AdvisorMessageDto })
  assistantMessage!: AdvisorMessageDto;

  @ApiProperty({ enum: ['GEMINI', 'LOCAL_ENGINE'] })
  mode!: AdvisorResponseMode;

  @ApiPropertyOptional({ nullable: true })
  fallbackNotice!: string | null;
}

export class AdvisorClearResponseDto {
  @ApiProperty()
  clearedCount!: number;
}
