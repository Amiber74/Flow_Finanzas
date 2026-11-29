<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue';
import { useFinanceStore } from '@/stores/finance.store';

const store = useFinanceStore();
</script>

<template>
  <div
    class="pointer-events-none fixed top-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
    aria-live="polite"
  >
    <div
      v-for="toast in store.toasts"
      :key="toast.id"
      class="pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur transition-all"
      :class="{
        'border-emerald-500/40 bg-emerald-950/95 text-emerald-200':
          toast.kind === 'success',
        'border-rose-500/40 bg-rose-950/95 text-rose-200': toast.kind === 'error',
        'border-white/15 bg-slate-900/95 text-slate-100': toast.kind === 'info',
      }"
    >
      <AppIcon
        :name="toast.kind === 'error' ? 'alert' : 'check'"
        :size="18"
        class="mt-0.5 shrink-0"
      />
      <p class="flex-1 font-medium leading-snug">{{ toast.text }}</p>
      <button
        type="button"
        class="rounded p-0.5 opacity-75 hover:opacity-100"
        aria-label="Cerrar notificación"
        @click="store.dismissToast(toast.id)"
      >
        <AppIcon name="close" :size="16" />
      </button>
    </div>
  </div>
</template>
