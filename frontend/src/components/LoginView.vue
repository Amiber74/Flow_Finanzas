<script setup lang="ts">
import { ref } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore } from '@/stores/finance.store';

const auth = useAuthStore();
const financeStore = useFinanceStore();

const username = ref('');
const password = ref('');
const showPassword = ref(false);

const appName = import.meta.env.VITE_APP_NAME || 'Finanzas Flow';

async function submit(): Promise<void> {
  if (!username.value.trim() || !password.value || auth.loading) return;
  const ok = await auth.login(username.value.trim(), password.value);
  if (ok) {
    password.value = '';
    await financeStore.refreshDashboard();
  }
}
</script>

<template>
  <div
    class="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4 py-8 text-[var(--color-text)]"
  >
    <div class="ff-card w-full max-w-md p-6 sm:p-8">
      <div class="mb-6 flex items-center gap-3.5">
        <div
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)] font-extrabold text-[var(--color-primary-fg)] shadow-sm shadow-emerald-500/25"
        >
          FF
        </div>
        <div class="min-w-0">
          <h1 class="text-xl font-bold tracking-tight text-slate-50">
            {{ appName }}
          </h1>
          <p class="text-xs text-slate-400">
            Acceso privado · Pay Yourself First
          </p>
        </div>
      </div>

      <form class="space-y-4" @submit.prevent="submit">
        <div>
          <label
            for="login-username"
            class="mb-1 block text-xs font-semibold text-slate-300"
          >
            Usuario
          </label>
          <input
            id="login-username"
            v-model="username"
            type="text"
            required
            autocomplete="username"
            placeholder="admin"
            class="ff-input"
            autofocus
          />
        </div>

        <div>
          <label
            for="login-password"
            class="mb-1 block text-xs font-semibold text-slate-300"
          >
            Contraseña
          </label>
          <div class="relative">
            <input
              id="login-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              required
              autocomplete="current-password"
              placeholder="Ingresá tu contraseña"
              class="ff-input pr-10"
            />
            <button
              type="button"
              class="absolute top-2.5 right-3 text-slate-400 hover:text-slate-200"
              aria-label="Mostrar u ocultar contraseña"
              @click="showPassword = !showPassword"
            >
              <AppIcon :name="showPassword ? 'eye-off' : 'eye'" :size="16" />
            </button>
          </div>
        </div>

        <div
          v-if="auth.error"
          role="alert"
          class="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-200"
        >
          {{ auth.error }}
        </div>

        <button
          type="submit"
          :disabled="auth.loading || !username.trim() || !password"
          class="ff-btn-primary w-full gap-2 py-2.5 text-sm"
        >
          <AppIcon name="lock" :size="16" />
          {{ auth.loading ? 'Verificando...' : 'Ingresar' }}
        </button>

        <p class="text-center text-[11px] leading-relaxed text-slate-400">
          Si es el primer acceso tras inactividad, el servidor puede demorar unos segundos en responder.
        </p>
      </form>
    </div>
  </div>
</template>
