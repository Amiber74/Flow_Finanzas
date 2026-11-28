<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router';
import AppIcon from '@/components/AppIcon.vue';
import { useFinanceStore } from '@/stores/finance.store';
import { formatPeriodLabel } from '@/utils/format';

const route = useRoute();
const store = useFinanceStore();

const navItems = [
  { to: '/', name: 'home', label: 'Inicio', icon: 'home' as const },
  { to: '/tarjetas', name: 'cards', label: 'Tarjetas', icon: 'card' as const },
  { to: '/cuentas', name: 'accounts', label: 'Cuentas', icon: 'wallet' as const },
  { to: '/plan', name: 'plan', label: 'Plan', icon: 'calendar' as const },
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
          class="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary)] text-white font-bold"
        >
          FF
        </div>
        <div>
          <p class="text-base font-bold leading-tight text-slate-900">{{ appName }}</p>
          <p class="text-xs text-[var(--color-text-muted)]">Pay Yourself First</p>
        </div>
      </div>

      <div class="px-4 pt-4">
        <button
          type="button"
          class="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--color-primary-hover)]"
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
              ? 'bg-teal-50 text-[var(--color-primary)] font-semibold'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          "
        >
          <AppIcon :name="item.icon" :size="19" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="border-t border-[var(--color-border)] p-4 text-xs text-slate-500">
        <div class="flex items-center justify-between">
          <span>Ciclo actual</span>
          <span
            v-if="store.activeCycle"
            class="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800"
          >
            {{ formatPeriodLabel(store.activeCycle.period) }}
          </span>
          <span v-else class="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
            Sin abrir
          </span>
        </div>
      </div>
    </aside>

    <!-- Main Column -->
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- Top Bar -->
      <header
        class="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 py-3 backdrop-blur md:px-6"
      >
        <div class="flex items-center gap-2.5 md:hidden">
          <div
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-primary)] text-xs font-bold text-white"
          >
            FF
          </div>
          <div>
            <p class="text-sm font-bold leading-tight text-slate-900">{{ appName }}</p>
            <p class="text-[11px] text-slate-500">
              {{
                store.activeCycle
                  ? formatPeriodLabel(store.activeCycle.period)
                  : 'Sin ciclo activo'
              }}
            </p>
          </div>
        </div>

        <div class="hidden md:block">
          <h1 class="text-base font-semibold text-slate-900">
            {{
              route.path === '/'
                ? 'Panel Proactivo del Ciclo'
                : route.path === '/tarjetas'
                  ? 'Tarjetas de Crédito y Proyección Futura'
                  : route.path === '/cuentas'
                    ? 'Cuentas, Billeteras y Cambio de Divisa'
                    : 'Planificación, Gastos Fijos y Movimientos'
            }}
          </h1>
        </div>

        <div class="flex items-center gap-2">
          <div
            class="inline-flex rounded-lg border border-[var(--color-border)] bg-slate-50 p-0.5 text-xs font-semibold"
            role="group"
            aria-label="Filtro de moneda"
          >
            <button
              v-for="opt in (['ALL', 'ARS', 'USD'] as const)"
              :key="opt"
              type="button"
              class="rounded-md px-2.5 py-1 transition"
              :class="
                store.currencyFilter === opt
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              "
              @click="store.currencyFilter = opt"
            >
              {{ opt === 'ALL' ? 'Ambas' : opt }}
            </button>
          </div>

          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] bg-white text-slate-600 transition hover:bg-slate-50"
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
        </div>
      </header>

      <!-- Content -->
      <main class="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-24 md:px-6 md:py-6">
        <slot />
      </main>
    </div>

    <!-- Mobile Bottom Navigation -->
    <nav
      class="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur md:hidden"
      aria-label="Navegación móvil"
    >
      <div class="mx-auto grid max-w-md grid-cols-5 items-center px-2 pt-1.5">
        <RouterLink
          to="/"
          class="flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium"
          :class="
            route.path === '/'
              ? 'text-[var(--color-primary)] font-semibold'
              : 'text-slate-500'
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
              ? 'text-[var(--color-primary)] font-semibold'
              : 'text-slate-500'
          "
        >
          <AppIcon name="card" :size="20" />
          <span>Tarjetas</span>
        </RouterLink>

        <div class="flex justify-center">
          <button
            type="button"
            class="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-primary)] text-white shadow-lg ring-4 ring-[var(--color-bg)] transition active:scale-95"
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
              ? 'text-[var(--color-primary)] font-semibold'
              : 'text-slate-500'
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
              ? 'text-[var(--color-primary)] font-semibold'
              : 'text-slate-500'
          "
        >
          <AppIcon name="calendar" :size="20" />
          <span>Plan</span>
        </RouterLink>
      </div>
    </nav>
  </div>
</template>
