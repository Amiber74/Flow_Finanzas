<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import { financeService } from '@/services/finance.service';
import { useFinanceStore } from '@/stores/finance.store';
import type { ClosePreview, CycleCloseAction } from '@/types/finance';
import { formatMoney, formatPeriodLabel, todayIsoDate } from '@/utils/format';

const props = defineProps<{ open: boolean; cycleId: string | null }>();
const emit = defineEmits<{ close: [] }>();

const store = useFinanceStore();

const loadingPreview = ref(false);
const preview = ref<ClosePreview | null>(null);
const closeAction = ref<CycleCloseAction>('ROLLOVER');
const sweepTargetAccountIdArs = ref('');
const sweepTargetAccountIdUsd = ref('');
const closedAt = ref(todayIsoDate());

const savingsArs = computed(() =>
  store.savingsAccounts.filter((a) => a.currency === 'ARS'),
);
const savingsUsd = computed(() =>
  store.savingsAccounts.filter((a) => a.currency === 'USD'),
);

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen || !props.cycleId) return;
    loadingPreview.value = true;
    closedAt.value = todayIsoDate();
    closeAction.value = 'ROLLOVER';
    sweepTargetAccountIdArs.value = savingsArs.value[0]?.id ?? '';
    sweepTargetAccountIdUsd.value = savingsUsd.value[0]?.id ?? '';
    try {
      preview.value = await financeService.getClosePreview(props.cycleId);
    } finally {
      loadingPreview.value = false;
    }
  },
);

const canSubmit = computed(() => {
  if (!preview.value || !props.cycleId) return false;
  if (closeAction.value === 'ROLLOVER') return true;
  if (
    preview.value.operatingBalanceArs > 0 &&
    !sweepTargetAccountIdArs.value
  ) {
    return false;
  }
  if (
    preview.value.operatingBalanceUsd > 0 &&
    !sweepTargetAccountIdUsd.value
  ) {
    return false;
  }
  return true;
});

async function submit(): Promise<void> {
  if (!canSubmit.value || !props.cycleId) return;
  const res = await store.runAction(
    () =>
      financeService.closePayCycle(props.cycleId!, {
        closeAction: closeAction.value,
        sweepTargetAccountIdArs:
          closeAction.value === 'SWEEP_TO_SAVINGS' &&
          (preview.value?.operatingBalanceArs ?? 0) > 0
            ? sweepTargetAccountIdArs.value
            : undefined,
        sweepTargetAccountIdUsd:
          closeAction.value === 'SWEEP_TO_SAVINGS' &&
          (preview.value?.operatingBalanceUsd ?? 0) > 0
            ? sweepTargetAccountIdUsd.value
            : undefined,
        closedAt: closedAt.value,
      }),
    closeAction.value === 'ROLLOVER'
      ? 'Ciclo cerrado con arrastre de saldo al próximo mes.'
      : 'Ciclo cerrado y sobrante enviado a tus cuentas de ahorro.',
  );
  if (res) {
    emit('close');
  }
}
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    @click.self="emit('close')"
  >
    <div
      class="w-full max-w-lg rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl"
      role="dialog"
      aria-modal="true"
    >
      <div class="mb-4 flex items-center justify-between">
        <div>
          <h2 class="text-lg font-bold text-slate-900">
            Cerrar Ciclo {{ preview ? formatPeriodLabel(preview.period) : '' }}
          </h2>
          <p class="text-xs text-slate-500">
            Decidí qué hacer con el saldo positivo remanente de tus cuentas operativas.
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

      <div v-if="loadingPreview" class="py-8 text-center text-sm text-slate-500">
        Calculando remanentes del ciclo...
      </div>

      <form v-else-if="preview" class="space-y-4" @submit.prevent="submit">
        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p class="text-xs text-slate-500">Sobrante operativo ARS</p>
            <p class="tabular-nums mt-0.5 text-lg font-bold text-slate-900">
              {{ formatMoney(preview.operatingBalanceArs, 'ARS') }}
            </p>
          </div>
          <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p class="text-xs text-slate-500">Sobrante operativo USD</p>
            <p class="tabular-nums mt-0.5 text-lg font-bold text-[var(--color-usd)]">
              {{ formatMoney(preview.operatingBalanceUsd, 'USD') }}
            </p>
          </div>
        </div>

        <div
          v-if="
            preview.pendingObligationsCount > 0 ||
            preview.unpaidCardsArs > 0 ||
            preview.unpaidCardsUsd > 0
          "
          class="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
        >
          <AppIcon name="alert" :size="16" class="mt-0.5 shrink-0" />
          <div>
            Aún quedan
            <strong v-if="preview.pendingObligationsCount > 0">
              {{ preview.pendingObligationsCount }} obligaciones pendientes
            </strong>
            <span v-if="preview.unpaidCardsArs > 0 || preview.unpaidCardsUsd > 0">
              y resúmenes de tarjeta sin pagar
            </span>.
          </div>
        </div>

        <div class="space-y-2.5">
          <label
            class="flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition"
            :class="
              closeAction === 'ROLLOVER'
                ? 'border-[var(--color-primary)] bg-teal-50/50 ring-1 ring-[var(--color-primary)]'
                : 'border-slate-200 hover:bg-slate-50'
            "
          >
            <input
              v-model="closeAction"
              type="radio"
              value="ROLLOVER"
              class="mt-1"
            />
            <div>
              <p class="text-sm font-semibold text-slate-900">
                1. Arrastrar al nuevo mes (Rollover)
              </p>
              <p class="text-xs text-slate-600">
                Mantiene el saldo actual en tus billeteras y bancos como disponibilidad inicial del próximo ciclo.
              </p>
            </div>
          </label>

          <label
            class="flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition"
            :class="
              closeAction === 'SWEEP_TO_SAVINGS'
                ? 'border-[var(--color-primary)] bg-teal-50/50 ring-1 ring-[var(--color-primary)]'
                : 'border-slate-200 hover:bg-slate-50'
            "
          >
            <input
              v-model="closeAction"
              type="radio"
              value="SWEEP_TO_SAVINGS"
              class="mt-1"
            />
            <div>
              <p class="text-sm font-semibold text-slate-900">
                2. Enviar a Ahorro (Empezar mes en cero)
              </p>
              <p class="text-xs text-slate-600">
                Transfiere todo el sobrante operativo a tu cuenta de ahorro para iniciar el nuevo ciclo solo con el sueldo entrante.
              </p>
            </div>
          </label>
        </div>

        <div
          v-if="closeAction === 'SWEEP_TO_SAVINGS'"
          class="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
        >
          <div v-if="preview.operatingBalanceArs > 0">
            <label class="mb-1 block text-xs font-semibold text-slate-700">
              Cuenta Ahorro destino ARS
            </label>
            <select
              v-model="sweepTargetAccountIdArs"
              class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">Seleccionar cuenta SAVINGS ARS...</option>
              <option v-for="acc in savingsArs" :key="acc.id" :value="acc.id">
                {{ acc.name }} ({{ formatMoney(acc.balance, 'ARS') }})
              </option>
            </select>
            <p v-if="savingsArs.length === 0" class="mt-1 text-xs text-rose-700">
              Necesitas crear una cuenta de tipo Ahorro (SAVINGS) en ARS.
            </p>
          </div>

          <div v-if="preview.operatingBalanceUsd > 0">
            <label class="mb-1 block text-xs font-semibold text-slate-700">
              Cuenta Ahorro destino USD
            </label>
            <select
              v-model="sweepTargetAccountIdUsd"
              class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">Seleccionar cuenta SAVINGS USD...</option>
              <option v-for="acc in savingsUsd" :key="acc.id" :value="acc.id">
                {{ acc.name }} ({{ formatMoney(acc.balance, 'USD') }})
              </option>
            </select>
            <p v-if="savingsUsd.length === 0" class="mt-1 text-xs text-rose-700">
              Necesitas crear una cuenta de tipo Ahorro (SAVINGS) en USD.
            </p>
          </div>
        </div>

        <button
          type="submit"
          :disabled="!canSubmit || store.busyAction"
          class="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {{ store.busyAction ? 'Cerrando ciclo...' : 'Confirmar Cierre de Ciclo' }}
        </button>
      </form>
    </div>
  </div>
</template>
