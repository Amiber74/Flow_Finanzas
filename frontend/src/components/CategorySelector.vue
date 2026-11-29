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
    <div class="mb-1.5 flex items-center justify-between gap-2">
      <span class="block text-xs font-semibold text-slate-300">{{ label }}</span>
      <button
        type="button"
        class="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 hover:underline"
        @click="addingNew = !addingNew"
      >
        <AppIcon :name="addingNew ? 'close' : 'plus'" :size="12" />
        {{ addingNew ? 'Cancelar' : 'Nueva categoría' }}
      </button>
    </div>

    <div
      v-if="addingNew"
      class="mb-2 flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-1.5"
    >
      <input
        v-model="newName"
        type="text"
        maxlength="60"
        placeholder="Ej. Mascotas, Inversiones..."
        class="ff-input min-w-0 flex-1 px-2.5 py-1.5 text-xs"
        @keydown.enter.prevent="createQuick"
      />
      <button
        type="button"
        :disabled="!newName.trim() || savingNew"
        class="ff-btn-primary px-2.5 py-1.5 text-xs disabled:opacity-50"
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
            ? 'border-emerald-500/60 bg-emerald-500/15 font-semibold text-emerald-300'
            : 'border-white/10 bg-[#0d1424] text-slate-300 hover:border-white/20 hover:bg-[#172033]'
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
      class="ff-input w-full px-3 py-2 text-sm"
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
