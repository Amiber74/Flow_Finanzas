<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import CategorySelector from '@/components/CategorySelector.vue';
import { financeService } from '@/services/finance.service';
import { useFinanceStore } from '@/stores/finance.store';
import type { BillingPreview, Currency } from '@/types/finance';
import { formatMoney, formatPeriodLabel, todayIsoDate } from '@/utils/format';

const store = useFinanceStore();

const amount = ref<number | null>(null);
const currency = ref<Currency>('ARS');
const category = ref<string>('Supermercado');
const description = ref('');
const paymentMethod = ref<'ACCOUNT' | 'CREDIT_CARD'>('ACCOUNT');
const selectedAccountId = ref('');
const selectedCardId = ref('');
const occurredAt = ref(todayIsoDate());
const manualOverride = ref('');
const preview = ref<BillingPreview | null>(null);

const matchingAccounts = computed(() =>
  store.accounts.filter(
    (a) => a.isActive && a.currency === currency.value && a.type !== 'SAVINGS',
  ),
);

watch(
  () => store.quickExpenseModalOpen,
  (isOpen) => {
    if (!isOpen) return;
    amount.value = null;
    description.value = '';
    occurredAt.value = todayIsoDate();
    manualOverride.value = '';
    preview.value = null;
    if (store.currencyFilter !== 'ALL') {
      currency.value = store.currencyFilter;
    }
    if (
      store.expenseCategories.length > 0 &&
      !store.expenseCategories.some((c) => c.name === category.value)
    ) {
      category.value = store.expenseCategories[0].name;
    }
    selectedAccountId.value = matchingAccounts.value[0]?.id ?? '';
    selectedCardId.value = store.creditCards[0]?.id ?? '';
  },
);

watch([currency, matchingAccounts], () => {
  if (!matchingAccounts.value.some((a) => a.id === selectedAccountId.value)) {
    selectedAccountId.value = matchingAccounts.value[0]?.id ?? '';
  }
});

watch(
  [paymentMethod, selectedCardId, occurredAt, manualOverride],
  async () => {
    if (paymentMethod.value !== 'CREDIT_CARD' || !selectedCardId.value) {
      preview.value = null;
      return;
    }
    try {
      preview.value = await financeService.previewCardBilling(
        selectedCardId.value,
        occurredAt.value,
        manualOverride.value || undefined,
      );
    } catch {
      preview.value = null;
    }
  },
);

const canSubmit = computed(() => {
  if (!amount.value || amount.value <= 0) return false;
  if (!category.value.trim()) return false;
  if (paymentMethod.value === 'ACCOUNT') {
    return Boolean(selectedAccountId.value);
  }
  return Boolean(selectedCardId.value);
});

async function submit(): Promise<void> {
  if (!canSubmit.value || !amount.value) return;
  const res = await store.runAction(
    () =>
      financeService.createDailyExpense({
        amount: amount.value!,
        currency: currency.value,
        category: category.value.trim(),
        description: description.value.trim() || undefined,
        paymentMethod: paymentMethod.value,
        accountId:
          paymentMethod.value === 'ACCOUNT'
            ? selectedAccountId.value
            : undefined,
        creditCardId:
          paymentMethod.value === 'CREDIT_CARD'
            ? selectedCardId.value
            : undefined,
        occurredAt: occurredAt.value,
        firstBillingPeriodOverride:
          paymentMethod.value === 'CREDIT_CARD' && manualOverride.value
            ? manualOverride.value
            : undefined,
      }),
    paymentMethod.value === 'ACCOUNT'
      ? 'Gasto registrado y descontado de tu Saldo Libre Real.'
      : 'Consumo 1/1 cargado en el resumen de tu tarjeta.',
  );
  if (res) {
    store.quickExpenseModalOpen = false;
  }
}
</script>

<template>
  <div
    v-if="store.quickExpenseModalOpen"
    class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    @click.self="store.quickExpenseModalOpen = false"
  >
    <div
      class="w-full max-w-lg rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-expense-title"
    >
      <div class="mb-4 flex items-center justify-between">
        <div>
          <h2 id="quick-expense-title" class="text-lg font-bold text-slate-900">
            Gasto Rápido
          </h2>
          <p class="text-xs text-slate-500">
            1. Monto · 2. Categoría · 3. Cuenta o Tarjeta
          </p>
        </div>
        <button
          type="button"
          class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Cerrar"
          @click="store.quickExpenseModalOpen = false"
        >
          <AppIcon name="close" :size="20" />
        </button>
      </div>

      <form class="space-y-4" @submit.prevent="submit">
        <!-- 1. Monto y Moneda -->
        <div class="flex gap-2">
          <div class="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              v-for="cur in (['ARS', 'USD'] as const)"
              :key="cur"
              type="button"
              class="rounded-lg px-3 py-2 text-xs font-bold transition"
              :class="
                currency === cur
                  ? cur === 'ARS'
                    ? 'bg-[var(--color-primary)] text-white shadow-xs'
                    : 'bg-[var(--color-usd)] text-white shadow-xs'
                  : 'text-slate-600'
              "
              @click="currency = cur"
            >
              {{ cur }}
            </button>
          </div>

          <input
            v-model.number="amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            placeholder="0,00"
            class="tabular-nums min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-xl font-bold text-slate-900 outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-teal-500/20"
            autofocus
          />
        </div>

        <!-- 2. Categorías rápidas -->
        <CategorySelector
          v-model="category"
          scope="EXPENSE"
          variant="chips"
          label="Categoría"
        />

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600">
              Nota (opcional)
            </label>
            <input
              v-model="description"
              type="text"
              maxlength="140"
              placeholder="Ej. Café / Compra"
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600">
              Fecha
            </label>
            <input
              v-model="occurredAt"
              type="date"
              required
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </div>
        </div>

        <!-- 3. Medio de pago -->
        <div>
          <div class="mb-2 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              class="rounded-lg py-2 text-xs font-semibold transition"
              :class="
                paymentMethod === 'ACCOUNT'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              "
              @click="paymentMethod = 'ACCOUNT'"
            >
              Débito / Efectivo
            </button>
            <button
              type="button"
              class="rounded-lg py-2 text-xs font-semibold transition"
              :class="
                paymentMethod === 'CREDIT_CARD'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              "
              @click="paymentMethod = 'CREDIT_CARD'"
            >
              Tarjeta (1 pago)
            </button>
          </div>

          <div v-if="paymentMethod === 'ACCOUNT'" class="space-y-1.5">
            <div
              v-if="matchingAccounts.length === 0"
              class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"
            >
              No tienes cuentas operativas en {{ currency }}. Crea una en la pestaña Cuentas.
            </div>
            <div v-else class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <button
                v-for="acc in matchingAccounts"
                :key="acc.id"
                type="button"
                class="flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs transition"
                :class="
                  selectedAccountId === acc.id
                    ? 'border-[var(--color-primary)] bg-teal-50/70 ring-1 ring-[var(--color-primary)]'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                "
                @click="selectedAccountId = acc.id"
              >
                <span class="font-semibold text-slate-800">{{ acc.name }}</span>
                <span class="tabular-nums text-slate-500">
                  {{ formatMoney(acc.balance, acc.currency) }}
                </span>
              </button>
            </div>
          </div>

          <div v-else class="space-y-2">
            <div
              v-if="store.creditCards.length === 0"
              class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"
            >
              No tienes tarjetas cargadas. Agrégalas en la pestaña Tarjetas.
            </div>
            <div v-else class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <button
                v-for="card in store.creditCards"
                :key="card.id"
                type="button"
                class="flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs transition"
                :class="
                  selectedCardId === card.id
                    ? 'border-[var(--color-primary)] bg-teal-50/70 ring-1 ring-[var(--color-primary)]'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                "
                @click="selectedCardId = card.id"
              >
                <span class="font-semibold text-slate-800">{{ card.name }}</span>
                <span class="text-slate-500">Cierra día {{ card.closingDay }}</span>
              </button>
            </div>

            <div
              v-if="preview"
              class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              <span class="text-slate-600">
                Entra en resumen:
                <strong class="text-slate-900">
                  {{ formatPeriodLabel(preview.effectiveFirstBillingPeriod) }}
                </strong>
              </span>
              <input
                v-model="manualOverride"
                type="month"
                class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                title="Override manual opcional"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          :disabled="!canSubmit || store.busyAction"
          class="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <AppIcon name="check" :size="18" />
          {{ store.busyAction ? 'Guardando...' : 'Confirmar Gasto' }}
        </button>
      </form>
    </div>
  </div>
</template>
