<script setup lang="ts">
import { computed, ref } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import { useFinanceStore } from '@/stores/finance.store';

const props = withDefaults(
  defineProps<{
    modelValue: string;
    scope: 'EXPENSE' | 'INCOME';
    variant?: 'chips' | 'select';
    label?: string;
  }>(),
  {
    variant: 'select',
    label: 'Categoría',
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const store = useFinanceStore();

const addingNew = ref(false);
const newName = ref('');
const savingNew = ref(false);

const options = computed(() =>
  props.scope === 'INCOME'
    ? store.incomeCategories
    : store.expenseCategories,
);

const hasCurrentInOptions = computed(() =>
  options.value.some(
    (c) => c.name.toLowerCase() === props.modelValue.trim().toLowerCase(),
  ),
);

async function createQuick(): Promise<void> {
  const clean = newName.value.trim();
  if (!clean || savingNew.value) return;
  savingNew.value = true;
  try {
    const created = await store.createCategoryQuick({
      name: clean,
      scope: props.scope,
      color: props.scope === 'INCOME' ? 'emerald' : 'teal',
    });
    if (created) {
      emit('update:modelValue', created.name);
      newName.value = '';
      addingNew.value = false;
    }
  } finally {
    savingNew.value = false;
  }
}
</script>

<template>
  <div>
    <div class="mb-1 flex items-center justify-between gap-2">
      <span class="block text-xs font-semibold text-slate-600">{{ label }}</span>
      <button
        type="button"
        class="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-primary)] hover:underline"
        @click="addingNew = !addingNew"
      >
        <AppIcon :name="addingNew ? 'close' : 'plus'" :size="12" />
        {{ addingNew ? 'Cancelar' : 'Nueva categoría' }}
      </button>
    </div>

    <div
      v-if="addingNew"
      class="mb-2 flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/50 p-1.5"
    >
      <input
        v-model="newName"
        type="text"
        maxlength="60"
        placeholder="Ej. Mascotas, Inversiones..."
        class="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[var(--color-primary)]"
        @keydown.enter.prevent="createQuick"
      />
      <button
        type="button"
        :disabled="!newName.trim() || savingNew"
        class="rounded-lg bg-[var(--color-primary)] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
        @click="createQuick"
      >
        {{ savingNew ? '...' : 'Crear' }}
      </button>
    </div>

    <div v-if="variant === 'chips'" class="flex flex-wrap gap-1.5">
      <button
        v-for="cat in options"
        :key="cat.id"
        type="button"
        class="rounded-full border px-3 py-1.5 text-xs font-medium transition"
        :class="
          modelValue.toLowerCase() === cat.name.toLowerCase()
            ? 'border-[var(--color-primary)] bg-teal-50 font-semibold text-[var(--color-primary)]'
            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
        "
        @click="emit('update:modelValue', cat.name)"
      >
        {{ cat.name }}
      </button>
    </div>

    <select
      v-else
      :value="modelValue"
      required
      class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
      @change="
        emit('update:modelValue', ($event.target as HTMLSelectElement).value)
      "
    >
      <option v-if="modelValue && !hasCurrentInOptions" :value="modelValue">
        {{ modelValue }}
      </option>
      <option v-for="cat in options" :key="cat.id" :value="cat.name">
        {{ cat.name }}
      </option>
    </select>
  </div>
</template>
