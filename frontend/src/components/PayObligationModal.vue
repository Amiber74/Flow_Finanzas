<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import { financeService } from '@/services/finance.service';
import { useFinanceStore } from '@/stores/finance.store';
import type { CycleObligation } from '@/types/finance';
import { formatMoney, formatShortDate, todayIsoDate } from '@/utils/format';

const props = defineProps<{
  obligation: CycleObligation | null;
  cycleId: string | null;
}>();
const emit = defineEmits<{ close: [] }>();

const store = useFinanceStore();

const accountId = ref('');
const paidAmount = ref<number>(0);
const paidAt = ref(todayIsoDate());

const eligibleAccounts = computed(() => {
  if (!props.obligation) return [];
  return store.accounts.filter(
    (a) => a.isActive && a.currency === props.obligation!.currency,
  );
});

watch(
  () => props.obligation,
  (ob) => {
    if (!ob) return;
    paidAmount.value = ob.estimatedAmount;
    paidAt.value = todayIsoDate();
    accountId.value =
      ob.paymentAccountId &&
      eligibleAccounts.value.some((a) => a.id === ob.paymentAccountId)
        ? ob.paymentAccountId
        : (eligibleAccounts.value.find((a) => a.type !== 'SAVINGS')?.id ??
          eligibleAccounts.value[0]?.id ??
          '');
  },
);

const difference = computed(() => {
  if (!props.obligation) return 0;
  return Number((paidAmount.value - props.obligation.estimatedAmount).toFixed(2));
});

async function submit(): Promise<void> {
  if (!props.obligation || !props.cycleId || !accountId.value || paidAmount.value <= 0) {
    return;
  }
  const res = await store.runAction(
    () =>
      financeService.payObligation(props.cycleId!, props.obligation!.id, {
        accountId: accountId.value,
        paidAmount: paidAmount.value,
        paidAt: paidAt.value,
      }),
    `Pagaste "${props.obligation.description}". Saldo Libre Real actualizado.`,
  );
  if (res) {
    emit('close');
  }
}
</script>

<template>
  <div
    v-if="obligation"
    class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    @click.self="emit('close')"
  >
    <div class="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl">
      <div class="mb-4 flex items-center justify-between">
        <div>
          <h2 class="text-lg font-bold text-slate-900">Confirmar Pago Fijo</h2>
          <p class="text-xs text-slate-500">
            {{ obligation.description }} · Vence {{ formatShortDate(obligation.dueDate) }}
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
        <div class="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
          <div class="flex items-center justify-between text-slate-600">
            <span>Estimado del mes</span>
            <strong class="tabular-nums text-slate-900">
              {{ formatMoney(obligation.estimatedAmount, obligation.currency) }}
            </strong>
          </div>
          <div
            v-if="difference !== 0"
            class="mt-1 flex items-center justify-between"
            :class="difference > 0 ? 'text-rose-700' : 'text-emerald-700'"
          >
            <span>Ajuste sobre Saldo Libre Real</span>
            <strong class="tabular-nums">
              {{ difference > 0 ? '-' : '+' }}{{ formatMoney(Math.abs(difference), obligation.currency) }}
            </strong>
          </div>
        </div>

        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700">
            Cuenta de pago ({{ obligation.currency }})
          </label>
          <select
            v-model="accountId"
            required
            class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="">Seleccionar cuenta...</option>
            <option v-for="acc in eligibleAccounts" :key="acc.id" :value="acc.id">
              {{ acc.name }} ({{ formatMoney(acc.balance, acc.currency) }})
            </option>
          </select>
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">
              Monto real pagado
            </label>
            <input
              v-model.number="paidAmount"
              type="number"
              step="0.01"
              min="0.01"
              required
              class="tabular-nums w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700">
              Fecha de pago
            </label>
            <input
              v-model="paidAt"
              type="date"
              required
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          :disabled="!accountId || store.busyAction"
          class="w-full rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
        >
          {{ store.busyAction ? 'Registrando...' : 'Marcar como Pagada' }}
        </button>
      </form>
    </div>
  </div>
</template>
