<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import ExchangeModal from '@/components/ExchangeModal.vue';
import { financeService } from '@/services/finance.service';
import { useFinanceStore } from '@/stores/finance.store';
import type { AccountType, Currency } from '@/types/finance';
import { accountTypeLabel, formatMoney, todayIsoDate } from '@/utils/format';

const store = useFinanceStore();

const exchangeOpen = ref(false);
const showIdentifier = ref(false);

// Form Nueva Cuenta
const name = ref('');
const type = ref<AccountType>('BANK');
const currency = ref<Currency>('ARS');
const balance = ref<number>(0);
const identifier = ref('');

// Form Transferencia Interna
const transferSourceId = ref('');
const transferTargetId = ref('');
const transferAmount = ref<number | null>(null);
const transferDesc = ref('');

onMounted(async () => {
  await store.refreshDashboard();
  if (store.accounts.length > 0 && !transferSourceId.value) {
    transferSourceId.value = store.accounts[0].id;
  }
});

const arsAccounts = computed(() =>
  store.accounts.filter((a) => a.currency === 'ARS'),
);
const usdAccounts = computed(() =>
  store.accounts.filter((a) => a.currency === 'USD'),
);

const transferSource = computed(
  () => store.accounts.find((a) => a.id === transferSourceId.value) ?? null,
);

const transferTargets = computed(() => {
  if (!transferSource.value) return [];
  return store.accounts.filter(
    (a) =>
      a.id !== transferSource.value!.id &&
      a.currency === transferSource.value!.currency,
  );
});

watch(transferTargets, (list) => {
  if (!list.some((a) => a.id === transferTargetId.value)) {
    transferTargetId.value = list[0]?.id ?? '';
  }
});

async function submitAccount(): Promise<void> {
  if (!name.value.trim()) return;
  const res = await store.runAction(
    () =>
      financeService.createAccount({
        name: name.value.trim(),
        type: type.value,
        currency: currency.value,
        balance: balance.value || 0,
        identifier: identifier.value.trim() || undefined,
      }),
    `Cuenta "${name.value.trim()}" creada.`,
  );
  if (res) {
    name.value = '';
    balance.value = 0;
    identifier.value = '';
  }
}

async function submitTransfer(): Promise<void> {
  if (
    !transferSourceId.value ||
    !transferTargetId.value ||
    !transferAmount.value ||
    transferAmount.value <= 0
  ) {
    return;
  }
  const res = await store.runAction(
    () =>
      financeService.transferBetweenAccounts({
        sourceAccountId: transferSourceId.value,
        targetAccountId: transferTargetId.value,
        amount: transferAmount.value!,
        description: transferDesc.value.trim() || undefined,
        occurredAt: todayIsoDate(),
      }),
    'Transferencia interna realizada.',
  );
  if (res) {
    transferAmount.value = null;
    transferDesc.value = '';
  }
}

async function archiveAccount(id: string, accName: string): Promise<void> {
  await store.runAction(
    () => financeService.archiveAccount(id),
    `Cuenta "${accName}" archivada.`,
  );
}
</script>

<template>
  <div class="space-y-6">
    <!-- Header de acciones rápidas -->
    <div
      class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-white p-4 shadow-xs"
    >
      <div>
        <h2 class="text-base font-bold text-slate-900">
          Distribución Física del Dinero
        </h2>
        <p class="text-xs text-slate-500">
          Mantené tus saldos separados por banco, billetera, efectivo y ahorro en ARS o USD.
        </p>
      </div>
      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-xl bg-[var(--color-usd)] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
        @click="exchangeOpen = true"
      >
        <AppIcon name="exchange" :size="16" />
        Cambio de Divisa (ARS ↔ USD)
      </button>
    </div>

    <!-- Cuentas ARS & USD -->
    <div class="grid gap-5 lg:grid-cols-2">
      <!-- Pesos -->
      <section class="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-xs">
        <div class="mb-3 flex items-center justify-between">
          <h3 class="text-sm font-bold text-[var(--color-primary)]">
            Cuentas en Pesos (ARS)
          </h3>
          <span class="tabular-nums text-sm font-extrabold text-slate-900">
            {{
              formatMoney(
                store.dashboard?.currencies.ARS.totalPhysicalBalance ?? 0,
                'ARS',
              )
            }}
          </span>
        </div>

        <div
          v-if="arsAccounts.length === 0"
          class="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500"
        >
          No hay cuentas en ARS todavía.
        </div>

        <ul v-else class="space-y-2.5">
          <li
            v-for="acc in arsAccounts"
            :key="acc.id"
            class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="truncate text-sm font-bold text-slate-900">{{ acc.name }}</p>
                <span
                  class="rounded px-1.5 py-0.5 text-[10px] font-bold"
                  :class="
                    acc.type === 'SAVINGS'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  "
                >
                  {{ accountTypeLabel(acc.type) }}
                </span>
              </div>
              <p v-if="acc.maskedIdentifier" class="text-xs text-slate-500">
                ID: {{ acc.maskedIdentifier }}
              </p>
            </div>
            <div class="flex items-center gap-2">
              <span class="tabular-nums text-sm font-extrabold text-slate-900">
                {{ formatMoney(acc.balance, 'ARS') }}
              </span>
              <button
                type="button"
                class="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                title="Archivar cuenta (requiere saldo 0)"
                @click="archiveAccount(acc.id, acc.name)"
              >
                <AppIcon name="trash" :size="15" />
              </button>
            </div>
          </li>
        </ul>
      </section>

      <!-- Dólares -->
      <section class="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-xs">
        <div class="mb-3 flex items-center justify-between">
          <h3 class="text-sm font-bold text-[var(--color-usd)]">
            Cuentas en Dólares (USD)
          </h3>
          <span class="tabular-nums text-sm font-extrabold text-[var(--color-usd)]">
            {{
              formatMoney(
                store.dashboard?.currencies.USD.totalPhysicalBalance ?? 0,
                'USD',
              )
            }}
          </span>
        </div>

        <div
          v-if="usdAccounts.length === 0"
          class="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500"
        >
          No hay cuentas en USD todavía.
        </div>

        <ul v-else class="space-y-2.5">
          <li
            v-for="acc in usdAccounts"
            :key="acc.id"
            class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="truncate text-sm font-bold text-slate-900">{{ acc.name }}</p>
                <span
                  class="rounded px-1.5 py-0.5 text-[10px] font-bold"
                  :class="
                    acc.type === 'SAVINGS'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-blue-100 text-blue-800'
                  "
                >
                  {{ accountTypeLabel(acc.type) }}
                </span>
              </div>
              <p v-if="acc.maskedIdentifier" class="text-xs text-slate-500">
                ID: {{ acc.maskedIdentifier }}
              </p>
            </div>
            <div class="flex items-center gap-2">
              <span class="tabular-nums text-sm font-extrabold text-[var(--color-usd)]">
                {{ formatMoney(acc.balance, 'USD') }}
              </span>
              <button
                type="button"
                class="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                title="Archivar cuenta (requiere saldo 0)"
                @click="archiveAccount(acc.id, acc.name)"
              >
                <AppIcon name="trash" :size="15" />
              </button>
            </div>
          </li>
        </ul>
      </section>
    </div>

    <!-- Formularios: Nueva Cuenta + Transferencia Interna -->
    <div class="grid gap-5 lg:grid-cols-2">
      <section class="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-xs">
        <h3 class="mb-3 text-base font-bold text-slate-900">Nueva Cuenta / Billetera</h3>
        <form class="space-y-3" @submit.prevent="submitAccount">
          <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">
                Nombre
              </label>
              <input
                v-model="name"
                type="text"
                required
                placeholder="Ej. Banco Principal / Mercado Pago"
                class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">
                Tipo
              </label>
              <select
                v-model="type"
                class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="BANK">Banco</option>
                <option value="VIRTUAL_WALLET">Billetera Virtual</option>
                <option value="CASH">Efectivo</option>
                <option value="SAVINGS">Ahorro / Inversión</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">
                Moneda
              </label>
              <select
                v-model="currency"
                class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="ARS">ARS (Pesos)</option>
                <option value="USD">USD (Dólares)</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">
                Saldo inicial
              </label>
              <input
                v-model.number="balance"
                type="number"
                step="0.01"
                min="0"
                class="tabular-nums w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
              />
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600">
              CBU / CVU / Alias (opcional, cifrado en reposo)
            </label>
            <div class="relative">
              <input
                v-model="identifier"
                :type="showIdentifier ? 'text' : 'password'"
                autocomplete="off"
                placeholder="Se guarda encriptado con AES-256-GCM"
                class="w-full rounded-xl border border-slate-200 px-3 py-2 pr-10 text-sm"
              />
              <button
                type="button"
                class="absolute top-2.5 right-3 text-slate-400 hover:text-slate-700"
                aria-label="Mostrar u ocultar CBU/Alias"
                @click="showIdentifier = !showIdentifier"
              >
                <AppIcon :name="showIdentifier ? 'eye-off' : 'eye'" :size="16" />
              </button>
            </div>
          </div>

          <button
            type="submit"
            :disabled="store.busyAction"
            class="w-full rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
          >
            Crear Cuenta
          </button>
        </form>
      </section>

      <section class="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-xs">
        <h3 class="mb-3 text-base font-bold text-slate-900">
          Transferencia Interna (Misma Moneda)
        </h3>
        <form class="space-y-3" @submit.prevent="submitTransfer">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600">
              Desde cuenta
            </label>
            <select
              v-model="transferSourceId"
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Seleccionar origen...</option>
              <option v-for="acc in store.accounts" :key="acc.id" :value="acc.id">
                {{ acc.name }} ({{ acc.currency }} · {{ formatMoney(acc.balance, acc.currency) }})
              </option>
            </select>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600">
              Hacia cuenta
            </label>
            <select
              v-model="transferTargetId"
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Seleccionar destino...</option>
              <option v-for="acc in transferTargets" :key="acc.id" :value="acc.id">
                {{ acc.name }} ({{ formatMoney(acc.balance, acc.currency) }})
              </option>
            </select>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">
                Monto
              </label>
              <input
                v-model.number="transferAmount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0,00"
                class="tabular-nums w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">
                Nota
              </label>
              <input
                v-model="transferDesc"
                type="text"
                placeholder="Ej. Fondeo billetera"
                class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            :disabled="!transferSourceId || !transferTargetId || !transferAmount || store.busyAction"
            class="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            Transferir Fondos
          </button>
        </form>
      </section>
    </div>

    <ExchangeModal :open="exchangeOpen" @close="exchangeOpen = false" />
  </div>
</template>
