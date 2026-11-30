import { Injectable } from '@nestjs/common';
import {
  AccountType,
  Currency,
  ObligationStatus,
  TransactionType,
} from '../common/domain/finance.types';
import { roundMoney } from '../common/domain/money-date.utils';
import { CreditCardsService } from '../credit-cards/credit-cards.service';
import { DashboardService } from '../dashboard/dashboard.service';
import { CurrencyMetricsDto, DashboardResponseDto } from '../dashboard/dto/dashboard.dto';
import {
  AdvisorHealthLevel,
  AdvisorMetricsSummaryDto,
  AdvisorTipDto,
} from './dto/advisor.dto';

interface CurrencySnapshot {
  totalPhysicalBalance: number;
  spendingAccountsBalance: number;
  savingsAccountsBalance: number;
  realFreeBalance: number;
  salaryCollected: number;
  extraIncome: number;
  totalIncome: number;
  savingsSeparated: number;
  obligationsPaid: number;
  obligationsPending: number;
  creditCardsCycleTotal: number;
  dailyCashDebitExpenses: number;
  netExchangeAdjustment: number;
  savingsRatePct: number | null;
  fixedRatioPct: number | null;
  cardRatioPct: number | null;
}

interface SanitizedPendingObligation {
  description: string;
  category: string;
  currency: Currency;
  amount: number;
  dueDate: string;
  urgency: 'OK' | 'DUE_SOON' | 'OVERDUE';
  daysUntilDue: number;
}

interface SanitizedCreditCardSummary {
  cardName: string;
  dueDate: string;
  unpaidArs: number;
  unpaidUsd: number;
  projectedArs: number;
  projectedUsd: number;
}

interface SanitizedPendingSavingsRule {
  name: string;
  currency: Currency;
  targetCurrency: Currency;
  requiresExchange: boolean;
  remainingToAllocate: number;
  suggestedAmount: number;
}

interface CategorySpendSlice {
  category: string;
  amount: number;
}

export interface FinancialContextSnapshot {
  referenceDate: string;
  period: string;
  hasActiveCycle: boolean;
  cycleStartDate: string | null;
  operatingAccountsCount: number;
  savingsAccountsCount: number;
  ars: CurrencySnapshot;
  usd: CurrencySnapshot;
  pendingObligations: SanitizedPendingObligation[];
  creditCards: SanitizedCreditCardSummary[];
  cardProjection6m: Array<{
    period: string;
    totalArs: number;
    totalUsd: number;
  }>;
  pendingSavingsRules: SanitizedPendingSavingsRule[];
  topExpenseCategoriesArs: CategorySpendSlice[];
  topExpenseCategoriesUsd: CategorySpendSlice[];
}

export interface FinancialDiagnosticResult {
  healthScore: number;
  healthLevel: AdvisorHealthLevel;
  summary: string;
  tips: AdvisorTipDto[];
  suggestedPrompts: string[];
  metricsSummary: AdvisorMetricsSummaryDto;
}

interface ParsedPurchaseScenario {
  amount: number;
  currency: Currency;
  installments: number;
  perInstallment: number;
}

const PRIORITY_WEIGHT: Record<AdvisorTipDto['priority'], number> = {
  HIGH: 0,
  MEDIUM: 1,
  POSITIVE: 2,
};

function formatArs(value: number): string {
  const formatted = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
  return `$${formatted}`;
}

function formatUsd(value: number): string {
  const formatted = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
  return `US$${formatted}`;
}

function formatCurrency(value: number, currency: Currency): string {
  return currency === Currency.ARS ? formatArs(value) : formatUsd(value);
}

@Injectable()
export class AdvisorInsightsService {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly creditCardsService: CreditCardsService,
  ) {}

  private buildCurrencySnapshot(
    metrics: CurrencyMetricsDto,
    hasActiveCycle: boolean,
  ): CurrencySnapshot {
    const totalIncome = roundMoney(
      metrics.formula.salaryCollected + metrics.formula.extraIncome,
    );
    const totalFixed = roundMoney(
      metrics.formula.obligationsPaid + metrics.formula.obligationsPending,
    );

    const savingsRatePct =
      hasActiveCycle && totalIncome > 0
        ? roundMoney((metrics.formula.savingsSeparated / totalIncome) * 100)
        : null;
    const fixedRatioPct =
      hasActiveCycle && totalIncome > 0
        ? roundMoney((totalFixed / totalIncome) * 100)
        : null;
    const cardRatioPct =
      hasActiveCycle && totalIncome > 0
        ? roundMoney(
            (metrics.formula.creditCardsCycleTotal / totalIncome) * 100,
          )
        : null;

    return {
      totalPhysicalBalance: metrics.totalPhysicalBalance,
      spendingAccountsBalance: metrics.spendingAccountsBalance,
      savingsAccountsBalance: metrics.savingsAccountsBalance,
      realFreeBalance: metrics.realFreeBalance,
      salaryCollected: metrics.formula.salaryCollected,
      extraIncome: metrics.formula.extraIncome,
      totalIncome,
      savingsSeparated: metrics.formula.savingsSeparated,
      obligationsPaid: metrics.formula.obligationsPaid,
      obligationsPending: metrics.formula.obligationsPending,
      creditCardsCycleTotal: metrics.formula.creditCardsCycleTotal,
      dailyCashDebitExpenses: metrics.formula.dailyCashDebitExpenses,
      netExchangeAdjustment: metrics.formula.netExchangeAdjustment,
      savingsRatePct,
      fixedRatioPct,
      cardRatioPct,
    };
  }

  private aggregateTopCategories(
    dashboard: DashboardResponseDto,
    currency: Currency,
  ): CategorySpendSlice[] {
    const totals = new Map<string, number>();
    const add = (category: string, amount: number) => {
      if (amount <= 0) return;
      const key = category.trim() || 'Otros';
      totals.set(key, roundMoney((totals.get(key) ?? 0) + amount));
    };

    for (const ob of dashboard.obligations) {
      if (ob.currency !== currency) continue;
      add(ob.category, ob.paidAmount ?? ob.estimatedAmount);
    }

    for (const card of dashboard.creditCardSummaries) {
      const items = currency === Currency.ARS ? card.itemsArs : card.itemsUsd;
      for (const item of items) {
        add(item.category, item.amount);
      }
    }

    for (const tx of dashboard.recentTransactions) {
      if (tx.currency !== currency) continue;
      if (tx.type !== TransactionType.DAILY_EXPENSE || tx.creditCardId) {
        continue;
      }
      if (dashboard.activeCycle && tx.payCycleId !== dashboard.activeCycle.id) {
        continue;
      }
      add(tx.category, tx.amount);
    }

    return Array.from(totals.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  }

  async buildSnapshot(): Promise<FinancialContextSnapshot> {
    const dashboard = await this.dashboardService.getDashboard();
    const projection = await this.creditCardsService.getProjection(
      dashboard.period,
      6,
    );

    const hasActiveCycle = Boolean(dashboard.activeCycle);
    const ars = this.buildCurrencySnapshot(
      dashboard.currencies.ARS,
      hasActiveCycle,
    );
    const usd = this.buildCurrencySnapshot(
      dashboard.currencies.USD,
      hasActiveCycle,
    );

    const operatingAccountsCount = dashboard.accounts.filter(
      (a) => a.isActive && a.type !== AccountType.SAVINGS,
    ).length;
    const savingsAccountsCount = dashboard.accounts.filter(
      (a) => a.isActive && a.type === AccountType.SAVINGS,
    ).length;

    const pendingObligations: SanitizedPendingObligation[] = dashboard.obligations
      .filter((ob) => ob.status === ObligationStatus.PENDING)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 15)
      .map((ob) => ({
        description: ob.description,
        category: ob.category,
        currency: ob.currency,
        amount: ob.estimatedAmount,
        dueDate: ob.dueDate,
        urgency: ob.urgency,
        daysUntilDue: ob.daysUntilDue,
      }));

    // Excluimos maskedCard, lastFourDigits e IDs internos por privacidad.
    const creditCards: SanitizedCreditCardSummary[] =
      dashboard.creditCardSummaries.map((card) => ({
        cardName: card.cardName,
        dueDate: card.dueDate,
        unpaidArs: card.unpaidArs,
        unpaidUsd: card.unpaidUsd,
        projectedArs: card.projectedArs,
        projectedUsd: card.projectedUsd,
      }));

    const pendingSavingsRules: SanitizedPendingSavingsRule[] =
      dashboard.savingsRulesStatus
        .filter((rule) => rule.remainingToAllocate > 0)
        .map((rule) => ({
          name: rule.name,
          currency: rule.currency,
          targetCurrency: rule.targetCurrency,
          requiresExchange: rule.requiresExchange,
          remainingToAllocate: rule.remainingToAllocate,
          suggestedAmount: rule.suggestedAmount,
        }));

    return {
      referenceDate: dashboard.referenceDate,
      period: dashboard.period,
      hasActiveCycle,
      cycleStartDate: dashboard.activeCycle?.startDate ?? null,
      operatingAccountsCount,
      savingsAccountsCount,
      ars,
      usd,
      pendingObligations,
      creditCards,
      cardProjection6m: projection.timeline.map((month) => ({
        period: month.period,
        totalArs: month.totalArs,
        totalUsd: month.totalUsd,
      })),
      pendingSavingsRules,
      topExpenseCategoriesArs: this.aggregateTopCategories(
        dashboard,
        Currency.ARS,
      ),
      topExpenseCategoriesUsd: this.aggregateTopCategories(
        dashboard,
        Currency.USD,
      ),
    };
  }

  buildDiagnostic(snapshot: FinancialContextSnapshot): FinancialDiagnosticResult {
    const overdueObligations = snapshot.pendingObligations.filter(
      (ob) => ob.urgency === 'OVERDUE',
    );
    const dueSoonObligations = snapshot.pendingObligations.filter(
      (ob) => ob.urgency === 'DUE_SOON',
    );
    const pendingObligationsArs = roundMoney(
      snapshot.pendingObligations
        .filter((ob) => ob.currency === Currency.ARS)
        .reduce((sum, ob) => sum + ob.amount, 0),
    );
    const pendingObligationsUsd = roundMoney(
      snapshot.pendingObligations
        .filter((ob) => ob.currency === Currency.USD)
        .reduce((sum, ob) => sum + ob.amount, 0),
    );

    let score = snapshot.hasActiveCycle ? 75 : 68;

    if (snapshot.ars.realFreeBalance < 0) {
      score -= 30;
    } else if (snapshot.ars.realFreeBalance === 0 && snapshot.ars.totalIncome > 0) {
      score -= 8;
    }

    if (snapshot.ars.totalIncome > 0) {
      const freeRatio = snapshot.ars.realFreeBalance / snapshot.ars.totalIncome;
      if (freeRatio >= 0.25) {
        score += 6;
      } else if (freeRatio >= 0 && freeRatio < 0.1) {
        score -= 6;
      }
    }

    if (snapshot.usd.realFreeBalance < 0) {
      score -= 15;
    }

    score -= Math.min(overdueObligations.length * 15, 30);
    score -= Math.min(dueSoonObligations.length * 4, 12);

    if (snapshot.ars.savingsRatePct !== null) {
      if (snapshot.ars.savingsRatePct >= 20) {
        score += 15;
      } else if (snapshot.ars.savingsRatePct >= 10) {
        score += 9;
      } else if (snapshot.ars.savingsRatePct > 0) {
        score += 4;
      } else {
        score -= 10;
      }
    }

    if (snapshot.hasActiveCycle && snapshot.pendingSavingsRules.length > 0) {
      score -= 6;
    }

    if (snapshot.ars.cardRatioPct !== null) {
      if (snapshot.ars.cardRatioPct >= 50) {
        score -= 20;
      } else if (snapshot.ars.cardRatioPct >= 35) {
        score -= 12;
      } else if (snapshot.ars.cardRatioPct >= 25) {
        score -= 5;
      } else if (
        snapshot.ars.cardRatioPct <= 15 &&
        snapshot.ars.creditCardsCycleTotal > 0
      ) {
        score += 4;
      }
    }

    if (snapshot.ars.fixedRatioPct !== null) {
      if (snapshot.ars.fixedRatioPct >= 70) {
        score -= 12;
      } else if (snapshot.ars.fixedRatioPct <= 45) {
        score += 4;
      }
    }

    if (
      snapshot.ars.savingsAccountsBalance > 0 ||
      snapshot.usd.savingsAccountsBalance > 0
    ) {
      score += 6;
    } else {
      score -= 8;
    }

    const healthScore = Math.max(0, Math.min(100, Math.round(score)));
    const healthLevel: AdvisorHealthLevel =
      healthScore >= 80
        ? 'EXCELLENT'
        : healthScore >= 60
          ? 'GOOD'
          : healthScore >= 40
            ? 'WARNING'
            : 'CRITICAL';

    const tips: AdvisorTipDto[] = [];

    if (snapshot.operatingAccountsCount === 0) {
      tips.push({
        id: 'setup-accounts',
        priority: 'HIGH',
        category: 'Configuración',
        title: 'Creá tus cuentas operativas y de ahorro',
        description:
          'Necesitás al menos una cuenta operativa (banco, billetera o efectivo) y una de ahorro para que podamos calcular tu Saldo Libre Real.',
        impactLabel: 'Paso inicial',
        actionLabel: 'Ir a Cuentas',
        actionRoute: '/cuentas',
      });
    } else if (!snapshot.hasActiveCycle) {
      tips.push({
        id: 'open-cycle',
        priority: 'MEDIUM',
        category: 'Ciclo mensual',
        title: 'Abrí el ciclo del mes para proyectar tu disponible',
        description:
          `Tenés ${formatArs(snapshot.ars.spendingAccountsBalance)} y ${formatUsd(snapshot.usd.spendingAccountsBalance)} en cuentas operativas, pero sin un ciclo activo no se descuentan tus gastos fijos.`,
        impactLabel: 'Claridad mensual',
        actionLabel: 'Ir al Inicio',
        actionRoute: '/',
      });
    }

    if (snapshot.ars.realFreeBalance < 0) {
      const deficit = Math.abs(snapshot.ars.realFreeBalance);
      tips.push({
        id: 'ars-negative-free',
        priority: 'HIGH',
        category: 'Liquidez ARS',
        title: `Déficit proyectado de ${formatArs(deficit)} en ARS`,
        description:
          'Entre obligaciones pendientes y resúmenes de tarjeta superás tu disponible operativo en pesos. Frená gastos variables no esenciales y cubrí la diferencia antes de los vencimientos.',
        impactLabel: `Faltante ${formatArs(deficit)}`,
        actionLabel: 'Revisar Inicio',
        actionRoute: '/',
      });
    }

    if (snapshot.usd.realFreeBalance < 0) {
      const deficitUsd = Math.abs(snapshot.usd.realFreeBalance);
      tips.push({
        id: 'usd-negative-free',
        priority: 'HIGH',
        category: 'Liquidez USD',
        title: `Compromisos en USD superan tu saldo libre por ${formatUsd(deficitUsd)}`,
        description:
          'Tus consumos o gastos fijos en dólares exceden tus cuentas operativas en USD. Evaluá dolarizar excedentes en pesos o cubrirlo desde ahorros.',
        impactLabel: `Faltante ${formatUsd(deficitUsd)}`,
        actionLabel: 'Cambio de divisa',
        actionRoute: '/cuentas',
      });
    }

    if (overdueObligations.length > 0) {
      const firstOverdue = overdueObligations[0];
      tips.push({
        id: 'overdue-obligations',
        priority: 'HIGH',
        category: 'Vencimientos',
        title: `${overdueObligations.length} obligación(es) vencida(s) (${firstOverdue.description})`,
        description:
          `Tenés pagos vencidos por ${pendingObligationsArs > 0 ? formatArs(pendingObligationsArs) : ''}${pendingObligationsArs > 0 && pendingObligationsUsd > 0 ? ' y ' : ''}${pendingObligationsUsd > 0 ? formatUsd(pendingObligationsUsd) : ''}. Regularizalos hoy para evitar intereses o recargos.`,
        impactLabel: 'Urgente',
        actionLabel: 'Pagar en Inicio',
        actionRoute: '/',
      });
    } else if (dueSoonObligations.length > 0) {
      const soon = dueSoonObligations[0];
      tips.push({
        id: 'due-soon-obligations',
        priority: 'MEDIUM',
        category: 'Vencimientos',
        title: `Vencimiento cercano: ${soon.description}`,
        description:
          `Vence el ${soon.dueDate} por ${formatCurrency(soon.amount, soon.currency)}. Reservar ese pago hoy evita descuidos al cierre del ciclo.`,
        impactLabel: `${soon.daysUntilDue <= 0 ? 'Vence hoy' : `En ${soon.daysUntilDue} días`}`,
        actionLabel: 'Ver obligaciones',
        actionRoute: '/',
      });
    }

    if (snapshot.hasActiveCycle && snapshot.pendingSavingsRules.length > 0) {
      const topRule = snapshot.pendingSavingsRules[0];
      tips.push({
        id: 'pay-yourself-first',
        priority: 'HIGH',
        category: 'Pay Yourself First',
        title: `Te falta separar ahorro de "${topRule.name}"`,
        description:
          `Todavía tenés ${formatCurrency(topRule.remainingToAllocate, topRule.currency)} pendientes en esta regla${topRule.requiresExchange ? ` (dolarizando hacia ${topRule.targetCurrency})` : ''}. Separarlo antes de gastar protege tu meta mensual.`,
        impactLabel: formatCurrency(topRule.remainingToAllocate, topRule.currency),
        actionLabel: 'Separar ahorro',
        actionRoute: '/',
      });
    } else if (
      snapshot.hasActiveCycle &&
      snapshot.ars.savingsRatePct !== null &&
      snapshot.ars.savingsRatePct < 10 &&
      snapshot.ars.realFreeBalance > 0
    ) {
      const extraTarget = roundMoney(snapshot.ars.totalIncome * 0.1 - snapshot.ars.savingsSeparated);
      const suggestedExtra = Math.min(extraTarget, roundMoney(snapshot.ars.realFreeBalance * 0.5));
      if (suggestedExtra > 0) {
        tips.push({
          id: 'boost-savings-rate',
          priority: 'MEDIUM',
          category: 'Ahorro',
          title: `Tu tasa de ahorro está en ${snapshot.ars.savingsRatePct}%`,
          description:
            `Tenés ${formatArs(snapshot.ars.realFreeBalance)} de saldo libre. Separar ${formatArs(suggestedExtra)} adicionales te acerca al objetivo mínimo del 10% mensual.`,
          impactLabel: `+${formatArs(suggestedExtra)} a ahorro`,
          actionLabel: 'Reglas de ahorro',
          actionRoute: '/plan',
        });
      }
    }

    if (snapshot.ars.cardRatioPct !== null && snapshot.ars.cardRatioPct >= 30) {
      tips.push({
        id: 'high-card-load',
        priority: 'HIGH',
        category: 'Tarjetas',
        title: `Tarjetas comprometen el ${snapshot.ars.cardRatioPct}% de tus ingresos en ARS`,
        description:
          `Sumás ${formatArs(snapshot.ars.creditCardsCycleTotal)} este período. Evitá sumar nuevas cuotas hasta que bajen por debajo del 25% de tu ingreso mensual.`,
        impactLabel: `${snapshot.ars.cardRatioPct}% del ingreso`,
        actionLabel: 'Ver proyección',
        actionRoute: '/tarjetas',
      });
    } else if (snapshot.cardProjection6m.length >= 2) {
      const currentMonthArs = snapshot.cardProjection6m[0]?.totalArs ?? 0;
      const futurePeak = snapshot.cardProjection6m
        .slice(1)
        .reduce(
          (best, item) => (item.totalArs > best.totalArs ? item : best),
          snapshot.cardProjection6m[1],
        );
      if (
        futurePeak &&
        futurePeak.totalArs > Math.max(currentMonthArs * 1.2, 50_000)
      ) {
        tips.push({
          id: 'card-projection-peak',
          priority: 'MEDIUM',
          category: 'Proyección 6 meses',
          title: `Pico de tarjeta proyectado en ${futurePeak.period}`,
          description:
            `En ${futurePeak.period} tus resúmenes ya acumulan ${formatArs(futurePeak.totalArs)}. Planificá tus próximas compras en cuotas para no superponer vencimientos en ese mes.`,
          impactLabel: formatArs(futurePeak.totalArs),
          actionLabel: 'Abrir Tarjetas',
          actionRoute: '/tarjetas',
        });
      }
    }

    if (
      snapshot.topExpenseCategoriesArs.length > 0 &&
      snapshot.ars.totalIncome > 0
    ) {
      const topCat = snapshot.topExpenseCategoriesArs[0];
      const catShare = roundMoney((topCat.amount / snapshot.ars.totalIncome) * 100);
      if (catShare >= 22) {
        tips.push({
          id: 'top-category-share',
          priority: 'MEDIUM',
          category: 'Distribución',
          title: `"${topCat.category}" concentra el ${catShare}% de tus ingresos`,
          description:
            `Acumula ${formatArs(topCat.amount)} en el ciclo actual. Revisar un recorte del 10% (${formatArs(roundMoney(topCat.amount * 0.1))}) liberaría margen directo para ahorro o cuotas.`,
          impactLabel: `Top gasto: ${formatArs(topCat.amount)}`,
          actionLabel: 'Ver movimientos',
          actionRoute: '/plan',
        });
      }
    }

    if (
      snapshot.ars.savingsAccountsBalance === 0 &&
      snapshot.usd.savingsAccountsBalance === 0
    ) {
      tips.push({
        id: 'emergency-fund-start',
        priority: 'MEDIUM',
        category: 'Fondo de respaldo',
        title: 'Empezá un colchón de emergencia separado',
        description:
          'Tus cuentas de ahorro están en cero. Crear una cuenta SAVINGS (en ARS o USD) y automatizar un monto fijo al cobrar reduce la dependencia de la tarjeta ante imprevistos.',
        impactLabel: 'Meta 1 a 3 meses',
        actionLabel: 'Crear cuenta ahorro',
        actionRoute: '/cuentas',
      });
    }

    if (
      snapshot.hasActiveCycle &&
      snapshot.ars.realFreeBalance > 0 &&
      overdueObligations.length === 0 &&
      (snapshot.ars.savingsRatePct ?? 0) >= 15
    ) {
      tips.push({
        id: 'healthy-habit',
        priority: 'POSITIVE',
        category: 'Buen hábito',
        title: `Excelente disciplina: ${snapshot.ars.savingsRatePct}% ya separado en ahorro`,
        description:
          `Mantenés saldo libre positivo (${formatArs(snapshot.ars.realFreeBalance)}) y sin pagos vencidos. Si te sobra excedente al cierre, evaluá enviarlo a ahorro en USD o inversión.`,
        impactLabel: 'Ciclo bajo control',
        actionLabel: null,
        actionRoute: null,
      });
    }

    if (tips.length === 0) {
      tips.push({
        id: 'balanced-cycle',
        priority: 'POSITIVE',
        category: 'Panorama general',
        title: 'Tus cuentas y obligaciones están equilibradas',
        description:
          `Disponés de ${formatArs(snapshot.ars.realFreeBalance)} libres en ARS y ${formatUsd(snapshot.usd.realFreeBalance)} en USD. Mantené el hábito de registrar gastos diarios al instante.`,
        impactLabel: 'Estable',
        actionLabel: null,
        actionRoute: null,
      });
    }

    const sortedTips = tips
      .sort((a, b) => PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority])
      .slice(0, 6);

    const summary = this.buildSummarySentence(snapshot, healthLevel);
    const suggestedPrompts = this.buildSuggestedPrompts(snapshot);

    return {
      healthScore,
      healthLevel,
      summary,
      tips: sortedTips,
      suggestedPrompts,
      metricsSummary: {
        period: snapshot.period,
        hasActiveCycle: snapshot.hasActiveCycle,
        freeBalanceArs: snapshot.ars.realFreeBalance,
        freeBalanceUsd: snapshot.usd.realFreeBalance,
        totalSavingsArs: snapshot.ars.savingsAccountsBalance,
        totalSavingsUsd: snapshot.usd.savingsAccountsBalance,
        monthlyIncomeArs: snapshot.ars.totalIncome,
        monthlyIncomeUsd: snapshot.usd.totalIncome,
        pendingObligationsCount: snapshot.pendingObligations.length,
        overdueObligationsCount: overdueObligations.length,
        pendingObligationsArs,
        pendingObligationsUsd,
        creditCardsCycleArs: snapshot.ars.creditCardsCycleTotal,
        creditCardsCycleUsd: snapshot.usd.creditCardsCycleTotal,
        savingsRateArsPct: snapshot.ars.savingsRatePct,
        fixedObligationsRatioArsPct: snapshot.ars.fixedRatioPct,
        creditCardRatioArsPct: snapshot.ars.cardRatioPct,
        pendingSavingsRulesCount: snapshot.pendingSavingsRules.length,
      },
    };
  }

  private buildSummarySentence(
    snapshot: FinancialContextSnapshot,
    level: AdvisorHealthLevel,
  ): string {
    if (!snapshot.hasActiveCycle) {
      return `Sin ciclo abierto para ${snapshot.period}. Saldo operativo: ${formatArs(snapshot.ars.spendingAccountsBalance)} y ${formatUsd(snapshot.usd.spendingAccountsBalance)}; ahorro acumulado: ${formatArs(snapshot.ars.savingsAccountsBalance)} y ${formatUsd(snapshot.usd.savingsAccountsBalance)}.`;
    }

    const prefix =
      level === 'EXCELLENT'
        ? 'Tu ciclo está muy sólido.'
        : level === 'GOOD'
          ? 'Tu situación general es saludable con margen de mejora.'
          : level === 'WARNING'
            ? 'Tu margen mensual requiere atención en algunos frentes.'
            : 'Situación ajustada: priorizá liquidez y vencimientos urgentes.';

    return `${prefix} Tenés ${formatArs(snapshot.ars.realFreeBalance)} y ${formatUsd(snapshot.usd.realFreeBalance)} de Saldo Libre Real${snapshot.ars.savingsRatePct !== null ? `, con ${snapshot.ars.savingsRatePct}% de ahorro separado en ARS` : ''}.`;
  }

  private buildSuggestedPrompts(snapshot: FinancialContextSnapshot): string[] {
    const prompts: string[] = [];
    const safeInstallment =
      snapshot.ars.realFreeBalance > 30_000
        ? Math.max(20_000, Math.round((snapshot.ars.realFreeBalance * 0.35) / 1000) * 1000 * 6)
        : 300_000;

    prompts.push(
      `¿Puedo asumir una compra de ${formatArs(safeInstallment)} en 6 cuotas sin desordenar mis cuentas?`,
    );

    if (snapshot.ars.creditCardsCycleTotal > 0) {
      prompts.push(
        'Analizá mis resúmenes y proyección de tarjetas: ¿qué tan comprometidos están mis próximos meses?',
      );
    } else {
      prompts.push(
        '¿Cómo puedo organizar mejor mis gastos fijos y tarjetas desde este mes?',
      );
    }

    if (snapshot.ars.realFreeBalance > 0) {
      prompts.push(
        '¿Cuánto de mi saldo libre actual me conviene ahorrar o dolarizar antes de fin de ciclo?',
      );
    } else {
      prompts.push(
        '¿Qué pasos concretos me recomendás esta semana para salir de déficit y equilibrar el mes?',
      );
    }

    prompts.push(
      'Dame 3 tips prácticos personalizados según mis categorías de gasto actuales.',
    );

    return prompts;
  }

  serializeContextForAi(
    snapshot: FinancialContextSnapshot,
    diagnostic: FinancialDiagnosticResult,
  ): string {
    return JSON.stringify({
      fechaReferencia: snapshot.referenceDate,
      periodo: snapshot.period,
      cicloActivo: snapshot.hasActiveCycle,
      inicioCiclo: snapshot.cycleStartDate,
      saludFinanciera: {
        puntaje: diagnostic.healthScore,
        nivel: diagnostic.healthLevel,
        resumen: diagnostic.summary,
      },
      cantidadesCuentas: {
        operativas: snapshot.operatingAccountsCount,
        ahorro: snapshot.savingsAccountsCount,
      },
      metricasARS: snapshot.ars,
      metricasUSD: snapshot.usd,
      obligacionesPendientes: snapshot.pendingObligations,
      tarjetasResumenActualSinIdentificadores: snapshot.creditCards,
      proyeccionTarjetas6Meses: snapshot.cardProjection6m,
      reglasAhorroPendientes: snapshot.pendingSavingsRules,
      topCategoriasGastoARS: snapshot.topExpenseCategoriesArs,
      topCategoriasGastoUSD: snapshot.topExpenseCategoriesUsd,
      alertasDetectadas: diagnostic.tips.map((t) => ({
        prioridad: t.priority,
        categoria: t.category,
        titulo: t.title,
        impacto: t.impactLabel,
      })),
    });
  }

  private parsePurchaseScenario(message: string): ParsedPurchaseScenario | null {
    const isPurchaseIntent =
      /(compr|cuota|gastar|gasto|financ|celular|notebook|tele|heladera|pasaje|viaje|auto|moto|invertir|pagar|asumir|puedo|conviene)/i.test(
        message,
      );
    if (!isPurchaseIntent) {
      return null;
    }

    const installmentMatch = /(\d{1,2})\s*(?:cuotas?|pagos?)/i.exec(message);
    const installments = installmentMatch
      ? Math.max(1, Math.min(48, Number(installmentMatch[1])))
      : 1;

    const withoutInstallmentDigits = installmentMatch
      ? message.replace(installmentMatch[0], ' ')
      : message;

    const amountRegex =
      /(usd|u\$s|us\$|\$)?\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(k|mil|m|millones?)?\s*(usd|u\$s|d[oó]lares?|ars|pesos)?/gi;

    let selected: { amount: number; currency: Currency } | null = null;
    for (const match of withoutInstallmentDigits.matchAll(amountRegex)) {
      const rawNum = match[2];
      const suffix = (match[3] ?? '').toLowerCase();
      const prefixCur = (match[1] ?? '').toLowerCase();
      const suffixCur = (match[4] ?? '').toLowerCase();

      let normalized = rawNum;
      if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(rawNum)) {
        normalized = rawNum.replace(/\./g, '').replace(',', '.');
      } else if (rawNum.includes(',') && !rawNum.includes('.')) {
        normalized = rawNum.replace(',', '.');
      }

      let value = Number(normalized);
      if (!Number.isFinite(value) || value <= 0) {
        continue;
      }

      if (suffix === 'k' || suffix === 'mil') {
        value *= 1000;
      } else if (suffix.startsWith('m')) {
        value *= 1_000_000;
      }

      // Ignoramos porcentajes o días sueltos muy chicos sin símbolo monetario
      const hasCurrencyHint = Boolean(prefixCur || suffixCur || suffix);
      if (!hasCurrencyHint && value < 500) {
        continue;
      }

      const mentionsUsd =
        /usd|u\$s|us\$|d[oó]lar/.test(`${prefixCur} ${suffixCur}`) ||
        /\b(usd|u\$s|d[oó]lares)\b/i.test(message);

      selected = {
        amount: roundMoney(value),
        currency: mentionsUsd ? Currency.USD : Currency.ARS,
      };
      break;
    }

    if (!selected) {
      return null;
    }

    return {
      amount: selected.amount,
      currency: selected.currency,
      installments,
      perInstallment: roundMoney(selected.amount / installments),
    };
  }

  buildLocalReply(
    message: string,
    snapshot: FinancialContextSnapshot,
    diagnostic: FinancialDiagnosticResult,
  ): string {
    const scenario = this.parsePurchaseScenario(message);
    if (scenario) {
      return this.buildPurchaseScenarioReply(scenario, snapshot);
    }

    if (/(ahorr|d[oó]lar|usd|reserva|invert|colch[oó]n)/i.test(message)) {
      return this.buildSavingsReply(snapshot);
    }

    if (/(tarjeta|cuota|resumen|cierre|l[ií]mite|vencimiento)/i.test(message)) {
      return this.buildCardsReply(snapshot);
    }

    if (/(reduc|recort|gasto|categor[ií]a|presupuesto|fijo)/i.test(message)) {
      return this.buildBudgetReply(snapshot, diagnostic);
    }

    return this.buildGeneralDiagnosisReply(snapshot, diagnostic);
  }

  private buildPurchaseScenarioReply(
    scenario: ParsedPurchaseScenario,
    snapshot: FinancialContextSnapshot,
  ): string {
    const isArs = scenario.currency === Currency.ARS;
    const curSnapshot = isArs ? snapshot.ars : snapshot.usd;
    const freeAfterInstallment = roundMoney(
      curSnapshot.realFreeBalance - scenario.perInstallment,
    );
    const incomeShare =
      curSnapshot.totalIncome > 0
        ? roundMoney((scenario.perInstallment / curSnapshot.totalIncome) * 100)
        : null;
    const futurePeak = snapshot.cardProjection6m.slice(0, 6).reduce(
      (max, month) => {
        const current = isArs ? month.totalArs : month.totalUsd;
        return current > max.val ? { period: month.period, val: current } : max;
      },
      { period: snapshot.period, val: 0 },
    );

    let verdict: string;
    if (curSnapshot.realFreeBalance <= 0 || freeAfterInstallment < 0) {
      verdict =
        'No recomendable en este momento: la cuota supera tu Saldo Libre Real actual y dejaría tu ciclo en rojo.';
    } else if (
      (incomeShare !== null && incomeShare > 20) ||
      freeAfterInstallment < curSnapshot.totalIncome * 0.1
    ) {
      verdict =
        'Viable con cautela: entra en tu saldo libre actual, pero deja poco margen frente a imprevistos.';
    } else {
      verdict =
        'Viable dentro de tu flujo actual: tu Saldo Libre Real absorbe la cuota sin comprometer obligaciones ni ahorro ya separado.';
    }

    const lines = [
      `**Análisis de escenario (${scenario.installments === 1 ? '1 pago' : `${scenario.installments} cuotas`} en ${scenario.currency})**`,
      `- Monto evaluado: **${formatCurrency(scenario.amount, scenario.currency)}** (${scenario.installments === 1 ? 'pago único' : `${scenario.installments} cuotas de **${formatCurrency(scenario.perInstallment, scenario.currency)}**/mes`}).`,
      `- Tu Saldo Libre Real hoy en ${scenario.currency}: **${formatCurrency(curSnapshot.realFreeBalance, scenario.currency)}** → tras restar ${scenario.installments === 1 ? 'el gasto' : 'la cuota mensual'} quedaría en **${formatCurrency(freeAfterInstallment, scenario.currency)}**.`,
    ];

    if (incomeShare !== null) {
      lines.push(
        `- Representa el **${incomeShare}%** de tus ingresos del ciclo en ${scenario.currency}.`,
      );
    }
    if (scenario.installments > 1 && futurePeak.val > 0) {
      lines.push(
        `- En tu proyección de tarjetas de los próximos 6 meses, tu pico actual es **${formatCurrency(futurePeak.val, scenario.currency)}** (${futurePeak.period}); esta compra lo llevaría a **${formatCurrency(roundMoney(futurePeak.val + scenario.perInstallment), scenario.currency)}**.`,
      );
    }

    lines.push('', `**Veredicto:** ${verdict}`);

    const tips: string[] = [];
    if (freeAfterInstallment < 0) {
      tips.push(
        `Esperá a liberar al menos **${formatCurrency(Math.abs(freeAfterInstallment), scenario.currency)}** o evaluá bajar el monto / estirar cuotas solo si son sin interés.`,
      );
    } else if (snapshot.pendingSavingsRules.length > 0) {
      const pending = snapshot.pendingSavingsRules[0];
      tips.push(
        `Antes de confirmar el gasto, completá tu regla de ahorro "${pending.name}" (**${formatCurrency(pending.remainingToAllocate, pending.currency)}** pendientes).`,
      );
    } else {
      tips.push(
        'Si decidís comprar con tarjeta, fijate si conviene pasar la fecha de cierre de tu tarjeta para empujar la primera cuota al próximo ciclo.',
      );
    }

    lines.push('', '**Tips accionables:**', ...tips.map((t) => `- ${t}`));
    lines.push(
      '',
      '_Nota: Orientación basada en tu presupuesto en Finanzas Flow; no constituye asesoramiento financiero regulado._',
    );
    return lines.join('\n');
  }

  private buildSavingsReply(snapshot: FinancialContextSnapshot): string {
    const safeExtraArs =
      snapshot.ars.realFreeBalance > 0
        ? roundMoney(snapshot.ars.realFreeBalance * 0.25)
        : 0;
    const lines = [
      '**Estrategia de Ahorro y Dolarización**',
      `- Reservas actuales: **${formatArs(snapshot.ars.savingsAccountsBalance)}** en ARS y **${formatUsd(snapshot.usd.savingsAccountsBalance)}** en USD.`,
      `- Tasa de ahorro del ciclo en ARS: **${snapshot.ars.savingsRatePct !== null ? `${snapshot.ars.savingsRatePct}%` : 'sin ingresos registrados en el ciclo'}** (${formatArs(snapshot.ars.savingsSeparated)} separados).`,
    ];

    if (snapshot.pendingSavingsRules.length > 0) {
      lines.push('', '**Pendientes de tus reglas Pay Yourself First:**');
      for (const rule of snapshot.pendingSavingsRules.slice(0, 4)) {
        lines.push(
          `- **${rule.name}**: restan **${formatCurrency(rule.remainingToAllocate, rule.currency)}**${rule.requiresExchange ? ` (con conversión a ${rule.targetCurrency})` : ''}.`,
        );
      }
    }

    lines.push('', '**Tips recomendados:**');
    if (snapshot.ars.realFreeBalance <= 0) {
      lines.push(
        '- Hoy tu prioridad es equilibrar el Saldo Libre Real en ARS antes de inmovilizar más fondos.',
      );
    } else {
      lines.push(
        `- Sin desarmar tu liquidez diaria, podrías destinar un **25% de tu saldo libre (${formatArs(safeExtraArs)})** a ahorro o cambio a USD, conservando **${formatArs(roundMoney(snapshot.ars.realFreeBalance - safeExtraArs))}** para gastos variables.`,
      );
    }
    lines.push(
      '- Apuntá a consolidar entre 1 y 3 meses de gastos fijos como fondo de emergencia en cuentas de tipo `SAVINGS`.',
      '',
      '_Orientación de presupuesto personal basada en tus datos de Finanzas Flow._',
    );
    return lines.join('\n');
  }

  private buildCardsReply(snapshot: FinancialContextSnapshot): string {
    const lines = [
      '**Diagnóstico de Tarjetas y Cuotas**',
      `- Compromiso total del período actual (${snapshot.period}): **${formatArs(snapshot.ars.creditCardsCycleTotal)}** y **${formatUsd(snapshot.usd.creditCardsCycleTotal)}**.`,
    ];

    if (snapshot.ars.cardRatioPct !== null) {
      lines.push(
        `- Peso sobre tus ingresos en ARS: **${snapshot.ars.cardRatioPct}%** (referencia saludable: debajo del 25%).`,
      );
    }

    if (snapshot.creditCards.length > 0) {
      lines.push('', '**Detalle por tarjeta en este período:**');
      for (const card of snapshot.creditCards) {
        lines.push(
          `- **${card.cardName}** (vence ${card.dueDate}): pendiente **${formatArs(card.unpaidArs)}** / **${formatUsd(card.unpaidUsd)}**.`,
        );
      }
    }

    if (snapshot.cardProjection6m.length > 0) {
      lines.push('', '**Proyección próximos meses:**');
      for (const month of snapshot.cardProjection6m.slice(0, 4)) {
        lines.push(
          `- **${month.period}**: ${formatArs(month.totalArs)}${month.totalUsd > 0 ? ` + ${formatUsd(month.totalUsd)}` : ''}`,
        );
      }
    }

    lines.push(
      '',
      '**Tips para tarjetas:**',
      '- Evitá financiar consumos cotidianos (supermercado, salidas) en cuotas: reservá las cuotas únicamente para bienes durables o cuotas sin interés que encajen en tu proyección.',
      '- Si comprás justo después del cierre de tu tarjeta, ganás un ciclo completo de aire antes del primer vencimiento.',
    );
    return lines.join('\n');
  }

  private buildBudgetReply(
    snapshot: FinancialContextSnapshot,
    diagnostic: FinancialDiagnosticResult,
  ): string {
    const lines = [
      '**Análisis de Gastos y Presupuesto**',
      `- Ingresos del ciclo: **${formatArs(snapshot.ars.totalIncome)}** y **${formatUsd(snapshot.usd.totalIncome)}**.`,
      `- Obligaciones fijas (pagadas + pendientes): **${formatArs(roundMoney(snapshot.ars.obligationsPaid + snapshot.ars.obligationsPending))}**${snapshot.ars.fixedRatioPct !== null ? ` (**${snapshot.ars.fixedRatioPct}%** del ingreso ARS)` : ''}.`,
      `- Gastos diarios en efectivo/débito: **${formatArs(snapshot.ars.dailyCashDebitExpenses)}**.`,
    ];

    if (snapshot.topExpenseCategoriesArs.length > 0) {
      lines.push('', '**Categorías con mayor peso en ARS:**');
      for (const slice of snapshot.topExpenseCategoriesArs) {
        lines.push(`- **${slice.category}**: ${formatArs(slice.amount)}`);
      }
    }

    lines.push('', '**Tips prioritarios:**');
    for (const tip of diagnostic.tips.slice(0, 3)) {
      lines.push(`- **${tip.title}:** ${tip.description}`);
    }
    return lines.join('\n');
  }

  private buildGeneralDiagnosisReply(
    snapshot: FinancialContextSnapshot,
    diagnostic: FinancialDiagnosticResult,
  ): string {
    const lines = [
      `**Diagnóstico de tu situación (${snapshot.period}) — Puntaje ${diagnostic.healthScore}/100**`,
      diagnostic.summary,
      '',
      '**Foto rápida:**',
      `- Saldo Libre Real: **${formatArs(snapshot.ars.realFreeBalance)}** | **${formatUsd(snapshot.usd.realFreeBalance)}**`,
      `- Ahorros acumulados: **${formatArs(snapshot.ars.savingsAccountsBalance)}** | **${formatUsd(snapshot.usd.savingsAccountsBalance)}**`,
      `- Obligaciones pendientes: **${snapshot.pendingObligations.length}** (${formatArs(diagnostic.metricsSummary.pendingObligationsArs)}${diagnostic.metricsSummary.pendingObligationsUsd > 0 ? ` / ${formatUsd(diagnostic.metricsSummary.pendingObligationsUsd)}` : ''})`,
      '',
      '**Próximos pasos recomendados:**',
    ];

    for (const tip of diagnostic.tips.slice(0, 3)) {
      lines.push(`- **${tip.title}:** ${tip.description}`);
    }

    lines.push(
      '',
      'Podés preguntarme por una compra específica (ej. *"¿Puedo comprar algo de $300.000 en 6 cuotas?"*), sobre tarjetas, dólar o cómo optimizar tu mes.',
    );
    return lines.join('\n');
  }
}
