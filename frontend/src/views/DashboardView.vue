<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import AllocateSavingsModal from '@/components/AllocateSavingsModal.vue';
import AppIcon from '@/components/AppIcon.vue';
import CardDetailDrawer from '@/components/CardDetailDrawer.vue';
import CloseCycleModal from '@/components/CloseCycleModal.vue';
import ExchangeModal from '@/components/ExchangeModal.vue';
import ExtraIncomeModal from '@/components/ExtraIncomeModal.vue';
import PayObligationModal from '@/components/PayObligationModal.vue';
import StartCycleModal from '@/components/StartCycleModal.vue';
import { financeService } from '@/services/finance.service';
import { useFinanceStore } from '@/stores/finance.store';
import type {
  CardPeriodSummary,
  Currency,
  CycleObligation,
  SavingsRuleStatus,
} from '@/types/finance';
import {
  formatMoney,
  formatPeriodLabel,
  formatShortDate,
  todayIsoDate,
  transactionTypeLabel,
} from '@/utils/format';

const store = useFinanceStore();

const startCycleOpen = ref(false);
const closeCycleOpen = ref(false);
const extraIncomeOpen = ref(false);
const exchangeOpen = ref(false);
const obligationToPay = ref<CycleObligation | null>(null);
const selectedCard = ref<CardPeriodSummary | null>(null);
const allocateSavingsOpen = ref(false);
const selectedSavingsRule = ref<SavingsRuleStatus | null>(null);
const showFormula = ref(false);

const visibleCurrencies = computed<Currency[]>(() => {
  if (store.currencyFilter === 'ALL') return ['ARS', 'USD'];
  return [store.currencyFilter];
});

const syncedSelectedCard = computed(() => {
  if (!selectedCard.value || !store.dashboard) return null;
  return (
    store.dashboard.creditCardSummaries.find(
      (c) => c.creditCardId === selectedCard.value!.creditCardId,
    ) ?? null
  );
});

function openSavingsAllocation(rule: SavingsRuleStatus | null): void {
  selectedSavingsRule.value = rule;
  allocateSavingsOpen.value = true;
}

async function executeQuickSaving(rule: SavingsRuleStatus): Promise<void> {
  if (!store.activeCycle) return;
  if (rule.requiresExchange) {
    openSavingsAllocation(rule);
    return;
  }
  const fallbackSource =
    rule.sourceAccountId ||
    (rule.currency === 'ARS'
      ? store.activeCycle.salaryAccountIdArs
      : store.activeCycle.salaryAccountIdUsd) ||
    store.operatingAccounts.find((a) => a.currency === rule.currency)?.id;

  if (!fallbackSource) {
    store.notify(
      'error',
      `No se encontró cuenta operativa en ${rule.currency} para debitar el ahorro.`,
    );
    return;
  }

  await store.runAction(
    () =>
      financeService.allocateSavings({
        savingsRuleId: rule.id,
        payCycleId: store.activeCycle!.id,
        sourceAccountId: fallbackSource,
        targetSavingsAccountId: rule.targetSavingsAccountId,
        amount: rule.remainingToAllocate,
        executedAt: todayIsoDate(),
      }),
    `Separaste ${formatMoney(rule.remainingToAllocate, rule.currency)} en "${rule.name}".`,
  );
}

async function unpay(ob: CycleObligation): Promise<void> {
  if (!store.activeCycle) return;
  await store.runAction(
    () => financeService.unpayObligation(store.activeCycle!.id, ob.id),
    `Pago de "${ob.description}" revertido.`,
  );
}

async function revertTx(id: string): Promise<void> {
  await store.runAction(
    () => financeService.revertTransaction(id),
    'Movimiento revertido y saldo restaurado.',
  );
}
</script>

<template>
  <div class="space-y-5">
    <!-- Loading -->
    <div
      v-if="store.loadingDashboard && !store.dashboard"
      class="space-y-3"
    >
      <div class="grid gap-4 sm:grid-cols-2">
        <div class="h-44 animate-pulse rounded-2xl border border-white/10 bg-[#111827] p-5" />
        <div class="h-44 animate-pulse rounded-2xl border border-white/10 bg-[#111827] p-5" />
      </div>
      <p class="text-center text-xs text-slate-400">
        Conectando con el servidor… si es el primer acceso tras inactividad puede tardar unos segundos.
      </p>
    </div>

    <!-- Error -->
    <div
      v-else-if="store.errorMessage && !store.dashboard"
      class="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center"
    >
      <p class="text-sm font-semibold text-rose-200">{{ store.errorMessage }}</p>
      <button
        type="button"
        class="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
        @click="store.refreshDashboard()"
      >
        Reintentar conexión
      </button>
    </div>

    <template v-else-if="store.dashboard">
      <!-- Banner de ciclo activo o bienvenida -->
      <section
        class="ff-card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:p-5"
      >
        <div v-if="store.activeCycle">
          <div class="flex items-center gap-2">
            <span class="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
              Ciclo Abierto
            </span>
            <span class="text-xs text-slate-400">
              Inicio {{ formatShortDate(store.activeCycle.startDate) }}
            </span>
          </div>
          <h2 class="mt-1 text-xl font-bold tracking-tight text-slate-50">
            {{ formatPeriodLabel(store.activeCycle.period) }}
          </h2>
        </div>
        <div v-else>
          <span class="rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">
            Sin ciclo activo
          </span>
          <h2 class="mt-1 text-lg font-bold tracking-tight text-slate-50">
            ¿Acabas de cobrar? Iniciá tu ciclo mensual
          </h2>
          <p class="text-xs text-slate-400">
            Primero asegurate de tener al menos una cuenta operativa en
            <RouterLink to="/cuentas" class="font-semibold text-emerald-400 underline hover:text-emerald-300">
              Cuentas
            </RouterLink>.
          </p>
        </div>

        <div class="flex flex-wrap gap-2">
          <button
            v-if="!store.activeCycle"
            type="button"
            class="ff-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs"
            @click="startCycleOpen = true"
          >
            <AppIcon name="plus" :size="16" />
            Cobrar Sueldo y Abrir Ciclo
          </button>

          <template v-else>
            <button
              type="button"
              class="ff-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs"
              @click="extraIncomeOpen = true"
            >
              <AppIcon name="plus" :size="15" />
              Ingreso Extra
            </button>
            <button
              type="button"
              class="ff-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs"
              @click="exchangeOpen = true"
            >
              <AppIcon name="exchange" :size="15" />
              Cambio Divisa
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:bg-white/15"
              @click="closeCycleOpen = true"
            >
              Cerrar Ciclo
            </button>
          </template>
        </div>
      </section>

      <!-- Dual Hero: Saldo Libre Real + Dinero Físico Total -->
      <section
        class="grid gap-4"
        :class="visibleCurrencies.length === 2 ? 'lg:grid-cols-2' : 'grid-cols-1'"
      >
        <div
          v-for="cur in visibleCurrencies"
          :key="cur"
          class="p-5 sm:p-6"
          :class="cur === 'ARS' ? 'ff-hero-ars' : 'ff-hero-usd'"
        >
          <div class="flex items-start justify-between gap-3">
            <div>
              <span
                class="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide"
                :class="
                  cur === 'ARS'
                    ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                    : 'border border-sky-500/30 bg-sky-500/15 text-sky-300'
                "
              >
                {{ cur === 'ARS' ? 'Pesos Argentinos (ARS)' : 'Dólares (USD)' }}
              </span>
              <p class="mt-2.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Saldo Libre Real para vivir
              </p>
              <p
                class="tabular-nums mt-0.5 text-3xl font-extrabold tracking-tight sm:text-4xl"
                :class="
                  store.dashboard.currencies[cur].realFreeBalance < 0
                    ? 'text-rose-400'
                    : cur === 'ARS'
                      ? 'text-emerald-300'
                      : 'text-sky-300'
                "
              >
                {{
                  formatMoney(
                    store.dashboard.currencies[cur].realFreeBalance,
                    cur,
                  )
                }}
              </p>
            </div>

            <div class="text-right">
              <p class="text-[11px] font-medium text-slate-400">
                Dinero Físico Total
              </p>
              <p class="tabular-nums text-base font-bold text-slate-100">
                {{
                  formatMoney(
                    store.dashboard.currencies[cur].totalPhysicalBalance,
                    cur,
                  )
                }}
              </p>
              <p class="tabular-nums text-[11px] text-slate-400">
                Ahorro:
                {{
                  formatMoney(
                    store.dashboard.currencies[cur].savingsAccountsBalance,
                    cur,
                  )
                }}
              </p>
            </div>
          </div>

          <!-- Toggle fórmula transparente -->
          <div class="mt-3.5 border-t border-white/10 pt-2.5">
            <button
              type="button"
              class="text-xs font-semibold text-slate-400 hover:text-slate-200"
              @click="showFormula = !showFormula"
            >
              {{ showFormula ? 'Ocultar fórmula detallada' : 'Ver cómo se calcula' }}
            </button>

            <div
              v-if="showFormula"
              class="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl border border-white/10 bg-black/25 p-3 text-xs"
            >
              <span class="text-slate-400">+ Arrastre inicial</span>
              <span class="tabular-nums text-right font-semibold text-slate-200">
                {{
                  formatMoney(
                    store.dashboard.currencies[cur].formula.initialRollover,
                    cur,
                  )
                }}
              </span>
              <span class="text-slate-400">+ Sueldo cobrado</span>
              <span class="tabular-nums text-right font-semibold text-emerald-400">
                {{
                  formatMoney(
                    store.dashboard.currencies[cur].formula.salaryCollected,
                    cur,
                  )
                }}
              </span>
              <span class="text-slate-400">+ Ingresos extras</span>
              <span class="tabular-nums text-right font-semibold text-emerald-400">
                {{
                  formatMoney(
                    store.dashboard.currencies[cur].formula.extraIncome,
                    cur,
                  )
                }}
              </span>
              <span
                v-if="
                  store.dashboard.currencies[cur].formula
                    .netExchangeAdjustment !== 0
                "
                class="text-slate-400"
              >
                ± Cambio divisa neto
              </span>
              <span
                v-if="
                  store.dashboard.currencies[cur].formula
                    .netExchangeAdjustment !== 0
                "
                class="tabular-nums text-right font-semibold text-sky-400"
              >
                {{
                  formatMoney(
                    store.dashboard.currencies[cur].formula
                      .netExchangeAdjustment,
                    cur,
                  )
                }}
              </span>
              <span class="text-slate-400">- Ahorro separado</span>
              <span class="tabular-nums text-right font-semibold text-slate-300">
                {{
                  formatMoney(
                    store.dashboard.currencies[cur].formula.savingsSeparated,
                    cur,
                  )
                }}
              </span>
              <span class="text-slate-400">- Fijos pagados</span>
              <span class="tabular-nums text-right font-semibold text-slate-300">
                {{
                  formatMoney(
                    store.dashboard.currencies[cur].formula.obligationsPaid,
                    cur,
                  )
                }}
              </span>
              <span class="text-slate-400">- Fijos pendientes</span>
              <span class="tabular-nums text-right font-semibold text-amber-300">
                {{
                  formatMoney(
                    store.dashboard.currencies[cur].formula.obligationsPending,
                    cur,
                  )
                }}
              </span>
              <span class="text-slate-400">- Resumen tarjetas</span>
              <span class="tabular-nums text-right font-semibold text-amber-300">
                {{
                  formatMoney(
                    store.dashboard.currencies[cur].formula
                      .creditCardsCycleTotal,
                    cur,
                  )
                }}
              </span>
              <span class="text-slate-400">- Gastos diarios (déb/ef)</span>
              <span class="tabular-nums text-right font-semibold text-rose-400">
                {{
                  formatMoney(
                    store.dashboard.currencies[cur].formula
                      .dailyCashDebitExpenses,
                    cur,
                  )
                }}
              </span>
            </div>
          </div>
        </div>
      </section>

      <!-- Alertas -->
      <section
        v-if="store.dashboard.alerts.length > 0"
        class="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4"
      >
        <h3 class="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-300">
          <AppIcon name="alert" :size="15" />
          Alertas y Próximos Vencimientos
        </h3>
        <div class="flex flex-wrap gap-2">
          <div
            v-for="(al, idx) in store.dashboard.alerts"
            :key="idx"
            class="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium"
            :class="
              al.severity === 'OVERDUE'
                ? 'border-rose-500/30 bg-rose-500/15 text-rose-200'
                : al.severity === 'DUE_SOON'
                  ? 'border-amber-500/30 bg-amber-500/15 text-amber-200'
                  : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-200'
            "
          >
            <span>{{ al.title }}</span>
            <strong class="tabular-nums">{{ formatMoney(al.amount, al.currency) }}</strong>
            <span v-if="al.dueDate" class="opacity-80">
              ({{ formatShortDate(al.dueDate) }})
            </span>
          </div>
        </div>
      </section>

      <!-- Tip destacado del Asesor Financiero -->
      <section
        v-if="store.advisorOverview"
        class="ff-card flex flex-col justify-between gap-3 border border-emerald-500/25 p-4 sm:flex-row sm:items-center sm:p-5"
      >
        <div class="min-w-0 space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              <AppIcon name="sparkles" :size="13" />
              Asesor Financiero
            </span>
            <span
              class="tabular-nums rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
              :class="
                store.advisorOverview.healthScore >= 80
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                  : store.advisorOverview.healthScore >= 60
                    ? 'border-sky-500/30 bg-sky-500/15 text-sky-300'
                    : store.advisorOverview.healthScore >= 40
                      ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                      : 'border-rose-500/30 bg-rose-500/15 text-rose-300'
              "
            >
              Salud {{ store.advisorOverview.healthScore }}/100
            </span>
          </div>

          <p class="text-sm font-semibold text-slate-100">
            {{ store.advisorOverview.tips[0]?.title ?? store.advisorOverview.summary }}
          </p>
          <p class="text-xs text-slate-400">
            {{ store.advisorOverview.tips[0]?.description ?? store.advisorOverview.summary }}
          </p>
        </div>

        <RouterLink
          to="/asesor"
          class="ff-btn-secondary shrink-0 gap-1.5 whitespace-nowrap px-4 py-2 text-xs text-emerald-300"
        >
          <AppIcon name="sparkles" :size="15" />
          Consultar al Asesor
        </RouterLink>
      </section>

      <!-- Pay Yourself First: Separación rápida de ahorro -->
      <section
        v-if="store.activeCycle"
        class="ff-card p-4 sm:p-5"
      >
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="flex items-center gap-2 text-sm font-bold text-slate-50">
              <AppIcon name="piggy" :size="18" class="text-emerald-400" />
              Pay Yourself First — Separación de Ahorro e Inversiones
            </h3>
            <p class="text-xs text-slate-400">
              Separá tus metas antes de gastar el saldo libre (soporta dolarización ARS → USD).
            </p>
          </div>
          <div class="flex items-center gap-3">
            <button
              v-if="store.savingsAccounts.length > 0"
              type="button"
              class="ff-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
              @click="openSavingsAllocation(null)"
            >
              <AppIcon name="plus" :size="14" />
              Separar / Dolarizar
            </button>
            <RouterLink
              to="/plan"
              class="text-xs font-semibold text-emerald-400 hover:underline"
            >
              Configurar reglas
            </RouterLink>
          </div>
        </div>

        <div
          v-if="store.dashboard.savingsRulesStatus.length === 0"
          class="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-slate-400"
        >
          No tenés reglas preconfiguradas. Podés crear metas (incluyendo ahorro en ARS dolarizado a USD) en Plan o usar "Separar / Dolarizar".
        </div>

        <div v-else class="grid gap-2.5 sm:grid-cols-2">
          <div
            v-for="rule in store.dashboard.savingsRulesStatus"
            :key="rule.id"
            class="ff-card-subtle flex items-center justify-between gap-3 p-3.5"
          >
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <p class="text-sm font-semibold text-slate-100">{{ rule.name }}</p>
                <span
                  v-if="rule.requiresExchange"
                  class="rounded border border-sky-500/30 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300"
                >
                  {{ rule.currency }} → {{ rule.targetCurrency }}
                </span>
              </div>
              <p class="tabular-nums text-xs text-slate-400">
                Meta ciclo: {{ formatMoney(rule.suggestedAmount, rule.currency) }} ·
                Separado: {{ formatMoney(rule.allocatedInCycle, rule.currency) }}
              </p>
              <p
                v-if="rule.requiresExchange"
                class="tabular-nums text-[11px] text-sky-300"
              >
                Destino {{ rule.targetAccountName }}:
                <strong>{{ formatMoney(rule.allocatedTargetAmountInCycle, rule.targetCurrency) }}</strong>
              </p>
            </div>
            <span
              v-if="rule.isCompleted"
              class="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300"
            >
              <AppIcon name="check" :size="14" />
              Listo
            </span>
            <button
              v-else-if="rule.remainingToAllocate > 0"
              type="button"
              :disabled="store.busyAction"
              class="shrink-0 px-3 py-2 text-xs"
              :class="rule.requiresExchange ? 'ff-btn-usd' : 'ff-btn-primary'"
              @click="executeQuickSaving(rule)"
            >
              {{
                rule.requiresExchange
                  ? `Dolarizar ${formatMoney(rule.remainingToAllocate, rule.currency)}`
                  : `Separar ${formatMoney(rule.remainingToAllocate, rule.currency)}`
              }}
            </button>
          </div>
        </div>
      </section>

      <!-- Grid principal: Obligaciones + Tarjetas -->
      <div class="grid gap-5 lg:grid-cols-12">
        <!-- Checklist de Obligaciones -->
        <section class="ff-card p-4 sm:p-5 lg:col-span-7">
          <div class="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold text-slate-50">
                Obligaciones Fijas del Ciclo
              </h3>
              <p class="text-xs text-slate-400">
                Ordenadas cronológicamente por fecha de vencimiento.
              </p>
            </div>
            <RouterLink
              to="/plan"
              class="text-xs font-semibold text-emerald-400 hover:underline"
            >
              Plantillas
            </RouterLink>
          </div>

          <div
            v-if="store.dashboard.obligations.length === 0"
            class="rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400"
          >
            {{
              store.activeCycle
                ? 'No hay obligaciones cargadas en este ciclo. Agregá tus gastos fijos en la pestaña Plan.'
                : 'Al abrir tu ciclo de sueldo se clonarán tus obligaciones fijas automáticamente.'
            }}
          </div>

          <ul v-else class="divide-y divide-white/10">
            <li
              v-for="ob in store.dashboard.obligations"
              :key="ob.id"
              class="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span
                    class="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                    :class="
                      ob.status === 'PAID'
                        ? 'bg-emerald-400'
                        : ob.urgency === 'OVERDUE'
                          ? 'bg-rose-400'
                          : ob.urgency === 'DUE_SOON'
                            ? 'bg-amber-400'
                            : 'bg-slate-600'
                    "
                  />
                  <p
                    class="truncate text-sm font-semibold"
                    :class="
                      ob.status === 'PAID'
                        ? 'text-slate-500 line-through'
                        : 'text-slate-100'
                    "
                  >
                    {{ ob.description }}
                  </p>
                </div>
                <p class="mt-0.5 pl-4 text-xs text-slate-400">
                  Vence {{ formatShortDate(ob.dueDate) }} · {{ ob.category }}
                  <span v-if="ob.status === 'PAID' && ob.paidAmount !== ob.estimatedAmount">
                    (Estimado {{ formatMoney(ob.estimatedAmount, ob.currency) }})
                  </span>
                </p>
              </div>

              <div class="flex items-center gap-2.5">
                <span class="tabular-nums text-sm font-bold text-slate-100">
                  {{
                    formatMoney(
                      ob.status === 'PAID'
                        ? (ob.paidAmount ?? ob.estimatedAmount)
                        : ob.estimatedAmount,
                      ob.currency,
                    )
                  }}
                </span>

                <button
                  v-if="ob.status === 'PENDING' && store.activeCycle"
                  type="button"
                  class="rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                  @click="obligationToPay = ob"
                >
                  Pagar
                </button>
                <button
                  v-else-if="ob.status === 'PAID' && store.activeCycle"
                  type="button"
                  class="ff-btn-secondary px-2.5 py-1 text-[11px]"
                  @click="unpay(ob)"
                >
                  Revertir
                </button>
              </div>
            </li>
          </ul>
        </section>

        <!-- Tarjetas del Ciclo (Clickeables para desglose) -->
        <section class="ff-card p-4 sm:p-5 lg:col-span-5">
          <div class="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold text-slate-50">
                Tarjetas de Crédito ({{ formatPeriodLabel(store.dashboard.period) }})
              </h3>
              <p class="text-xs text-slate-400">
                Tocá una tarjeta para ver cuotas exactas y pagar.
              </p>
            </div>
            <RouterLink
              to="/tarjetas"
              class="text-xs font-semibold text-emerald-400 hover:underline"
            >
              Proyección
            </RouterLink>
          </div>

          <div
            v-if="store.dashboard.creditCardSummaries.length === 0"
            class="rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400"
          >
            No tenés tarjetas registradas aún.
          </div>

          <div v-else class="space-y-2.5">
            <button
              v-for="card in store.dashboard.creditCardSummaries"
              :key="card.creditCardId"
              type="button"
              class="ff-card-subtle w-full p-3.5 text-left transition hover:border-emerald-500/40 hover:bg-[#1b263b]"
              @click="selectedCard = card"
            >
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-sm font-bold text-slate-100">
                    {{ card.cardName }}
                    <span class="text-xs font-normal text-slate-400">
                      {{ card.maskedCard }}
                    </span>
                  </p>
                  <p class="text-xs text-slate-400">
                    Vence {{ formatShortDate(card.dueDate) }} ·
                    {{ card.itemsArs.length + card.itemsUsd.length }} consumos
                  </p>
                </div>
                <AppIcon name="arrow-right" :size="16" class="text-slate-400" />
              </div>

              <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-xs">
                <div>
                  <span class="text-slate-400">ARS: </span>
                  <strong class="tabular-nums text-slate-100">
                    {{ formatMoney(card.effectiveArs, 'ARS') }}
                  </strong>
                  <span
                    v-if="card.isPaidArs"
                    class="ml-1 rounded border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300"
                  >
                    Pagado
                  </span>
                </div>
                <div>
                  <span class="text-slate-400">USD: </span>
                  <strong class="tabular-nums text-sky-400">
                    {{ formatMoney(card.effectiveUsd, 'USD') }}
                  </strong>
                  <span
                    v-if="card.isPaidUsd"
                    class="ml-1 rounded border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300"
                  >
                    Pagado
                  </span>
                </div>
              </div>
            </button>
          </div>
        </section>
      </div>

      <!-- Últimos Movimientos -->
      <section
        v-if="store.dashboard.recentTransactions.length > 0"
        class="ff-card p-4 sm:p-5"
      >
        <div class="mb-3 flex items-center justify-between">
          <h3 class="text-sm font-bold text-slate-50">Últimos Movimientos</h3>
          <RouterLink
            to="/plan"
            class="text-xs font-semibold text-emerald-400 hover:underline"
          >
            Ver historial completo
          </RouterLink>
        </div>

        <ul class="divide-y divide-white/10">
          <li
            v-for="tx in store.dashboard.recentTransactions.slice(0, 8)"
            :key="tx.id"
            class="flex items-center justify-between gap-3 py-2.5 text-sm"
          >
            <div class="min-w-0">
              <p class="truncate font-medium text-slate-100">{{ tx.description }}</p>
              <p class="text-xs text-slate-400">
                {{ formatShortDate(tx.occurredAt) }} · {{ transactionTypeLabel(tx.type) }}
                <span v-if="tx.exchangeRate"> · TC {{ tx.exchangeRate }}</span>
              </p>
            </div>
            <div class="flex items-center gap-2">
              <span
                class="tabular-nums font-bold"
                :class="
                  tx.type === 'PRIMARY_SALARY' ||
                  tx.type === 'EXTRA_INCOME' ||
                  tx.type === 'CURRENCY_EXCHANGE_IN'
                    ? 'text-emerald-400'
                    : 'text-slate-100'
                "
              >
                {{ formatMoney(tx.amount, tx.currency) }}
              </span>
              <button
                v-if="
                  store.activeCycle &&
                  (tx.type === 'DAILY_EXPENSE' || tx.type === 'EXTRA_INCOME')
                "
                type="button"
                class="rounded-lg p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                title="Revertir movimiento"
                aria-label="Revertir movimiento"
                @click="revertTx(tx.id)"
              >
                <AppIcon name="trash" :size="15" />
              </button>
            </div>
          </li>
        </ul>
      </section>
    </template>

    <!-- Modales y Drawers -->
    <StartCycleModal :open="startCycleOpen" @close="startCycleOpen = false" />
    <CloseCycleModal
      :open="closeCycleOpen"
      :cycle-id="store.activeCycle?.id ?? null"
      @close="closeCycleOpen = false"
    />
    <ExtraIncomeModal
      :open="extraIncomeOpen"
      :cycle-id="store.activeCycle?.id ?? null"
      @close="extraIncomeOpen = false"
    />
    <ExchangeModal :open="exchangeOpen" @close="exchangeOpen = false" />
    <PayObligationModal
      :obligation="obligationToPay"
      :cycle-id="store.activeCycle?.id ?? null"
      @close="obligationToPay = null"
    />
    <CardDetailDrawer
      :card="syncedSelectedCard"
      @close="selectedCard = null"
    />
    <AllocateSavingsModal
      :open="allocateSavingsOpen"
      :rule="selectedSavingsRule"
      @close="allocateSavingsOpen = false"
    />
  </div>
</template>
