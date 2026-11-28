<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import { financeService } from '@/services/finance.service';
import { useFinanceStore } from '@/stores/finance.store';
import { formatMoney, todayIsoDate } from '@/utils/format';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: [] }>();

const store = useFinanceStore();

const sourceAccountId = ref('');
const targetAccountId = ref('');
const sourceAmount = ref<number | null>(null);
const exchangeRate = ref<number>(1200);
const description = ref('');
const occurredAt = ref(todayIsoDate());

const sourceAccount = computed(() =>
  store.accounts.find((a) => a.id === sourceAccountId.value) ?? null,
);

const targetAccounts = computed(() => {
  if (!sourceAccount.value) return [];
  return store.accounts.filter(
    (a) => a.isActive && a.currency !== sourceAccount.value!.currency,
  );
});

const estimatedTarget = computed(() => {
  if (!sourceAccount.value || !sourceAmount.value || !exchangeRate.value) return 0;
  if (sourceAccount.value.currency === 'ARS') {
    return Number((sourceAmount.value / exchangeRate.value).toFixed(2));
  }
  return Number((sourceAmount.value * exchangeRate.value).toFixed(2));
});

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return;
    sourceAmount.value = null;
    description.value = '';
    occurredAt.value = todayIsoDate();
    const firstArs = store.accounts.find((a) => a.isActive && a.currency === 'ARS');
    sourceAccountId.value = firstArs?.id ?? store.accounts[0]?.id ?? '';
    targetAccountId.value = targetAccounts.value[0]?.id ?? '';
  },
);

watch(targetAccounts, (list) => {
  if (!list.some((a) => a.id === targetAccountId.value)) {
    targetAccountId.value = list[0]?.id ?? '';
  }
});

async function submit(): Promise<void> {
  if (
    !sourceAccountId.value ||
    !targetAccountId.value ||
    !sourceAmount.value ||
    exchangeRate.value <= 0
  ) {
    return;
  }
  const res = await store.runAction(
    () =>
      financeService.exchangeCurrency({
        sourceAccountId: sourceAccountId.value,
        targetAccountId: targetAccountId.value,
        sourceAmount: sourceAmount.value!,
        exchangeRate: exchangeRate.value,
        description: description.value.trim() || undefined,
        occurredAt: occurredAt.value,
      }),
    'Cambio de divisa registrado manteniendo la trazabilidad real.',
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
    <div class="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl">
      <div class="mb-4 flex items-center justify-between">
        <div>
          <h2 class="text-lg font-bold text-slate-900">Cambio de Divisa (ARS ↔ USD)</h2>
          <p class="text-xs text-slate-500">
            Convierte saldo entre cuentas sin inflar ingresos ni gastos del ciclo.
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

      <form class="space-y-3.5" @submit.prevent="submit">
        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700">
            Cuenta origen (se debita)
          </label>
          <select
            v-model="sourceAccountId"
            required
            class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            <option v-for="acc in store.accounts" :key="acc.id" :value="acc.id">
              {{ acc.name }} ({{ acc.currency }} · {{ formatMoney(acc.balance, acc.currency) }})
            </option>
          </select>
        </div>

        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700">
            Cuenta destino (se acredita)
          </label>
          <select
            v-model="targetAccountId"
            required
            class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="">Seleccionar cuenta en moneda opuesta...</option>
            <option v-for="acc in targetAccounts" :key="acc.id" :value="acc.id">
              {{ acc.name }} ({{ acc.currency }} · {{ formatMoney(acc.balance, acc.currency) }})
            </option>
          </select>
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">
              Monto origen ({{ sourceAccount?.currency ?? 'ARS' }})
            </label>
            <input
              v-model.number="sourceAmount"
              type="number"
              step="0.01"
              min="0.01"
              required
              class="tabular-nums w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">
              Tipo de cambio (ARS / USD)
            </label>
            <input
              v-model.number="exchangeRate"
              type="number"
              step="0.0001"
              min="0.0001"
              required
              class="tabular-nums w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
            />
          </div>
        </div>

        <div
          v-if="sourceAccount && estimatedTarget > 0"
          class="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900"
        >
          Recibirás en destino:
          <strong class="tabular-nums text-sm">
            {{
              formatMoney(
                estimatedTarget,
                sourceAccount.currency === 'ARS' ? 'USD' : 'ARS',
              )
            }}
          </strong>
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">Nota (opcional)</label>
            <input
              v-model="description"
              type="text"
              placeholder="Ej. Compra MEP"
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">Fecha</label>
            <input
              v-model="occurredAt"
              type="date"
              required
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          :disabled="!targetAccountId || !sourceAmount || store.busyAction"
          class="w-full rounded-xl bg-[var(--color-usd)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
        >
          {{ store.busyAction ? 'Convirtiendo...' : 'Confirmar Cambio de Divisa' }}
        </button>
      </form>
    </div>
  </div>
</template>
