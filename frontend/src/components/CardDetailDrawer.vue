<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import { financeService } from '@/services/finance.service';
import { useFinanceStore } from '@/stores/finance.store';
import type { CardPeriodSummary, Currency } from '@/types/finance';
import { formatMoney, formatPeriodLabel, formatShortDate, todayIsoDate } from '@/utils/format';

const props = defineProps<{ card: CardPeriodSummary | null }>();
const emit = defineEmits<{ close: [] }>();

const store = useFinanceStore();

const payingCurrency = ref<Currency | null>(null);
const payAccountId = ref('');
const payAmount = ref<number>(0);

const accountsForPaying = computed(() => {
  if (!payingCurrency.value) return [];
  return store.accounts.filter(
    (a) => a.isActive && a.currency === payingCurrency.value,
  );
});

watch(
  () => props.card,
  () => {
    payingCurrency.value = null;
  },
);

function startPay(cur: Currency): void {
  if (!props.card) return;
  payingCurrency.value = cur;
  payAmount.value = cur === 'ARS' ? props.card.unpaidArs : props.card.unpaidUsd;
  const matching = store.accounts.filter(
    (a) => a.isActive && a.currency === cur && a.type !== 'SAVINGS',
  );
  payAccountId.value = matching[0]?.id ?? '';
}

async function confirmPay(): Promise<void> {
  if (!props.card || !payingCurrency.value || !payAccountId.value || payAmount.value <= 0) {
    return;
  }
  const cur = payingCurrency.value;
  const res = await store.runAction(
    () =>
      financeService.payCardStatement(props.card!.creditCardId, {
        period: props.card!.period,
        currency: cur,
        accountId: payAccountId.value,
        paidAmount: payAmount.value,
        paidAt: todayIsoDate(),
      }),
    `Resumen ${cur} de ${props.card.cardName} pagado.`,
  );
  if (res) {
    payingCurrency.value = null;
    emit('close');
  }
}
</script>

<template>
  <div
    v-if="card"
    class="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs"
    @click.self="emit('close')"
  >
    <div
      class="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
      role="dialog"
      aria-modal="true"
    >
      <div class="flex items-start justify-between border-b border-slate-200 p-5">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wide text-[var(--color-primary)]">
            Resumen {{ formatPeriodLabel(card.period) }}
          </p>
          <h2 class="text-lg font-bold text-slate-900">
            {{ card.cardName }} ({{ card.maskedCard }})
          </h2>
          <p class="text-xs text-slate-500">
            Cierre día {{ card.closingDay }} · Vencimiento {{ formatShortDate(card.dueDate) }}
          </p>
        </div>
        <button
          type="button"
          class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          @click="emit('close')"
        >
          <AppIcon name="close" :size="20" />
        </button>
      </div>

      <div class="flex-1 space-y-5 overflow-y-auto p-5">
        <!-- Totales ARS / USD -->
        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-500">Total ARS</span>
              <span
                class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                :class="
                  card.isPaidArs
                    ? 'bg-emerald-100 text-emerald-800'
                    : card.unpaidArs > 0
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-200 text-slate-600'
                "
              >
                {{
                  card.isPaidArs
                    ? 'Pagado'
                    : card.unpaidArs > 0
                      ? 'Pendiente'
                      : 'Sin consumos'
                }}
              </span>
            </div>
            <p class="tabular-nums mt-1 text-lg font-bold text-slate-900">
              {{ formatMoney(card.effectiveArs, 'ARS') }}
            </p>
            <button
              v-if="card.unpaidArs > 0 && !card.paymentArs"
              type="button"
              class="mt-2 w-full rounded-lg bg-[var(--color-primary)] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
              @click="startPay('ARS')"
            >
              Pagar resumen ARS
            </button>
          </div>

          <div class="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-500">Total USD</span>
              <span
                class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                :class="
                  card.isPaidUsd
                    ? 'bg-emerald-100 text-emerald-800'
                    : card.unpaidUsd > 0
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-200 text-slate-600'
                "
              >
                {{
                  card.isPaidUsd
                    ? 'Pagado'
                    : card.unpaidUsd > 0
                      ? 'Pendiente'
                      : 'Sin consumos'
                }}
              </span>
            </div>
            <p class="tabular-nums mt-1 text-lg font-bold text-[var(--color-usd)]">
              {{ formatMoney(card.effectiveUsd, 'USD') }}
            </p>
            <button
              v-if="card.unpaidUsd > 0 && !card.paymentUsd"
              type="button"
              class="mt-2 w-full rounded-lg bg-[var(--color-usd)] px-2.5 py-1.5 text-xs font-semibold text-white hover:opacity-95"
              @click="startPay('USD')"
            >
              Pagar resumen USD
            </button>
          </div>
        </div>

        <!-- Form inline de pago -->
        <form
          v-if="payingCurrency"
          class="space-y-3 rounded-xl border border-teal-200 bg-teal-50/50 p-4"
          @submit.prevent="confirmPay"
        >
          <p class="text-xs font-bold text-slate-900">
            Confirmar pago de resumen en {{ payingCurrency }}
          </p>
          <div>
            <label class="mb-1 block text-xs text-slate-600">Cuenta de pago</label>
            <select
              v-model="payAccountId"
              required
              class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">Seleccionar cuenta {{ payingCurrency }}...</option>
              <option v-for="acc in accountsForPaying" :key="acc.id" :value="acc.id">
                {{ acc.name }} ({{ formatMoney(acc.balance, acc.currency) }})
              </option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs text-slate-600">Monto pagado</label>
            <input
              v-model.number="payAmount"
              type="number"
              step="0.01"
              min="0.01"
              required
              class="tabular-nums w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold"
            />
          </div>
          <div class="flex gap-2">
            <button
              type="submit"
              :disabled="!payAccountId || store.busyAction"
              class="flex-1 rounded-xl bg-[var(--color-primary)] px-3 py-2 text-xs font-semibold text-white"
            >
              Confirmar Pago
            </button>
            <button
              type="button"
              class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600"
              @click="payingCurrency = null"
            >
              Cancelar
            </button>
          </div>
        </form>

        <!-- Desglose ARS -->
        <div v-if="card.itemsArs.length > 0">
          <h3 class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
            Detalle en Pesos (ARS)
          </h3>
          <ul class="divide-y divide-slate-100 rounded-xl border border-slate-200">
            <li
              v-for="item in card.itemsArs"
              :key="item.planId"
              class="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
            >
              <div class="min-w-0">
                <p class="truncate font-semibold text-slate-900">
                  <span class="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-700">
                    {{ item.label }}
                  </span>
                  {{ item.description }}
                </p>
                <p class="text-xs text-slate-500">
                  {{ item.category }} · Compra {{ formatShortDate(item.purchaseDate) }}
                  <span v-if="item.remainingInstallments !== null">
                    · Restan {{ item.remainingInstallments }} cuotas
                  </span>
                </p>
              </div>
              <span class="tabular-nums shrink-0 font-bold text-slate-900">
                {{ formatMoney(item.amount, 'ARS') }}
              </span>
            </li>
          </ul>
        </div>

        <!-- Desglose USD -->
        <div v-if="card.itemsUsd.length > 0">
          <h3 class="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--color-usd)]">
            Detalle en Dólares (USD)
          </h3>
          <ul class="divide-y divide-slate-100 rounded-xl border border-slate-200">
            <li
              v-for="item in card.itemsUsd"
              :key="item.planId"
              class="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
            >
              <div class="min-w-0">
                <p class="truncate font-semibold text-slate-900">
                  <span class="mr-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-xs font-bold text-[var(--color-usd)]">
                    {{ item.label }}
                  </span>
                  {{ item.description }}
                </p>
                <p class="text-xs text-slate-500">
                  {{ item.category }} · Compra {{ formatShortDate(item.purchaseDate) }}
                  <span v-if="item.remainingInstallments !== null">
                    · Restan {{ item.remainingInstallments }} cuotas
                  </span>
                </p>
              </div>
              <span class="tabular-nums shrink-0 font-bold text-[var(--color-usd)]">
                {{ formatMoney(item.amount, 'USD') }}
              </span>
            </li>
          </ul>
        </div>

        <div
          v-if="card.itemsArs.length === 0 && card.itemsUsd.length === 0"
          class="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500"
        >
          No hay cuotas ni suscripciones imputadas en este período.
        </div>
      </div>
    </div>
  </div>
</template>
