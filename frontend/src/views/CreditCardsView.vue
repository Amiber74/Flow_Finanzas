<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import CategorySelector from '@/components/CategorySelector.vue';
import { financeService } from '@/services/finance.service';
import { useFinanceStore } from '@/stores/finance.store';
import type {
  BillingPreview,
  CardBrand,
  Currency,
  PlanType,
} from '@/types/finance';
import {
  formatMoney,
  formatPeriodLabel,
  formatPeriodShort,
  formatShortDate,
  todayIsoDate,
} from '@/utils/format';

const store = useFinanceStore();

const projectionMonths = ref<6 | 12>(12);
const showLastFour = ref(false);

// Form Nueva Tarjeta
const cardName = ref('');
const cardBrand = ref<CardBrand>('VISA');
const lastFourDigits = ref('');
const closingDay = ref(24);
const dueDay = ref(5);

// Form Nueva Compra / Cuotas / Suscripción
const planCardId = ref('');
const planType = ref<PlanType>('INSTALLMENTS');
const planDesc = ref('');
const planCat = ref('Indumentaria');
const planCurrency = ref<Currency>('ARS');
const planPurchaseDate = ref(todayIsoDate());
const amountMode = ref<'TOTAL' | 'INSTALLMENT'>('TOTAL');
const planAmount = ref<number | null>(null);
const planInstallments = ref(6);
const planOverride = ref('');
const billingPreview = ref<BillingPreview | null>(null);

onMounted(async () => {
  await store.loadCardsData(projectionMonths.value);
  if (!planCardId.value && store.creditCards.length > 0) {
    planCardId.value = store.creditCards[0].id;
  }
});

watch(
  () => store.creditCards,
  (cards) => {
    if (!planCardId.value && cards.length > 0) {
      planCardId.value = cards[0].id;
    }
  },
);

watch(
  [planCardId, planPurchaseDate, planOverride],
  async () => {
    if (!planCardId.value || !planPurchaseDate.value) {
      billingPreview.value = null;
      return;
    }
    try {
      billingPreview.value = await financeService.previewCardBilling(
        planCardId.value,
        planPurchaseDate.value,
        planOverride.value || undefined,
      );
    } catch {
      billingPreview.value = null;
    }
  },
);

async function changeHorizon(months: 6 | 12): Promise<void> {
  projectionMonths.value = months;
  await store.loadCardsData(months);
}

const maxProjectedArs = computed(() => {
  const vals = store.projection?.timeline.map((m) => m.totalArs) ?? [0];
  return Math.max(1, ...vals);
});

const maxProjectedUsd = computed(() => {
  const vals = store.projection?.timeline.map((m) => m.totalUsd) ?? [0];
  return Math.max(1, ...vals);
});

async function submitCard(): Promise<void> {
  if (!cardName.value.trim() || !/^\d{4}$/.test(lastFourDigits.value)) {
    store.notify('error', 'Ingresá nombre y exactamente 4 dígitos finales.');
    return;
  }
  const res = await store.runAction(
    () =>
      financeService.createCreditCard({
        name: cardName.value.trim(),
        brand: cardBrand.value,
        lastFourDigits: lastFourDigits.value,
        closingDay: closingDay.value,
        dueDay: dueDay.value,
      }),
    'Tarjeta registrada de forma segura.',
  );
  if (res) {
    cardName.value = '';
    lastFourDigits.value = '';
    await store.loadCardsData(projectionMonths.value);
  }
}

async function submitPlan(): Promise<void> {
  if (!planCardId.value || !planDesc.value.trim() || !planAmount.value) return;
  const totalInstallments =
    planType.value === 'INSTALLMENTS' ? planInstallments.value : 1;
  const res = await store.runAction(
    () =>
      financeService.createInstallmentPlan({
        creditCardId: planCardId.value,
        planType: planType.value,
        description: planDesc.value.trim(),
        category: planCat.value.trim() || 'Compras',
        currency: planCurrency.value,
        purchaseDate: planPurchaseDate.value,
        totalAmount: amountMode.value === 'TOTAL' ? planAmount.value! : undefined,
        installmentAmount:
          amountMode.value === 'INSTALLMENT' ? planAmount.value! : undefined,
        totalInstallments,
        firstBillingPeriodOverride: planOverride.value || undefined,
      }),
    'Compra registrada y proyectada en tus próximos resúmenes.',
  );
  if (res) {
    planDesc.value = '';
    planAmount.value = null;
    planOverride.value = '';
    await store.loadCardsData(projectionMonths.value);
  }
}

async function deactivatePlan(id: string): Promise<void> {
  await store.runAction(
    () => financeService.deactivateInstallmentPlan(id),
    'Plan / suscripción desactivado.',
  );
  await store.loadCardsData(projectionMonths.value);
}
</script>

<template>
  <div class="space-y-6">
    <!-- Alta de Tarjetas + Alta de Compra en Cuotas -->
    <div class="grid gap-5 lg:grid-cols-12">
      <!-- Nueva Tarjeta -->
      <section class="ff-card p-5 lg:col-span-5">
        <h2 class="text-base font-bold tracking-tight text-slate-50">
          Mis Tarjetas de Crédito
        </h2>
        <p class="text-xs text-slate-400">
          Configurá cierre y vencimiento para imputar cuotas automáticamente.
        </p>

        <div v-if="store.creditCards.length > 0" class="mt-3 space-y-2">
          <div
            v-for="card in store.creditCards"
            :key="card.id"
            class="ff-card-subtle flex items-center justify-between px-3.5 py-2.5 text-sm"
          >
            <div>
              <p class="font-bold text-slate-100">
                {{ card.name }}
                <span class="ml-1 text-xs font-normal text-slate-400">
                  {{ card.maskedCard }}
                </span>
              </p>
              <p class="text-xs text-slate-400">
                {{ card.brand }} · Cierra día {{ card.closingDay }} · Vence día {{ card.dueDay }}
              </p>
            </div>
          </div>
        </div>

        <form class="mt-4 space-y-3 border-t border-white/10 pt-4" @submit.prevent="submitCard">
          <p class="text-xs font-bold uppercase tracking-wide text-slate-400">
            Agregar Tarjeta
          </p>
          <div class="grid grid-cols-2 gap-2.5">
            <input
              v-model="cardName"
              type="text"
              required
              placeholder="Ej. Visa Galicia"
              class="ff-input col-span-2 sm:col-span-1"
            />
            <select v-model="cardBrand" class="ff-input">
              <option value="VISA">Visa</option>
              <option value="MASTERCARD">Mastercard</option>
              <option value="AMEX">Amex</option>
              <option value="OTHER">Otra</option>
            </select>
          </div>

          <div class="grid grid-cols-3 gap-2.5">
            <div>
              <label class="mb-1 block text-[11px] font-semibold text-slate-300">
                Últimos 4
              </label>
              <div class="relative">
                <input
                  v-model="lastFourDigits"
                  :type="showLastFour ? 'text' : 'password'"
                  maxlength="4"
                  pattern="\d{4}"
                  autocomplete="off"
                  required
                  placeholder="4512"
                  class="ff-input pr-8"
                />
                <button
                  type="button"
                  class="absolute top-2.5 right-2 text-slate-400 hover:text-slate-200"
                  aria-label="Mostrar u ocultar dígitos"
                  @click="showLastFour = !showLastFour"
                >
                  <AppIcon :name="showLastFour ? 'eye-off' : 'eye'" :size="15" />
                </button>
              </div>
            </div>
            <div>
              <label class="mb-1 block text-[11px] font-semibold text-slate-300">
                Día Cierre
              </label>
              <input
                v-model.number="closingDay"
                type="number"
                min="1"
                max="31"
                required
                class="ff-input"
              />
            </div>
            <div>
              <label class="mb-1 block text-[11px] font-semibold text-slate-300">
                Día Venc.
              </label>
              <input
                v-model.number="dueDay"
                type="number"
                min="1"
                max="31"
                required
                class="ff-input"
              />
            </div>
          </div>

          <button
            type="submit"
            :disabled="store.busyAction"
            class="w-full rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-slate-100 transition hover:bg-white/15 disabled:opacity-50"
          >
            Guardar Tarjeta
          </button>
        </form>
      </section>

      <!-- Cargar compra en cuotas / suscripción -->
      <section class="ff-card p-5 lg:col-span-7">
        <h2 class="text-base font-bold tracking-tight text-slate-50">
          Cargar Compra en Cuotas o Suscripción
        </h2>
        <p class="text-xs text-slate-400">
          El sistema compara tu fecha de compra contra el día de cierre automáticamente.
        </p>

        <div
          v-if="store.creditCards.length === 0"
          class="mt-4 rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-slate-400"
        >
          Agregá al menos una tarjeta a la izquierda para registrar compras en cuotas.
        </div>

        <form v-else class="mt-4 space-y-3" @submit.prevent="submitPlan">
          <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Tarjeta
              </label>
              <select v-model="planCardId" required class="ff-input">
                <option v-for="card in store.creditCards" :key="card.id" :value="card.id">
                  {{ card.name }} (Cierra {{ card.closingDay }})
                </option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Tipo de cargo
              </label>
              <select v-model="planType" class="ff-input">
                <option value="INSTALLMENTS">Compra en cuotas</option>
                <option value="SINGLE_PAYMENT">1 pago</option>
                <option value="SUBSCRIPTION">Suscripción mensual</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div class="sm:col-span-2">
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Descripción
              </label>
              <input
                v-model="planDesc"
                type="text"
                required
                placeholder="Ej. Zapatillas / Spotify"
                class="ff-input"
              />
            </div>
            <CategorySelector
              v-model="planCat"
              scope="EXPENSE"
              variant="select"
              label="Categoría"
            />
          </div>

          <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Moneda
              </label>
              <select v-model="planCurrency" class="ff-input">
                <option value="ARS">ARS</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Ingresar por
              </label>
              <select v-model="amountMode" class="ff-input">
                <option value="TOTAL">Total</option>
                <option value="INSTALLMENT">Valor cuota</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Monto
              </label>
              <input
                v-model.number="planAmount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0,00"
                class="ff-input tabular-nums font-bold"
              />
            </div>
            <div v-if="planType === 'INSTALLMENTS'">
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Cuotas (N)
              </label>
              <input
                v-model.number="planInstallments"
                type="number"
                min="1"
                max="120"
                required
                class="ff-input font-bold"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Fecha de compra
              </label>
              <input
                v-model="planPurchaseDate"
                type="date"
                required
                class="ff-input"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Override primer resumen (opcional)
              </label>
              <input v-model="planOverride" type="month" class="ff-input" />
            </div>
          </div>

          <!-- Previsualización de cierre -->
          <div
            v-if="billingPreview"
            class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
          >
            La tarjeta cierra el día <strong>{{ billingPreview.closingDay }}</strong>.
            La cuota 1{{ planType === 'INSTALLMENTS' ? `/${planInstallments}` : '' }}
            impacta en
            <strong class="text-emerald-300">{{
              formatPeriodLabel(billingPreview.effectiveFirstBillingPeriod)
            }}</strong>
            <span v-if="billingPreview.isOverridden" class="ml-1 font-semibold text-amber-300">
              (Ajustado manualmente)
            </span>.
          </div>

          <button
            type="submit"
            :disabled="store.busyAction"
            class="ff-btn-primary w-full py-2.5 text-sm"
          >
            Registrar en Tarjeta
          </button>
        </form>
      </section>
    </div>

    <!-- Línea de Tiempo / Proyección Futura (6 - 12 meses) -->
    <section v-if="store.projection" class="ff-card p-5">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-bold tracking-tight text-slate-50">
            Proyección Futura de Tarjetas
          </h2>
          <p class="text-xs text-slate-400">
            Compromiso mensual proyectado antes de volver a gastar.
          </p>
        </div>
        <div class="inline-flex rounded-xl border border-white/10 bg-[#172033] p-1 text-xs font-semibold">
          <button
            type="button"
            class="rounded-lg px-3 py-1 transition"
            :class="
              projectionMonths === 6
                ? 'border border-emerald-500/30 bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            "
            @click="changeHorizon(6)"
          >
            6 meses
          </button>
          <button
            type="button"
            class="rounded-lg px-3 py-1 transition"
            :class="
              projectionMonths === 12
                ? 'border border-emerald-500/30 bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            "
            @click="changeHorizon(12)"
          >
            12 meses
          </button>
        </div>
      </div>

      <!-- Barras visuales por mes -->
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        <div
          v-for="month in store.projection.timeline"
          :key="month.period"
          class="ff-card-subtle flex flex-col justify-between p-3"
        >
          <p class="text-xs font-bold text-slate-300">
            {{ formatPeriodShort(month.period) }}
          </p>
          <div class="my-2.5 flex h-16 items-end gap-1.5">
            <div class="flex h-full flex-1 flex-col justify-end rounded bg-white/10 p-0.5">
              <div
                class="w-full rounded-xs bg-emerald-500 transition-all"
                :style="{
                  height: `${Math.round((month.totalArs / maxProjectedArs) * 100)}%`,
                }"
              />
            </div>
            <div class="flex h-full flex-1 flex-col justify-end rounded bg-white/10 p-0.5">
              <div
                class="w-full rounded-xs bg-sky-400 transition-all"
                :style="{
                  height: `${Math.round((month.totalUsd / maxProjectedUsd) * 100)}%`,
                }"
              />
            </div>
          </div>
          <div class="space-y-0.5 text-[11px]">
            <p class="tabular-nums font-bold text-slate-100">
              {{ formatMoney(month.totalArs, 'ARS') }}
            </p>
            <p class="tabular-nums font-semibold text-sky-400">
              {{ formatMoney(month.totalUsd, 'USD') }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Listado de Compras en Cuotas y Suscripciones -->
    <section class="ff-card p-5">
      <h2 class="mb-3 text-base font-bold tracking-tight text-slate-50">
        Compras en Cuotas y Suscripciones Activas
      </h2>
      <div
        v-if="store.installmentPlans.length === 0"
        class="rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400"
      >
        Aún no cargaste compras en cuotas ni suscripciones.
      </div>
      <template v-else>
        <!-- Vista móvil en cards apiladas -->
        <div class="space-y-2.5 md:hidden">
          <div
            v-for="plan in store.installmentPlans"
            :key="plan.id"
            class="ff-card-subtle p-3.5"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-slate-100">
                  {{ plan.description }}
                </p>
                <p class="text-[11px] text-slate-400">
                  {{ plan.category }} · Compra {{ formatShortDate(plan.purchaseDate) }}
                </p>
              </div>
              <div class="flex shrink-0 items-center gap-1.5">
                <span class="rounded border border-white/10 bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                  {{
                    plan.planType === 'SUBSCRIPTION'
                      ? 'Mensual'
                      : `${plan.totalInstallments}x`
                  }}
                </span>
                <button
                  type="button"
                  class="rounded-lg p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                  title="Desactivar plan"
                  aria-label="Desactivar plan"
                  @click="deactivatePlan(plan.id)"
                >
                  <AppIcon name="trash" :size="15" />
                </button>
              </div>
            </div>
            <div class="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-xs">
              <span class="text-slate-400">
                1º Resumen:
                <strong class="text-slate-200">{{ formatPeriodShort(plan.firstBillingPeriod) }}</strong>
              </span>
              <div class="text-right">
                <p
                  class="tabular-nums font-bold"
                  :class="plan.currency === 'USD' ? 'text-sky-400' : 'text-emerald-300'"
                >
                  {{ formatMoney(plan.installmentAmount, plan.currency) }}/mes
                </p>
                <p class="tabular-nums text-[11px] text-slate-400">
                  Total {{ formatMoney(plan.totalAmount, plan.currency) }}
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Vista escritorio en tabla -->
        <div class="hidden overflow-x-auto md:block">
          <table class="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr class="border-b border-white/10 text-xs text-slate-400">
                <th class="py-2 pr-3">Descripción</th>
                <th class="py-2 pr-3">Compra</th>
                <th class="py-2 pr-3">1º Resumen</th>
                <th class="py-2 pr-3">Cuotas</th>
                <th class="py-2 pr-3 text-right">Cuota</th>
                <th class="py-2 pr-3 text-right">Total</th>
                <th class="py-2 text-right">Acción</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/10">
              <tr v-for="plan in store.installmentPlans" :key="plan.id">
                <td class="py-2.5 pr-3 font-semibold text-slate-100">
                  {{ plan.description }}
                  <span class="block text-[11px] font-normal text-slate-400">
                    {{ plan.category }}
                  </span>
                </td>
                <td class="py-2.5 pr-3 text-slate-300">
                  {{ formatShortDate(plan.purchaseDate) }}
                </td>
                <td class="py-2.5 pr-3 font-medium text-slate-200">
                  {{ formatPeriodShort(plan.firstBillingPeriod) }}
                </td>
                <td class="py-2.5 pr-3">
                  <span class="rounded border border-white/10 bg-white/10 px-2 py-0.5 text-xs font-semibold text-slate-200">
                    {{
                      plan.planType === 'SUBSCRIPTION'
                        ? 'Mensual'
                        : `${plan.totalInstallments}x`
                    }}
                  </span>
                </td>
                <td
                  class="tabular-nums py-2.5 pr-3 text-right font-semibold"
                  :class="plan.currency === 'USD' ? 'text-sky-400' : 'text-slate-100'"
                >
                  {{ formatMoney(plan.installmentAmount, plan.currency) }}
                </td>
                <td class="tabular-nums py-2.5 pr-3 text-right text-slate-400">
                  {{ formatMoney(plan.totalAmount, plan.currency) }}
                </td>
                <td class="py-2.5 text-right">
                  <button
                    type="button"
                    class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                    title="Desactivar plan"
                    @click="deactivatePlan(plan.id)"
                  >
                    <AppIcon name="trash" :size="15" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>
  </div>
</template>
