<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router';
import AppIcon from '@/components/AppIcon.vue';
import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore } from '@/stores/finance.store';
import { formatPeriodLabel } from '@/utils/format';

const route = useRoute();
const store = useFinanceStore();
const auth = useAuthStore();

const navItems = [
  { to: '/', name: 'home', label: 'Inicio', icon: 'home' as const },
  { to: '/tarjetas', name: 'cards', label: 'Tarjetas', icon: 'card' as const },
  { to: '/cuentas', name: 'accounts', label: 'Cuentas', icon: 'wallet' as const },
  { to: '/plan', name: 'plan', label: 'Plan', icon: 'calendar' as const },
  { to: '/asesor', name: 'advisor', label: 'Asesor', icon: 'sparkles' as const },
];

const appName = import.meta.env.VITE_APP_NAME || 'Finanzas Flow';
</script>

<template>
  <div class="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] md:flex">
    <!-- Desktop Sidebar -->
    <aside
      class="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-[var(--color-border)] md:bg-[var(--color-surface)]"
    >
      <div class="flex items-center gap-3 border-b border-[var(--color-border)] px-5 py-4">
        <div
          class="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary)] font-extrabold text-[var(--color-primary-fg)] shadow-sm shadow-emerald-500/20"
        >
          FF
        </div>
        <div>
          <p class="text-base font-bold leading-tight text-slate-50">{{ appName }}</p>
          <p class="text-xs text-[var(--color-text-muted)]">Pay Yourself First</p>
        </div>
      </div>

      <div class="px-4 pt-4">
        <button
          type="button"
          class="ff-btn-primary flex w-full items-center justify-center gap-2 px-4 py-3 text-sm shadow-sm shadow-emerald-500/20"
          @click="store.quickExpenseModalOpen = true"
        >
          <AppIcon name="plus" :size="18" />
          Registrar Gasto Rápido
        </button>
      </div>

      <nav class="flex-1 space-y-1 px-3 py-4" aria-label="Navegación principal">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition"
          :class="
            route.path === item.to
              ? 'bg-emerald-500/15 font-semibold text-emerald-400 ring-1 ring-emerald-500/25'
              : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
          "
        >
          <AppIcon :name="item.icon" :size="19" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="space-y-3 border-t border-[var(--color-border)] p-4 text-xs text-slate-400">
        <div class="flex items-center justify-between">
          <span>Ciclo actual</span>
          <span
            v-if="store.activeCycle"
            class="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-emerald-300 ring-1 ring-emerald-500/30"
          >
            {{ formatPeriodLabel(store.activeCycle.period) }}
          </span>
          <span
            v-else
            class="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-300 ring-1 ring-amber-500/30"
          >
            Sin abrir
          </span>
        </div>

        <div
          v-if="auth.user"
          class="flex items-center justify-between gap-2 border-t border-white/10 pt-3"
        >
          <span class="truncate font-semibold text-slate-200">
            {{ auth.user.username }}
          </span>
          <div class="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#172033] text-slate-300 transition hover:bg-[#1e293b] hover:text-white"
              title="Cambiar contraseña"
              aria-label="Cambiar contraseña"
              @click="auth.changePasswordModalOpen = true"
            >
              <AppIcon name="lock" :size="14" />
            </button>
            <button
              type="button"
              class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#172033] text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-200"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              @click="auth.logout()"
            >
              <AppIcon name="logout" :size="14" />
            </button>
          </div>
        </div>
      </div>
    </aside>

    <!-- Main Column -->
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- Top Bar -->
      <header
        class="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[#0f172a]/90 px-4 py-3 backdrop-blur md:px-6"
      >
        <div class="flex items-center gap-2.5 md:hidden">
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-primary)] text-xs font-extrabold text-[var(--color-primary-fg)]"
          >
            FF
          </div>
          <div>
            <p class="text-sm font-bold leading-tight text-slate-50">{{ appName }}</p>
            <p class="text-[11px] text-slate-400">
              {{
                store.activeCycle
                  ? formatPeriodLabel(store.activeCycle.period)
                  : 'Sin ciclo activo'
              }}
            </p>
          </div>
        </div>

        <div class="hidden md:block">
          <h1 class="text-base font-semibold text-slate-100">
            {{
              route.path === '/'
                ? 'Panel Proactivo del Ciclo'
                : route.path === '/tarjetas'
                  ? 'Tarjetas de Crédito y Proyección Futura'
                  : route.path === '/cuentas'
                    ? 'Cuentas, Billeteras y Cambio de Divisa'
                    : route.path === '/asesor'
                      ? 'Asesor Financiero Personal'
                      : 'Planificación, Gastos Fijos y Categorías'
            }}
          </h1>
        </div>

        <div class="flex items-center gap-2">
          <div
            class="inline-flex rounded-xl border border-white/10 bg-[#0d1424] p-0.5 text-xs font-semibold"
            role="group"
            aria-label="Filtro de moneda"
          >
            <button
              v-for="opt in (['ALL', 'ARS', 'USD'] as const)"
              :key="opt"
              type="button"
              class="rounded-lg px-2.5 py-1 transition"
              :class="
                store.currencyFilter === opt
                  ? 'bg-[#1e293b] text-slate-50 shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              "
              @click="store.currencyFilter = opt"
            >
              {{ opt === 'ALL' ? 'Ambas' : opt }}
            </button>
          </div>

          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#172033] text-slate-300 transition hover:bg-[#1e293b] hover:text-white"
            title="Actualizar datos"
            aria-label="Actualizar datos"
            @click="store.refreshDashboard()"
          >
            <AppIcon
              name="refresh"
              :size="16"
              :class="{ 'animate-spin': store.loadingDashboard }"
            />
          </button>

          <RouterLink
            to="/asesor"
            class="inline-flex h-8 w-8 items-center justify-center rounded-xl border transition md:hidden"
            :class="
              route.path === '/asesor'
                ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
            "
            title="Asesor Financiero"
            aria-label="Asesor Financiero"
          >
            <AppIcon name="sparkles" :size="15" />
          </RouterLink>

          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#172033] text-slate-300 transition hover:bg-[#1e293b] hover:text-white md:hidden"
            title="Cambiar contraseña"
            aria-label="Cambiar contraseña"
            @click="auth.changePasswordModalOpen = true"
          >
            <AppIcon name="lock" :size="15" />
          </button>

          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#172033] text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-200 md:hidden"
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            @click="auth.logout()"
          >
            <AppIcon name="logout" :size="15" />
          </button>
        </div>
      </header>

      <!-- Banner de cambio obligatorio de contraseña temporal -->
      <div
        v-if="auth.user?.mustChangePassword"
        class="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 md:px-6"
      >
        <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <p class="flex items-center gap-2">
            <AppIcon name="alert" :size="15" class="shrink-0 text-amber-400" />
            <span>
              Estás usando la contraseña temporal inicial de <strong>{{ auth.user.username }}</strong>. Cambiala ahora para proteger tu cuenta.
            </span>
          </p>
          <button
            type="button"
            class="rounded-lg border border-amber-400/40 bg-amber-400/20 px-3 py-1 font-semibold text-amber-100 hover:bg-amber-400/30"
            @click="auth.changePasswordModalOpen = true"
          >
            Cambiar contraseña
          </button>
        </div>
      </div>

      <!-- Content -->
      <main class="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-24 md:px-6 md:py-6">
        <slot />
      </main>
    </div>

    <!-- Mobile Bottom Navigation -->
    <nav
      class="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[#111827]/95 backdrop-blur md:hidden"
      aria-label="Navegación móvil"
    >
      <div class="mx-auto grid max-w-md grid-cols-5 items-center px-2 pt-1.5">
        <RouterLink
          to="/"
          class="flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium"
          :class="
            route.path === '/'
              ? 'font-semibold text-emerald-400'
              : 'text-slate-400'
          "
        >
          <AppIcon name="home" :size="20" />
          <span>Inicio</span>
        </RouterLink>

        <RouterLink
          to="/tarjetas"
          class="flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium"
          :class="
            route.path === '/tarjetas'
              ? 'font-semibold text-emerald-400'
              : 'text-slate-400'
          "
        >
          <AppIcon name="card" :size="20" />
          <span>Tarjetas</span>
        </RouterLink>

        <div class="flex justify-center">
          <button
            type="button"
            class="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-primary)] text-[var(--color-primary-fg)] shadow-lg shadow-emerald-500/30 ring-4 ring-[var(--color-bg)] transition active:scale-95"
            aria-label="Registrar gasto rápido"
            @click="store.quickExpenseModalOpen = true"
          >
            <AppIcon name="plus" :size="22" />
          </button>
        </div>

        <RouterLink
          to="/cuentas"
          class="flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium"
          :class="
            route.path === '/cuentas'
              ? 'font-semibold text-emerald-400'
              : 'text-slate-400'
          "
        >
          <AppIcon name="wallet" :size="20" />
          <span>Cuentas</span>
        </RouterLink>

        <RouterLink
          to="/plan"
          class="flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium"
          :class="
            route.path === '/plan'
              ? 'font-semibold text-emerald-400'
              : 'text-slate-400'
          "
        >
          <AppIcon name="calendar" :size="20" />
          <span>Plan</span>
        </RouterLink>
      </div>
    </nav>
  </div>
</template>
