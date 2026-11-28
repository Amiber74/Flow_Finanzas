<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import CategorySelector from '@/components/CategorySelector.vue';
import { financeService } from '@/services/finance.service';
import { useFinanceStore } from '@/stores/finance.store';
import type { Category, CategoryScope, Currency, SavingsRuleMode } from '@/types/finance';
import {
  formatMoney,
  formatPeriodLabel,
  formatShortDate,
  transactionTypeLabel,
} from '@/utils/format';

const store = useFinanceStore();

const activeTab = ref<
  'fixed' | 'savings' | 'categories' | 'transactions' | 'cycles'
>('fixed');

// Form Gasto Fijo
const recDesc = ref('');
const recCat = ref('Servicios');
const recCurrency = ref<Currency>('ARS');
const recAmount = ref<number | null>(null);
const recDueDay = ref(10);

// Form Regla de Ahorro
const ruleName = ref('');
const ruleCurrency = ref<Currency>('ARS');
const ruleMode = ref<SavingsRuleMode>('PERCENTAGE');
const ruleValue = ref<number>(20);
const ruleSourceId = ref('');
const ruleTargetId = ref('');

// Form Categorías
const catName = ref('');
const catScope = ref<CategoryScope>('EXPENSE');
const catColor = ref('teal');
const editingCatId = ref<string | null>(null);
const editingCatName = ref('');

onMounted(async () => {
  await store.loadPlanData();
});

const selectedSavingsTarget = computed(
  () => store.savingsAccounts.find((a) => a.id === ruleTargetId.value) ?? null,
);

const isCrossCurrencyRule = computed(
  () =>
    Boolean(selectedSavingsTarget.value) &&
    selectedSavingsTarget.value!.currency !== ruleCurrency.value,
);

const operatingSources = computed(() =>
  store.operatingAccounts.filter((a) => a.currency === ruleCurrency.value),
);

function getAccountName(id: string): string {
  return store.accounts.find((a) => a.id === id)?.name ?? 'Ahorro';
}

async function createRecurring(): Promise<void> {
  if (!recDesc.value.trim() || !recAmount.value) return;
  const res = await store.runAction(
    () =>
      financeService.createRecurringExpense({
        description: recDesc.value.trim(),
        category: recCat.value.trim() || 'Servicios',
        currency: recCurrency.value,
        estimatedAmount: recAmount.value!,
        dueDay: recDueDay.value,
      }),
    'Plantilla de gasto fijo agregada.',
  );
  if (res) {
    recDesc.value = '';
    recAmount.value = null;
    await store.loadPlanData();
  }
}

async function archiveRecurring(id: string): Promise<void> {
  await store.runAction(
    () => financeService.archiveRecurringExpense(id),
    'Plantilla desactivada.',
  );
  await store.loadPlanData();
}

async function syncToOpenCycle(): Promise<void> {
  if (!store.activeCycle) return;
  await store.runAction(
    () => financeService.syncCycleObligations(store.activeCycle!.id),
    'Nuevos gastos fijos sincronizados al ciclo activo sin duplicados.',
  );
}

async function createRule(): Promise<void> {
  if (!ruleName.value.trim() || !ruleTargetId.value || !ruleValue.value) return;
  const res = await store.runAction(
    () =>
      financeService.createSavingsRule({
        name: ruleName.value.trim(),
        currency: ruleCurrency.value,
        mode: ruleMode.value,
        value: ruleValue.value,
        sourceAccountId: ruleSourceId.value || null,
        targetSavingsAccountId: ruleTargetId.value,
      }),
    'Regla de ahorro creada.',
  );
  if (res) {
    ruleName.value = '';
    await store.loadPlanData();
  }
}

async function archiveRule(id: string): Promise<void> {
  await store.runAction(
    () => financeService.archiveSavingsRule(id),
    'Regla de ahorro desactivada.',
  );
  await store.loadPlanData();
}

async function createCategory(): Promise<void> {
  if (!catName.value.trim()) return;
  const created = await store.createCategoryQuick({
    name: catName.value.trim(),
    scope: catScope.value,
    color: catColor.value,
  });
  if (created) {
    catName.value = '';
  }
}

function startEditCategory(cat: Category): void {
  editingCatId.value = cat.id;
  editingCatName.value = cat.name;
}

async function saveCategoryEdit(cat: Category): Promise<void> {
  if (!editingCatName.value.trim()) return;
  await store.runAction(
    () =>
      financeService.updateCategory(cat.id, {
        name: editingCatName.value.trim(),
      }),
    `Categoría actualizada a "${editingCatName.value.trim()}".`,
  );
  editingCatId.value = null;
}

async function archiveCategory(cat: Category): Promise<void> {
  await store.runAction(
    () => financeService.archiveCategory(cat.id),
    `Categoría "${cat.name}" archivada.`,
  );
}

async function revertTx(id: string): Promise<void> {
  await store.runAction(
    () => financeService.revertTransaction(id),
    'Movimiento revertido.',
  );
  await store.loadPlanData();
}
</script>

<template>
  <div class="space-y-5">
    <!-- Tabs -->
    <div class="flex flex-wrap gap-2 rounded-2xl border border-[var(--color-border)] bg-white p-2 shadow-xs">
      <button
        v-for="tab in [
          { id: 'fixed', label: 'Gastos Fijos' },
          { id: 'savings', label: 'Reglas de Ahorro' },
          { id: 'categories', label: 'Categorías' },
          { id: 'transactions', label: 'Movimientos' },
          { id: 'cycles', label: 'Historial de Ciclos' },
        ] as const"
        :key="tab.id"
        type="button"
        class="rounded-xl px-3.5 py-2 text-xs font-semibold transition"
        :class="
          activeTab === tab.id
            ? 'bg-[var(--color-primary)] text-white'
            : 'text-slate-600 hover:bg-slate-100'
        "
        @click="activeTab = tab.id"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- TAB 1: Gastos Fijos -->
    <div v-if="activeTab === 'fixed'" class="grid gap-5 lg:grid-cols-12">
      <section class="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-xs lg:col-span-5">
        <h2 class="text-base font-bold text-slate-900">Nueva Plantilla Fija</h2>
        <p class="text-xs text-slate-500">
          Se clona automáticamente como pendiente al cobrar el sueldo cada mes.
        </p>

        <form class="mt-4 space-y-3" @submit.prevent="createRecurring">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600">Descripción</label>
            <input
              v-model="recDesc"
              type="text"
              required
              placeholder="Ej. Alquiler / Internet / Gimnasio"
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <CategorySelector
              v-model="recCat"
              scope="EXPENSE"
              variant="select"
              label="Categoría"
            />
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">Moneda</label>
              <select
                v-model="recCurrency"
                class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="ARS">ARS</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">Monto estimado</label>
              <input
                v-model.number="recAmount"
                type="number"
                step="0.01"
                min="0.01"
                required
                class="tabular-nums w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">Día de vencimiento</label>
              <input
                v-model.number="recDueDay"
                type="number"
                min="1"
                max="31"
                required
                class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            :disabled="store.busyAction"
            class="w-full rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
          >
            Guardar Plantilla
          </button>
        </form>
      </section>

      <section class="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-xs lg:col-span-7">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-base font-bold text-slate-900">Plantillas Activas</h2>
          <button
            v-if="store.activeCycle"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            @click="syncToOpenCycle"
          >
            <AppIcon name="refresh" :size="14" />
            Sincronizar al ciclo abierto
          </button>
        </div>

        <div
          v-if="store.recurringExpenses.length === 0"
          class="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500"
        >
          No hay gastos fijos configurados todavía.
        </div>

        <ul v-else class="divide-y divide-slate-100">
          <li
            v-for="item in store.recurringExpenses"
            :key="item.id"
            class="flex items-center justify-between gap-3 py-2.5 text-sm"
          >
            <div>
              <p class="font-semibold text-slate-900">{{ item.description }}</p>
              <p class="text-xs text-slate-500">
                Vence día {{ item.dueDay }} · {{ item.category }}
              </p>
            </div>
            <div class="flex items-center gap-2.5">
              <span class="tabular-nums font-bold text-slate-900">
                {{ formatMoney(item.estimatedAmount, item.currency) }}
              </span>
              <button
                type="button"
                class="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                @click="archiveRecurring(item.id)"
              >
                <AppIcon name="trash" :size="15" />
              </button>
            </div>
          </li>
        </ul>
      </section>
    </div>

    <!-- TAB 2: Reglas de Ahorro -->
    <div v-else-if="activeTab === 'savings'" class="grid gap-5 lg:grid-cols-12">
      <section class="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-xs lg:col-span-5">
        <h2 class="text-base font-bold text-slate-900">Nueva Regla de Ahorro</h2>
        <p class="text-xs text-slate-500">
          Podés definir el monto en ARS y elegir una cuenta destino en USD para dolarizar mes a mes.
        </p>

        <form class="mt-4 space-y-3" @submit.prevent="createRule">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600">Nombre de meta</label>
            <input
              v-model="ruleName"
              type="text"
              required
              placeholder="Ej. Inversiones USD / Fondo Emergencia"
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">Moneda aporte</label>
              <select
                v-model="ruleCurrency"
                class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="ARS">ARS</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">Modo</label>
              <select
                v-model="ruleMode"
                class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="PERCENTAGE">% Sueldo</option>
                <option value="FIXED">Monto Fijo</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">
                {{ ruleMode === 'PERCENTAGE' ? '%' : 'Monto' }}
              </label>
              <input
                v-model.number="ruleValue"
                type="number"
                step="0.01"
                min="0.01"
                :max="ruleMode === 'PERCENTAGE' ? 100 : undefined"
                required
                class="tabular-nums w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
              />
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600">
              Cuenta Ahorro / Inversión destino (SAVINGS)
            </label>
            <select
              v-model="ruleTargetId"
              required
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Seleccionar cuenta SAVINGS...</option>
              <option
                v-for="acc in store.savingsAccounts"
                :key="acc.id"
                :value="acc.id"
              >
                {{ acc.name }} ({{ acc.currency }} · {{ formatMoney(acc.balance, acc.currency) }})
              </option>
            </select>
            <p
              v-if="isCrossCurrencyRule && selectedSavingsTarget"
              class="mt-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-medium text-blue-800"
            >
              Regla con dolarización ({{ ruleCurrency }} → {{ selectedSavingsTarget.currency }}): al separar el ahorro ingresarás el tipo de cambio o USD acreditados.
            </p>
            <p v-if="store.savingsAccounts.length === 0" class="mt-1 text-xs text-amber-800">
              Primero creá una cuenta de tipo Ahorro / Inversión en la pestaña Cuentas.
            </p>
          </div>

          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600">
              Cuenta origen sugerida ({{ ruleCurrency }}, opcional)
            </label>
            <select
              v-model="ruleSourceId"
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Usar cuenta sueldo del ciclo</option>
              <option v-for="acc in operatingSources" :key="acc.id" :value="acc.id">
                {{ acc.name }}
              </option>
            </select>
          </div>

          <button
            type="submit"
            :disabled="!ruleTargetId || store.busyAction"
            class="w-full rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
          >
            Guardar Regla de Ahorro
          </button>
        </form>
      </section>

      <section class="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-xs lg:col-span-7">
        <h2 class="mb-3 text-base font-bold text-slate-900">Reglas Configuradas</h2>
        <div
          v-if="store.savingsRules.length === 0"
          class="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500"
        >
          No hay reglas de ahorro configuradas todavía.
        </div>
        <ul v-else class="divide-y divide-slate-100">
          <li
            v-for="r in store.savingsRules"
            :key="r.id"
            class="flex items-center justify-between gap-3 py-2.5 text-sm"
          >
            <div>
              <div class="flex flex-wrap items-center gap-1.5">
                <p class="font-semibold text-slate-900">{{ r.name }}</p>
                <span
                  v-if="r.targetCurrency !== r.currency"
                  class="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800"
                >
                  {{ r.currency }} → {{ r.targetCurrency }}
                </span>
              </div>
              <p class="text-xs text-slate-500">
                {{
                  r.mode === 'PERCENTAGE'
                    ? `${r.value}% del sueldo (${r.currency})`
                    : formatMoney(r.value, r.currency)
                }}
                · Destino: {{ getAccountName(r.targetSavingsAccountId) }}
              </p>
            </div>
            <button
              type="button"
              class="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
              @click="archiveRule(r.id)"
            >
              <AppIcon name="trash" :size="15" />
            </button>
          </li>
        </ul>
      </section>
    </div>

    <!-- TAB 3: Categorías -->
    <div v-else-if="activeTab === 'categories'" class="grid gap-5 lg:grid-cols-12">
      <section class="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-xs lg:col-span-5">
        <h2 class="text-base font-bold text-slate-900">Nueva Categoría</h2>
        <p class="text-xs text-slate-500">
          Dejá tus categorías listas para usar con un toque en gastos diarios, fijos, tarjetas e ingresos.
        </p>

        <form class="mt-4 space-y-3" @submit.prevent="createCategory">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-600">Nombre</label>
            <input
              v-model="catName"
              type="text"
              maxlength="60"
              required
              placeholder="Ej. Mascotas, Inversiones, Gimnasio"
              class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">Uso</label>
              <select
                v-model="catScope"
                class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="EXPENSE">Gastos</option>
                <option value="INCOME">Ingresos</option>
                <option value="BOTH">Ambos</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600">Color</label>
              <select
                v-model="catColor"
                class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="teal">Teal</option>
                <option value="blue">Azul</option>
                <option value="emerald">Verde</option>
                <option value="amber">Ámbar</option>
                <option value="rose">Rosa</option>
                <option value="violet">Violeta</option>
                <option value="slate">Gris</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            :disabled="!catName.trim() || store.busyAction"
            class="w-full rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
          >
            Crear Categoría
          </button>
        </form>
      </section>

      <section class="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-xs lg:col-span-7">
        <h2 class="mb-3 text-base font-bold text-slate-900">
          Categorías Activas ({{ store.categories.length }})
        </h2>

        <div class="space-y-4">
          <div>
            <h3 class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              Gastos y Obligaciones
            </h3>
            <ul class="divide-y divide-slate-100 rounded-xl border border-slate-200">
              <li
                v-for="cat in store.expenseCategories"
                :key="cat.id"
                class="flex items-center justify-between gap-2 px-3.5 py-2 text-sm"
              >
                <div class="flex min-w-0 flex-1 items-center gap-2">
                  <template v-if="editingCatId === cat.id">
                    <input
                      v-model="editingCatName"
                      type="text"
                      maxlength="60"
                      class="w-full max-w-xs rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      @keydown.enter.prevent="saveCategoryEdit(cat)"
                    />
                    <button
                      type="button"
                      class="rounded bg-[var(--color-primary)] px-2 py-1 text-xs font-semibold text-white"
                      @click="saveCategoryEdit(cat)"
                    >
                      Guardar
                    </button>
                  </template>
                  <template v-else>
                    <span class="font-medium text-slate-900">{{ cat.name }}</span>
                    <span
                      v-if="cat.isDefault"
                      class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500"
                    >
                      Base
                    </span>
                  </template>
                </div>
                <div class="flex items-center gap-1.5">
                  <button
                    v-if="editingCatId !== cat.id"
                    type="button"
                    class="rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
                    @click="startEditCategory(cat)"
                  >
                    Renombrar
                  </button>
                  <button
                    type="button"
                    class="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                    title="Archivar categoría"
                    @click="archiveCategory(cat)"
                  >
                    <AppIcon name="trash" :size="15" />
                  </button>
                </div>
              </li>
            </ul>
          </div>

          <div>
            <h3 class="mb-2 text-xs font-bold uppercase tracking-wide text-emerald-700">
              Ingresos
            </h3>
            <ul class="divide-y divide-slate-100 rounded-xl border border-slate-200">
              <li
                v-for="cat in store.incomeCategories"
                :key="cat.id"
                class="flex items-center justify-between gap-2 px-3.5 py-2 text-sm"
              >
                <span class="font-medium text-slate-900">{{ cat.name }}</span>
                <button
                  type="button"
                  class="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                  title="Archivar categoría"
                  @click="archiveCategory(cat)"
                >
                  <AppIcon name="trash" :size="15" />
                </button>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>

    <!-- TAB 4: Movimientos -->
    <section
      v-else-if="activeTab === 'transactions'"
      class="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-xs"
    >
      <h2 class="mb-3 text-base font-bold text-slate-900">Libro de Movimientos</h2>
      <div
        v-if="store.transactions.length === 0"
        class="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500"
      >
        Sin movimientos registrados.
      </div>
      <ul v-else class="divide-y divide-slate-100">
        <li
          v-for="tx in store.transactions"
          :key="tx.id"
          class="flex items-center justify-between gap-3 py-2.5 text-sm"
        >
          <div class="min-w-0">
            <p class="truncate font-semibold text-slate-900">{{ tx.description }}</p>
            <p class="text-xs text-slate-500">
              {{ formatShortDate(tx.occurredAt) }} · {{ transactionTypeLabel(tx.type) }} · {{ tx.category }}
              <span v-if="tx.exchangeRate"> · TC {{ tx.exchangeRate }}</span>
            </p>
          </div>
          <div class="flex items-center gap-2">
            <span class="tabular-nums font-bold text-slate-900">
              {{ formatMoney(tx.amount, tx.currency) }}
            </span>
            <button
              v-if="
                store.activeCycle &&
                tx.payCycleId === store.activeCycle.id &&
                (tx.type === 'DAILY_EXPENSE' || tx.type === 'EXTRA_INCOME')
              "
              type="button"
              class="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
              @click="revertTx(tx.id)"
            >
              <AppIcon name="trash" :size="15" />
            </button>
          </div>
        </li>
      </ul>
    </section>

    <!-- TAB 5: Historial de Ciclos -->
    <section
      v-else
      class="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-xs"
    >
      <h2 class="mb-3 text-base font-bold text-slate-900">Ciclos de Sueldo</h2>
      <div
        v-if="store.cycles.length === 0"
        class="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500"
      >
        Todavía no registraste ciclos mensuales.
      </div>
      <div v-else class="space-y-3">
        <div
          v-for="c in store.cycles"
          :key="c.id"
          class="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="font-bold text-slate-900">
                {{ formatPeriodLabel(c.period) }}
              </p>
              <p class="text-xs text-slate-500">
                Inicio {{ formatShortDate(c.startDate) }}
                <span v-if="c.closedAt"> · Cerrado {{ formatShortDate(c.closedAt) }}</span>
              </p>
            </div>
            <span
              class="rounded-full px-2.5 py-0.5 text-xs font-bold"
              :class="
                c.status === 'OPEN'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-slate-700'
              "
            >
              {{ c.status === 'OPEN' ? 'Abierto' : c.closeAction === 'SWEEP_TO_SAVINGS' ? 'Cerrado (Ahorro)' : 'Cerrado (Rollover)' }}
            </span>
          </div>
          <div class="mt-2 grid grid-cols-2 gap-2 border-t border-slate-200/70 pt-2 text-xs text-slate-600 sm:grid-cols-4">
            <div>
              Sueldo ARS:
              <strong class="tabular-nums block text-slate-900">
                {{ formatMoney(c.salaryAmountArs, 'ARS') }}
              </strong>
            </div>
            <div>
              Sueldo USD:
              <strong class="tabular-nums block text-[var(--color-usd)]">
                {{ formatMoney(c.salaryAmountUsd, 'USD') }}
              </strong>
            </div>
            <div>
              Arrastre inicial ARS:
              <strong class="tabular-nums block text-slate-900">
                {{ formatMoney(c.initialRolloverArs, 'ARS') }}
              </strong>
            </div>
            <div v-if="c.status === 'CLOSED'">
              {{ c.closeAction === 'SWEEP_TO_SAVINGS' ? 'Enviado a Ahorro ARS:' : 'Rollover Cierre ARS:' }}
              <strong class="tabular-nums block text-slate-900">
                {{
                  formatMoney(
                    c.closeAction === 'SWEEP_TO_SAVINGS'
                      ? (c.sweptToSavingsArs ?? 0)
                      : (c.closingRolloverArs ?? 0),
                    'ARS',
                  )
                }}
              </strong>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
