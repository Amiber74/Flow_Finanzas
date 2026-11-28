<script setup lang="ts">
import { ref, watch } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import CategorySelector from '@/components/CategorySelector.vue';
import { financeService } from '@/services/finance.service';
import { useFinanceStore } from '@/stores/finance.store';
import { formatMoney, todayIsoDate } from '@/utils/format';

const props = defineProps<{ open: boolean; cycleId: string | null }>();
const emit = defineEmits<{ close: [] }>();

const store = useFinanceStore();

const accountId = ref('');
const amount = ref<number | null>(null);
const description = ref('');
const category = ref('Ingreso Extra');
const occurredAt = ref(todayIsoDate());

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return;
    amount.value = null;
    description.value = '';
    category.value = 'Ingreso Extra';
    occurredAt.value = todayIsoDate();
    accountId.value = store.operatingAccounts[0]?.id ?? store.accounts[0]?.id ?? '';
  },
);

async function submit(): Promise<void> {
  if (!props.cycleId || !accountId.value || !amount.value || amount.value <= 0) {
    return;
  }
  const res = await store.runAction(
    () =>
      financeService.addExtraIncome(props.cycleId!, {
        accountId: accountId.value,
        amount: amount.value!,
        description: description.value.trim(),
        category: category.value.trim() || 'Ingreso Extra',
        occurredAt: occurredAt.value,
      }),
    'Ingreso extra acreditado en tu Saldo Libre Real.',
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
        <h2 class="text-lg font-bold text-slate-900">Registrar Ingreso Extra</h2>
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
            Cuenta destino
          </label>
          <select
            v-model="accountId"
            required
            class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            <option v-for="acc in store.accounts" :key="acc.id" :value="acc.id">
              {{ acc.name }} ({{ acc.currency }} · {{ formatMoney(acc.balance, acc.currency) }})
            </option>
          </select>
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">Monto</label>
            <input
              v-model.number="amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="0,00"
              class="tabular-nums w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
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

        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700">
            Descripción
          </label>
          <input
            v-model="description"
            type="text"
            required
            placeholder="Ej. Bono, Reintegro, Venta"
            class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <CategorySelector
          v-model="category"
          scope="INCOME"
          variant="select"
          label="Categoría de ingreso"
        />

        <button
          type="submit"
          :disabled="store.busyAction"
          class="w-full rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
        >
          {{ store.busyAction ? 'Guardando...' : 'Acreditar Ingreso' }}
        </button>
      </form>
    </div>
  </div>
</template>
