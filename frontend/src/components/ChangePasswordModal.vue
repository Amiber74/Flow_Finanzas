<script setup lang="ts">
import { ref, watch } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore } from '@/stores/finance.store';

const auth = useAuthStore();
const financeStore = useFinanceStore();

const currentPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');

const showCurrent = ref(false);
const showNew = ref(false);
const showConfirm = ref(false);
const saving = ref(false);
const localError = ref<string | null>(null);

watch(
  () => auth.changePasswordModalOpen,
  (isOpen) => {
    if (isOpen) {
      currentPassword.value = '';
      newPassword.value = '';
      confirmPassword.value = '';
      showCurrent.value = false;
      showNew.value = false;
      showConfirm.value = false;
      localError.value = null;
    }
  },
);

async function submit(): Promise<void> {
  localError.value = null;
  if (newPassword.value.length < 8) {
    localError.value = 'La nueva contraseña debe tener al menos 8 caracteres.';
    return;
  }
  if (newPassword.value !== confirmPassword.value) {
    localError.value = 'Las contraseñas nuevas no coinciden.';
    return;
  }
  if (newPassword.value === currentPassword.value) {
    localError.value = 'La nueva contraseña debe ser distinta a la actual.';
    return;
  }

  saving.value = true;
  try {
    await auth.changePassword(currentPassword.value, newPassword.value);
    financeStore.notify(
      'success',
      'Contraseña actualizada. Tus sesiones previas fueron revocadas.',
    );
  } catch (err) {
    localError.value =
      err instanceof Error
        ? err.message
        : 'No se pudo actualizar la contraseña.';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="auth.changePasswordModalOpen"
      class="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      @click.self="auth.changePasswordModalOpen = false"
    >
      <div
        class="ff-modal-panel pb-safe w-full max-w-md rounded-t-3xl p-5 sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-title"
      >
        <div class="mb-4 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <h2
              id="change-password-title"
              class="text-lg font-bold tracking-tight text-slate-50"
            >
              Cambiar contraseña
            </h2>
            <p class="truncate text-xs text-slate-400">
              Usuario conectado: <strong>{{ auth.user?.username }}</strong>
            </p>
          </div>
          <button
            type="button"
            class="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-200"
            aria-label="Cerrar"
            @click="auth.changePasswordModalOpen = false"
          >
            <AppIcon name="close" :size="20" />
          </button>
        </div>

        <form class="space-y-3.5" @submit.prevent="submit">
          <div>
            <label
              for="cp-current"
              class="mb-1 block text-xs font-semibold text-slate-300"
            >
              Contraseña actual
            </label>
            <div class="relative">
              <input
                id="cp-current"
                v-model="currentPassword"
                :type="showCurrent ? 'text' : 'password'"
                required
                autocomplete="current-password"
                class="ff-input pr-10"
              />
              <button
                type="button"
                class="absolute top-2.5 right-3 text-slate-400 hover:text-slate-200"
                aria-label="Mostrar u ocultar contraseña actual"
                @click="showCurrent = !showCurrent"
              >
                <AppIcon :name="showCurrent ? 'eye-off' : 'eye'" :size="16" />
              </button>
            </div>
          </div>

          <div>
            <label
              for="cp-new"
              class="mb-1 block text-xs font-semibold text-slate-300"
            >
              Nueva contraseña (mín. 8 caracteres)
            </label>
            <div class="relative">
              <input
                id="cp-new"
                v-model="newPassword"
                :type="showNew ? 'text' : 'password'"
                required
                minlength="8"
                maxlength="128"
                autocomplete="new-password"
                class="ff-input pr-10"
              />
              <button
                type="button"
                class="absolute top-2.5 right-3 text-slate-400 hover:text-slate-200"
                aria-label="Mostrar u ocultar nueva contraseña"
                @click="showNew = !showNew"
              >
                <AppIcon :name="showNew ? 'eye-off' : 'eye'" :size="16" />
              </button>
            </div>
          </div>

          <div>
            <label
              for="cp-confirm"
              class="mb-1 block text-xs font-semibold text-slate-300"
            >
              Confirmar nueva contraseña
            </label>
            <div class="relative">
              <input
                id="cp-confirm"
                v-model="confirmPassword"
                :type="showConfirm ? 'text' : 'password'"
                required
                minlength="8"
                maxlength="128"
                autocomplete="new-password"
                class="ff-input pr-10"
              />
              <button
                type="button"
                class="absolute top-2.5 right-3 text-slate-400 hover:text-slate-200"
                aria-label="Mostrar u ocultar confirmación"
                @click="showConfirm = !showConfirm"
              >
                <AppIcon :name="showConfirm ? 'eye-off' : 'eye'" :size="16" />
              </button>
            </div>
          </div>

          <div
            v-if="localError"
            role="alert"
            class="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200"
          >
            {{ localError }}
          </div>

          <button
            type="submit"
            :disabled="saving || !currentPassword || !newPassword || !confirmPassword"
            class="ff-btn-primary w-full gap-2 py-2.5 text-sm"
          >
            <AppIcon name="check" :size="16" />
            {{ saving ? 'Guardando...' : 'Actualizar Contraseña' }}
          </button>
        </form>
      </div>
    </div>
  </Teleport>
</template>
