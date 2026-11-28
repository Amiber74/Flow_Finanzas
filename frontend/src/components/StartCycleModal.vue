<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import { financeService } from '@/services/finance.service';
import { useFinanceStore } from '@/stores/finance.store';
import { currentPeriod, formatMoney, todayIsoDate } from '@/utils/format';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: [] }>();

const store = useFinanceStore();

const period = ref(currentPeriod());
const startDate = ref(todayIsoDate());
const salaryAmountArs = ref<number>(0);
const salaryAccountIdArs = ref('');
const salaryAmountUsd = ref<number>(0);
const salaryAccountIdUsd = ref('');

const operatingArs = computed(() =>
  store.operatingAccounts.filter((a) => a.currency === 'ARS'),
);
const operatingUsd = computed(() =>
  store.operatingAccounts.filter((a) => a.currency === 'USD'),
);

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return;
    period.value = currentPeriod();
    startDate.value = todayIsoDate();
    salaryAmountArs.value = 0;
    salaryAmountUsd.value = 0;
    salaryAccountIdArs.value = operatingArs.value[0]?.id ?? '';
    salaryAccountIdUsd.value = operatingUsd.value[0]?.id ?? '';
  },
);

const canSubmit = computed(() => {
  const hasArs = salaryAmountArs.value > 0 && Boolean(salaryAccountIdArs.value);
  const hasUsd = salaryAmountUsd.value > 0 && Boolean(salaryAccountIdUsd.value);
  if (!hasArs && !hasUsd) return false;
  if (salaryAmountArs.value > 0 && !salaryAccountIdArs.value) return false;
  if (salaryAmountUsd.value > 0 && !salaryAccountIdUsd.value) return false;
  return Boolean(period.value);
});

async function submit(): Promise<void> {
  if (!canSubmit.value) return;
  const res = await store.runAction(
    () =>
      financeService.createPayCycle({
        period: period.value,
        startDate: startDate.value,
        salaryAmountArs: salaryAmountArs.value || 0,
        salaryAccountIdArs:
          salaryAmountArs.value > 0 ? salaryAccountIdArs.value : undefined,
        salaryAmountUsd: salaryAmountUsd.value || 0,
        salaryAccountIdUsd:
          salaryAmountUsd.value > 0 ? salaryAccountIdUsd.value : undefined,
      }),
    `Ciclo ${period.value} abierto. Se proyectaron tus obligaciones y cuotas.`,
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
            Cobrar Sueldo y Abrir Ciclo
          </h2>
          <p class="text-xs text-slate-500">
            Acredita tu ingreso, clona tus gastos fijos y calcula tu Saldo Libre Real.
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

      <form class="space-y-4" @submit.prevent="submit">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">
              Período del ciclo
            </label>
            <input
              v-model="period"
              type="month"
              required
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">
              Fecha de cobro
            </label>
            <input
              v-model="startDate"
              type="date"
              required
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </div>
        </div>

        <!-- Sueldo ARS -->
        <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--color-primary)]">
            Sueldo en Pesos (ARS)
          </p>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs text-slate-600">Monto ARS</label>
              <input
                v-model.number="salaryAmountArs"
                type="number"
                min="0"
                step="0.01"
                placeholder="0,00"
                class="tabular-nums w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-[var(--color-primary)]"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs text-slate-600">Cuenta sueldo ARS</label>
              <select
                v-model="salaryAccountIdArs"
                class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
              >
                <option value="">Seleccionar cuenta...</option>
                <option v-for="acc in operatingArs" :key="acc.id" :value="acc.id">
                  {{ acc.name }} ({{ formatMoney(acc.balance, 'ARS') }})
                </option>
              </select>
            </div>
          </div>
        </div>

        <!-- Sueldo USD -->
        <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <p class="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--color-usd)]">
            Sueldo en Dólares (USD) — Opcional
          </p>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs text-slate-600">Monto USD</label>
              <input
                v-model.number="salaryAmountUsd"
                type="number"
                min="0"
                step="0.01"
                placeholder="0,00"
                class="tabular-nums w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-[var(--color-usd)]"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs text-slate-600">Cuenta sueldo USD</label>
              <select
                v-model="salaryAccountIdUsd"
                class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--color-usd)]"
              >
                <option value="">Seleccionar cuenta...</option>
                <option v-for="acc in operatingUsd" :key="acc.id" :value="acc.id">
                  {{ acc.name }} ({{ formatMoney(acc.balance, 'USD') }})
                </option>
              </select>
            </div>
          </div>
        </div>

        <button
          type="submit"
          :disabled="!canSubmit || store.busyAction"
          class="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {{ store.busyAction ? 'Iniciando ciclo...' : 'Confirmar Cobro y Abrir Ciclo' }}
        </button>
      </form>
    </div>
  </div>
</template>
