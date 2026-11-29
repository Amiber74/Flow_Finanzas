<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import { financeService } from '@/services/finance.service';
import { useFinanceStore } from '@/stores/finance.store';
import type { SavingsRuleStatus } from '@/types/finance';
import { formatMoney, todayIsoDate } from '@/utils/format';

const props = defineProps<{
  open: boolean;
  rule: SavingsRuleStatus | null;
}>();
const emit = defineEmits<{ close: [] }>();

const store = useFinanceStore();

const sourceAccountId = ref('');
const targetSavingsAccountId = ref('');
const amount = ref<number | null>(null);
const exchangeRate = ref<number | null>(1200);
const targetAmount = ref<number | null>(null);
const description = ref('');
const executedAt = ref(todayIsoDate());

const sourceAccount = computed(
  () => store.accounts.find((a) => a.id === sourceAccountId.value) ?? null,
);
const targetAccount = computed(
  () => store.accounts.find((a) => a.id === targetSavingsAccountId.value) ?? null,
);

const isCrossCurrency = computed(
  () =>
    Boolean(sourceAccount.value && targetAccount.value) &&
    sourceAccount.value!.currency !== targetAccount.value!.currency,
);

const eligibleSources = computed(() => {
  if (props.rule) {
    return store.operatingAccounts.filter(
      (a) => a.currency === props.rule!.currency,
    );
  }
  return store.operatingAccounts;
});

function recomputeTargetFromRate(): void {
  if (!isCrossCurrency.value || !amount.value || !exchangeRate.value) return;
  if (exchangeRate.value <= 0) return;
  const srcCur = sourceAccount.value!.currency;
  targetAmount.value =
    srcCur === 'ARS'
      ? Number((amount.value / exchangeRate.value).toFixed(2))
      : Number((amount.value * exchangeRate.value).toFixed(2));
}

function recomputeRateFromTarget(): void {
  if (!isCrossCurrency.value || !amount.value || !targetAmount.value) return;
  if (targetAmount.value <= 0) return;
  const srcCur = sourceAccount.value!.currency;
  exchangeRate.value =
    srcCur === 'ARS'
      ? Number((amount.value / targetAmount.value).toFixed(4))
      : Number((targetAmount.value / amount.value).toFixed(4));
}

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return;
    executedAt.value = todayIsoDate();
    description.value = '';
    exchangeRate.value = 1200;

    if (props.rule) {
      const cycleSalaryId =
        props.rule.currency === 'ARS'
          ? store.activeCycle?.salaryAccountIdArs
          : store.activeCycle?.salaryAccountIdUsd;
      sourceAccountId.value =
        props.rule.sourceAccountId ||
        cycleSalaryId ||
        eligibleSources.value[0]?.id ||
        '';
      targetSavingsAccountId.value = props.rule.targetSavingsAccountId;
      amount.value =
        props.rule.remainingToAllocate > 0
          ? props.rule.remainingToAllocate
          : props.rule.suggestedAmount;
      recomputeTargetFromRate();
    } else {
      const arsOp = store.operatingAccounts.find((a) => a.currency === 'ARS');
      const usdSav = store.savingsAccounts.find((a) => a.currency === 'USD');
      sourceAccountId.value =
        arsOp?.id ?? store.operatingAccounts[0]?.id ?? '';
      targetSavingsAccountId.value =
        usdSav?.id ?? store.savingsAccounts[0]?.id ?? '';
      amount.value = null;
      targetAmount.value = null;
    }
  },
);

watch([sourceAccountId, targetSavingsAccountId], () => {
  if (isCrossCurrency.value && amount.value && exchangeRate.value) {
    recomputeTargetFromRate();
  }
});

const canSubmit = computed(() => {
  if (!sourceAccountId.value || !targetSavingsAccountId.value) return false;
  if (!amount.value || amount.value <= 0) return false;
  if (isCrossCurrency.value) {
    return Boolean(
      (exchangeRate.value && exchangeRate.value > 0) ||
        (targetAmount.value && targetAmount.value > 0),
    );
  }
  return true;
});

async function submit(): Promise<void> {
  if (!canSubmit.value || !amount.value) return;
  const srcCur = sourceAccount.value?.currency ?? 'ARS';
  const tgtCur = targetAccount.value?.currency ?? srcCur;
  const res = await store.runAction(
    () =>
      financeService.allocateSavings({
        savingsRuleId: props.rule?.id ?? null,
        payCycleId: store.activeCycle?.id,
        sourceAccountId: sourceAccountId.value,
        targetSavingsAccountId: targetSavingsAccountId.value,
        amount: amount.value!,
        exchangeRate:
          isCrossCurrency.value && exchangeRate.value
            ? exchangeRate.value
            : undefined,
        targetAmount:
          isCrossCurrency.value && targetAmount.value
            ? targetAmount.value
            : undefined,
        description: description.value.trim() || undefined,
        executedAt: executedAt.value,
      }),
    isCrossCurrency.value && targetAmount.value
      ? `Separaste ${formatMoney(amount.value, srcCur)} y acreditaste ${formatMoney(targetAmount.value, tgtCur)} en ${targetAccount.value?.name}.`
      : `Separaste ${formatMoney(amount.value, srcCur)} en ${targetAccount.value?.name}.`,
  );
  if (res) {
    emit('close');
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      @click.self="emit('close')"
    >
      <div
        class="ff-modal-panel pb-safe w-full max-w-md rounded-t-2xl p-5 sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
      >
        <div class="mb-4 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <h2 class="text-lg font-bold text-slate-50">
              {{ rule ? `Separar: ${rule.name}` : 'Separar / Dolarizar Ahorro' }}
            </h2>
            <p class="text-xs text-slate-400">
              Descuenta de tu Saldo Libre Real y acredita en tu cuenta de ahorro o inversión.
            </p>
          </div>
          <button
            type="button"
            class="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100"
            @click="emit('close')"
          >
            <AppIcon name="close" :size="20" />
          </button>
        </div>

        <form class="space-y-3.5" @submit.prevent="submit">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-300">
              Cuenta origen (operativa)
            </label>
            <select
              v-model="sourceAccountId"
              required
              class="ff-input w-full px-3 py-2 text-sm"
            >
              <option value="">Seleccionar cuenta origen...</option>
              <option v-for="acc in eligibleSources" :key="acc.id" :value="acc.id">
                {{ acc.name }} ({{ acc.currency }} · {{ formatMoney(acc.balance, acc.currency) }})
              </option>
            </select>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-300">
              Cuenta ahorro / inversión destino (SAVINGS)
            </label>
            <select
              v-model="targetSavingsAccountId"
              :disabled="Boolean(rule)"
              required
              class="ff-input w-full px-3 py-2 text-sm"
            >
              <option value="">Seleccionar cuenta de ahorro...</option>
              <option
                v-for="acc in store.savingsAccounts"
                :key="acc.id"
                :value="acc.id"
              >
                {{ acc.name }} ({{ acc.currency }} · {{ formatMoney(acc.balance, acc.currency) }})
              </option>
            </select>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="min-w-0">
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Monto a separar ({{ sourceAccount?.currency ?? 'ARS' }})
              </label>
              <input
                v-model.number="amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0,00"
                class="ff-input tabular-nums w-full px-3 py-2 text-sm font-bold"
                @input="recomputeTargetFromRate"
              />
            </div>
            <div class="min-w-0">
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Fecha
              </label>
              <input
                v-model="executedAt"
                type="date"
                required
                class="ff-input w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          <!-- Conversión / Dolarización en vivo -->
          <div
            v-if="isCrossCurrency && sourceAccount && targetAccount"
            class="space-y-2.5 rounded-xl border border-sky-500/35 bg-sky-500/10 p-3.5"
          >
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-sky-300">
                Dolarización ({{ sourceAccount.currency }} → {{ targetAccount.currency }})
              </span>
              <span class="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                Conversión directa
              </span>
            </div>
            <p class="text-[11px] text-sky-200/80">
              Ingresá la cotización o el monto exacto acreditado en {{ targetAccount.currency }}.
            </p>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div class="min-w-0">
                <label class="mb-1 block text-[11px] font-semibold text-sky-200">
                  Tipo de cambio (ARS / USD)
                </label>
                <input
                  v-model.number="exchangeRate"
                  type="number"
                  step="0.0001"
                  min="0.0001"
                  class="ff-input tabular-nums w-full px-3 py-2 text-sm font-bold"
                  @input="recomputeTargetFromRate"
                />
              </div>
              <div class="min-w-0">
                <label class="mb-1 block text-[11px] font-semibold text-sky-200">
                  Acredita en {{ targetAccount.currency }}
                </label>
                <input
                  v-model.number="targetAmount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  class="ff-input tabular-nums w-full px-3 py-2 text-sm font-bold text-sky-400"
                  @input="recomputeRateFromTarget"
                />
              </div>
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-300">
              Nota (opcional)
            </label>
            <input
              v-model="description"
              type="text"
              maxlength="140"
              placeholder="Ej. Compra MEP ahorro mensual"
              class="ff-input w-full px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            :disabled="!canSubmit || store.busyAction"
            class="w-full px-4 py-2.5 text-sm disabled:opacity-50"
            :class="isCrossCurrency ? 'ff-btn-usd' : 'ff-btn-primary'"
          >
            {{
              store.busyAction
                ? 'Procesando...'
                : isCrossCurrency
                  ? 'Dolarizar y Separar Ahorro'
                  : 'Confirmar Separación de Ahorro'
            }}
          </button>
        </form>
      </div>
    </div>
  </Teleport>
</template>
