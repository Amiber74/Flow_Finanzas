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
    <div class="ff-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
      <div>
        <h2 class="text-base font-bold tracking-tight text-slate-50">
          Distribución Física del Dinero
        </h2>
        <p class="text-xs text-slate-400">
          Mantené tus saldos separados por banco, billetera, efectivo y ahorro en ARS o USD.
        </p>
      </div>
      <button
        type="button"
        class="ff-btn-usd inline-flex items-center gap-2 px-4 py-2 text-xs"
        @click="exchangeOpen = true"
      >
        <AppIcon name="exchange" :size="16" />
        Cambio de Divisa (ARS ↔ USD)
      </button>
    </div>

    <!-- Cuentas ARS & USD -->
    <div class="grid gap-5 lg:grid-cols-2">
      <!-- Pesos -->
      <section class="ff-hero-ars p-5">
        <div class="mb-3 flex items-center justify-between">
          <h3 class="text-sm font-bold text-emerald-400">
            Cuentas en Pesos (ARS)
          </h3>
          <span class="tabular-nums text-sm font-extrabold text-slate-50">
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
          class="rounded-xl border border-dashed border-white/15 p-5 text-center text-xs text-slate-400"
        >
          No hay cuentas en ARS todavía.
        </div>

        <ul v-else class="space-y-2.5">
          <li
            v-for="acc in arsAccounts"
            :key="acc.id"
            class="ff-card-subtle flex items-center justify-between gap-3 px-3.5 py-3"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="truncate text-sm font-bold text-slate-100">{{ acc.name }}</p>
                <span
                  class="rounded px-1.5 py-0.5 text-[10px] font-bold"
                  :class="
                    acc.type === 'SAVINGS'
                      ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                      : 'border border-white/10 bg-white/10 text-slate-300'
                  "
                >
                  {{ accountTypeLabel(acc.type) }}
                </span>
              </div>
              <p v-if="acc.maskedIdentifier" class="text-xs text-slate-400">
                ID: {{ acc.maskedIdentifier }}
              </p>
            </div>
            <div class="flex items-center gap-2">
              <span class="tabular-nums text-sm font-extrabold text-slate-50">
                {{ formatMoney(acc.balance, 'ARS') }}
              </span>
              <button
                type="button"
                class="rounded-lg p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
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
      <section class="ff-hero-usd p-5">
        <div class="mb-3 flex items-center justify-between">
          <h3 class="text-sm font-bold text-sky-400">
            Cuentas en Dólares (USD)
          </h3>
          <span class="tabular-nums text-sm font-extrabold text-sky-300">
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
          class="rounded-xl border border-dashed border-white/15 p-5 text-center text-xs text-slate-400"
        >
          No hay cuentas en USD todavía.
        </div>

        <ul v-else class="space-y-2.5">
          <li
            v-for="acc in usdAccounts"
            :key="acc.id"
            class="ff-card-subtle flex items-center justify-between gap-3 px-3.5 py-3"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="truncate text-sm font-bold text-slate-100">{{ acc.name }}</p>
                <span
                  class="rounded px-1.5 py-0.5 text-[10px] font-bold"
                  :class="
                    acc.type === 'SAVINGS'
                      ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                      : 'border border-sky-500/30 bg-sky-500/15 text-sky-300'
                  "
                >
                  {{ accountTypeLabel(acc.type) }}
                </span>
              </div>
              <p v-if="acc.maskedIdentifier" class="text-xs text-slate-400">
                ID: {{ acc.maskedIdentifier }}
              </p>
            </div>
            <div class="flex items-center gap-2">
              <span class="tabular-nums text-sm font-extrabold text-sky-300">
                {{ formatMoney(acc.balance, 'USD') }}
              </span>
              <button
                type="button"
                class="rounded-lg p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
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
      <section class="ff-card p-5">
        <h3 class="mb-3 text-base font-bold tracking-tight text-slate-50">
          Nueva Cuenta / Billetera
        </h3>
        <form class="space-y-3" @submit.prevent="submitAccount">
          <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Nombre
              </label>
              <input
                v-model="name"
                type="text"
                required
                placeholder="Ej. Banco Principal / Mercado Pago"
                class="ff-input"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Tipo
              </label>
              <select v-model="type" class="ff-input">
                <option value="BANK">Banco</option>
                <option value="VIRTUAL_WALLET">Billetera Virtual</option>
                <option value="CASH">Efectivo</option>
                <option value="SAVINGS">Ahorro / Inversión</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Moneda
              </label>
              <select v-model="currency" class="ff-input">
                <option value="ARS">ARS (Pesos)</option>
                <option value="USD">USD (Dólares)</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Saldo inicial
              </label>
              <input
                v-model.number="balance"
                type="number"
                step="0.01"
                min="0"
                class="ff-input tabular-nums font-bold"
              />
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-300">
              CBU / CVU / Alias (opcional, cifrado en reposo)
            </label>
            <div class="relative">
              <input
                v-model="identifier"
                :type="showIdentifier ? 'text' : 'password'"
                autocomplete="off"
                placeholder="Se guarda encriptado con AES-256-GCM"
                class="ff-input pr-10"
              />
              <button
                type="button"
                class="absolute top-2.5 right-3 text-slate-400 hover:text-slate-200"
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
            class="ff-btn-primary w-full py-2.5 text-sm"
          >
            Crear Cuenta
          </button>
        </form>
      </section>

      <section class="ff-card p-5">
        <h3 class="mb-3 text-base font-bold tracking-tight text-slate-50">
          Transferencia Interna (Misma Moneda)
        </h3>
        <form class="space-y-3" @submit.prevent="submitTransfer">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-300">
              Desde cuenta
            </label>
            <select v-model="transferSourceId" class="ff-input">
              <option value="">Seleccionar origen...</option>
              <option v-for="acc in store.accounts" :key="acc.id" :value="acc.id">
                {{ acc.name }} ({{ acc.currency }} · {{ formatMoney(acc.balance, acc.currency) }})
              </option>
            </select>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-300">
              Hacia cuenta
            </label>
            <select v-model="transferTargetId" class="ff-input">
              <option value="">Seleccionar destino...</option>
              <option v-for="acc in transferTargets" :key="acc.id" :value="acc.id">
                {{ acc.name }} ({{ formatMoney(acc.balance, acc.currency) }})
              </option>
            </select>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Monto
              </label>
              <input
                v-model.number="transferAmount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0,00"
                class="ff-input tabular-nums font-bold"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-300">
                Nota
              </label>
              <input
                v-model="transferDesc"
                type="text"
                placeholder="Ej. Fondeo billetera"
                class="ff-input"
              />
            </div>
          </div>

          <button
            type="submit"
            :disabled="!transferSourceId || !transferTargetId || !transferAmount || store.busyAction"
            class="w-full rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-white/15 disabled:opacity-50"
          >
            Transferir Fondos
          </button>
        </form>
      </section>
    </div>

    <ExchangeModal :open="exchangeOpen" @close="exchangeOpen = false" />
  </div>
</template>
