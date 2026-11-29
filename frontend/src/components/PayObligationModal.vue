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
  <Teleport to="body">
    <div
      v-if="obligation"
      class="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      @click.self="emit('close')"
    >
      <div
        class="ff-modal-panel pb-safe w-full max-w-md rounded-t-3xl p-5 sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
      >
        <div class="mb-4 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <h2 class="text-lg font-bold tracking-tight text-slate-50">Confirmar Pago Fijo</h2>
            <p class="truncate text-xs text-slate-400">
              {{ obligation.description }} · Vence {{ formatShortDate(obligation.dueDate) }}
            </p>
          </div>
          <button
            type="button"
            class="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-200"
            @click="emit('close')"
          >
            <AppIcon name="close" :size="20" />
          </button>
        </div>

        <form class="space-y-3.5" @submit.prevent="submit">
          <div class="ff-card-subtle px-3.5 py-2.5 text-xs">
            <div class="flex items-center justify-between text-slate-400">
              <span>Estimado del mes</span>
              <strong class="tabular-nums text-slate-100">
                {{ formatMoney(obligation.estimatedAmount, obligation.currency) }}
              </strong>
            </div>
            <div
              v-if="difference !== 0"
              class="mt-1 flex items-center justify-between"
              :class="difference > 0 ? 'text-rose-400' : 'text-emerald-400'"
            >
              <span>Ajuste sobre Saldo Libre Real</span>
              <strong class="tabular-nums">
                {{ difference > 0 ? '-' : '+' }}{{ formatMoney(Math.abs(difference), obligation.currency) }}
              </strong>
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-300">
              Cuenta de pago ({{ obligation.currency }})
            </label>
            <select v-model="accountId" required class="ff-input">
              <option value="">Seleccionar cuenta...</option>
              <option v-for="acc in eligibleAccounts" :key="acc.id" :value="acc.id">
                {{ acc.name }} ({{ formatMoney(acc.balance, acc.currency) }})
              </option>
            </select>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="min-w-0">
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Monto real pagado
              </label>
              <input
                v-model.number="paidAmount"
                type="number"
                step="0.01"
                min="0.01"
                required
                class="ff-input tabular-nums font-bold"
              />
            </div>
            <div class="min-w-0">
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Fecha de pago
              </label>
              <input v-model="paidAt" type="date" required class="ff-input" />
            </div>
          </div>

          <button
            type="submit"
            :disabled="!accountId || store.busyAction"
            class="ff-btn-primary w-full py-2.5 text-sm"
          >
            {{ store.busyAction ? 'Registrando...' : 'Marcar como Pagada' }}
          </button>
        </form>
      </div>
    </div>
  </Teleport>
</template>
