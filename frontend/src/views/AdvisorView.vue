<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import AppIcon from '@/components/AppIcon.vue';
import { useFinanceStore } from '@/stores/finance.store';
import type { AdvisorHealthLevel, AdvisorTipPriority } from '@/types/finance';
import { formatMoney, formatPeriodLabel } from '@/utils/format';

interface InlineToken {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
}

interface ParsedBlock {
  kind: 'paragraph' | 'bullet';
  tokens: InlineToken[];
}

const store = useFinanceStore();

const draftMessage = ref('');
const messagesContainer = ref<HTMLElement | null>(null);

const overview = computed(() => store.advisorOverview);

const levelMeta = computed(() => {
  const level: AdvisorHealthLevel = overview.value?.healthLevel ?? 'GOOD';
  switch (level) {
    case 'EXCELLENT':
      return {
        label: 'Excelente',
        badgeClass: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
        barClass: 'bg-emerald-400',
      };
    case 'GOOD':
      return {
        label: 'Saludable',
        badgeClass: 'border-sky-500/30 bg-sky-500/15 text-sky-300',
        barClass: 'bg-sky-400',
      };
    case 'WARNING':
      return {
        label: 'Con atención',
        badgeClass: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
        barClass: 'bg-amber-400',
      };
    default:
      return {
        label: 'Ajustada',
        badgeClass: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
        barClass: 'bg-rose-400',
      };
  }
});

function tipBadgeClass(priority: AdvisorTipPriority): string {
  if (priority === 'HIGH') {
    return 'border-rose-500/30 bg-rose-500/15 text-rose-300';
  }
  if (priority === 'MEDIUM') {
    return 'border-amber-500/30 bg-amber-500/15 text-amber-300';
  }
  return 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300';
}

function tipPriorityLabel(priority: AdvisorTipPriority): string {
  if (priority === 'HIGH') return 'Prioritario';
  if (priority === 'MEDIUM') return 'Sugerencia';
  return 'Buen hábito';
}

function tokenizeInline(line: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;

  for (const match of line.matchAll(regex)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push({ text: line.slice(lastIndex, idx) });
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ text: raw.slice(2, -2), bold: true });
    } else if (raw.startsWith('*') && raw.endsWith('*')) {
      tokens.push({ text: raw.slice(1, -1), italic: true });
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push({ text: raw.slice(1, -1), code: true });
    } else {
      tokens.push({ text: raw });
    }
    lastIndex = idx + raw.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ text: line.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ text: line }];
}

// Renderizado estructurado seguro sin v-html (evita XSS).
function parseContentBlocks(content: string): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      continue;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
      blocks.push({
        kind: 'bullet',
        tokens: tokenizeInline(trimmed.slice(2).trim()),
      });
    } else if (/^_.*_$/.test(trimmed) && trimmed.length > 2) {
      blocks.push({
        kind: 'paragraph',
        tokens: [{ text: trimmed.slice(1, -1), italic: true }],
      });
    } else {
      blocks.push({
        kind: 'paragraph',
        tokens: tokenizeInline(trimmed),
      });
    }
  }
  return blocks;
}

function formatMessageTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-AR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

async function scrollToBottom(): Promise<void> {
  await nextTick();
  if (messagesContainer.value) {
    messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
  }
}

async function handleSend(customPrompt?: string): Promise<void> {
  const text = (customPrompt ?? draftMessage.value).trim();
  if (text.length < 2 || store.sendingAdvisorMessage) {
    return;
  }

  if (!customPrompt) {
    draftMessage.value = '';
  }

  await store.sendAdvisorMessage(text);
  await scrollToBottom();
}

function handleComposerKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    void handleSend();
  }
}

async function askAboutTip(title: string): Promise<void> {
  await handleSend(
    `Sobre el punto "${title}", ¿qué pasos concretos me recomendás hacer esta semana según mis saldos?`,
  );
}

watch(
  () => overview.value?.messages.length,
  () => {
    void scrollToBottom();
  },
);

onMounted(async () => {
  if (!store.dashboard) {
    await store.refreshDashboard();
  }
  await store.loadAdvisorOverview();
  await scrollToBottom();
});
</script>

<template>
  <div class="space-y-5">
    <!-- Encabezado y estado de motor -->
    <section class="ff-card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
            <AppIcon name="sparkles" :size="14" />
            Asesor Financiero Híbrido
          </span>
          <span
            v-if="overview"
            class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
            :class="
              overview.aiEnabled
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-sky-500/30 bg-sky-500/10 text-sky-300'
            "
          >
            {{
              overview.aiEnabled
                ? `IA Gemini · ${overview.aiModel}`
                : 'Motor Financiero Local'
            }}
          </span>
        </div>
        <h2 class="mt-1 text-lg font-bold tracking-tight text-slate-50 sm:text-xl">
          Diagnóstico, tips personalizados y consultas sobre tus finanzas
        </h2>
        <p class="mt-0.5 text-xs text-slate-400">
          Analiza tus cuentas, obligaciones, ahorro y cuotas futuras en tiempo real sin exponer identificadores personales.
        </p>
      </div>

      <button
        type="button"
        class="ff-btn-secondary inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 text-xs"
        :disabled="store.loadingAdvisor"
        @click="store.loadAdvisorOverview()"
      >
        <AppIcon
          name="refresh"
          :size="15"
          :class="{ 'animate-spin': store.loadingAdvisor }"
        />
        Actualizar diagnóstico
      </button>
    </section>

    <!-- Loading inicial -->
    <div
      v-if="store.loadingAdvisor && !overview"
      class="grid gap-5 lg:grid-cols-12"
    >
      <div class="h-72 animate-pulse rounded-2xl border border-white/10 bg-[#111827] lg:col-span-4" />
      <div class="h-96 animate-pulse rounded-2xl border border-white/10 bg-[#111827] lg:col-span-8" />
    </div>

    <div
      v-else-if="overview"
      class="grid gap-5 lg:grid-cols-12"
    >
      <!-- Columna izquierda: Salud Financiera + Tips -->
      <aside class="space-y-5 lg:col-span-4">
        <!-- Salud Financiera -->
        <section class="ff-card p-4 sm:p-5">
          <div class="flex items-start justify-between gap-3">
            <div>
              <p class="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Salud Financiera · {{ formatPeriodLabel(overview.metricsSummary.period) }}
              </p>
              <div class="mt-1 flex items-baseline gap-2">
                <span class="tabular-nums text-3xl font-extrabold text-slate-50">
                  {{ overview.healthScore }}
                </span>
                <span class="text-xs font-semibold text-slate-400">/ 100</span>
              </div>
            </div>

            <span
              class="rounded-full border px-2.5 py-0.5 text-xs font-bold"
              :class="levelMeta.badgeClass"
            >
              {{ levelMeta.label }}
            </span>
          </div>

          <div class="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              class="h-full rounded-full transition-all duration-300"
              :class="levelMeta.barClass"
              :style="{ width: `${overview.healthScore}%` }"
            />
          </div>

          <p class="mt-3 text-xs leading-relaxed text-slate-300">
            {{ overview.summary }}
          </p>

          <div class="mt-4 grid grid-cols-2 gap-2.5">
            <div class="ff-card-subtle p-2.5">
              <p class="text-[11px] text-slate-400">Libre ARS</p>
              <p
                class="tabular-nums mt-0.5 text-sm font-bold"
                :class="
                  overview.metricsSummary.freeBalanceArs < 0
                    ? 'text-rose-400'
                    : 'text-emerald-300'
                "
              >
                {{ formatMoney(overview.metricsSummary.freeBalanceArs, 'ARS') }}
              </p>
            </div>
            <div class="ff-card-subtle p-2.5">
              <p class="text-[11px] text-slate-400">Libre USD</p>
              <p
                class="tabular-nums mt-0.5 text-sm font-bold"
                :class="
                  overview.metricsSummary.freeBalanceUsd < 0
                    ? 'text-rose-400'
                    : 'text-sky-300'
                "
              >
                {{ formatMoney(overview.metricsSummary.freeBalanceUsd, 'USD') }}
              </p>
            </div>
            <div class="ff-card-subtle p-2.5">
              <p class="text-[11px] text-slate-400">Ahorro ARS</p>
              <p class="tabular-nums mt-0.5 text-sm font-bold text-slate-100">
                {{ formatMoney(overview.metricsSummary.totalSavingsArs, 'ARS') }}
              </p>
            </div>
            <div class="ff-card-subtle p-2.5">
              <p class="text-[11px] text-slate-400">Tarjetas ciclo</p>
              <p class="tabular-nums mt-0.5 text-sm font-bold text-amber-300">
                {{ formatMoney(overview.metricsSummary.creditCardsCycleArs, 'ARS') }}
              </p>
            </div>
          </div>
        </section>

        <!-- Tips Priorizados -->
        <section class="ff-card p-4 sm:p-5">
          <div class="mb-3 flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-slate-50">Tips para mejorar</h3>
            <span class="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300">
              {{ overview.tips.length }}
            </span>
          </div>

          <div class="space-y-3">
            <article
              v-for="tip in overview.tips"
              :key="tip.id"
              class="ff-card-subtle space-y-2 p-3"
            >
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <span
                  class="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase"
                  :class="tipBadgeClass(tip.priority)"
                >
                  {{ tipPriorityLabel(tip.priority) }}
                </span>
                <span
                  v-if="tip.impactLabel"
                  class="text-[11px] font-semibold text-slate-300"
                >
                  {{ tip.impactLabel }}
                </span>
              </div>

              <h4 class="text-xs font-bold text-slate-100">
                {{ tip.title }}
              </h4>
              <p class="text-xs leading-relaxed text-slate-400">
                {{ tip.description }}
              </p>

              <div class="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
                  :disabled="store.sendingAdvisorMessage"
                  @click="askAboutTip(tip.title)"
                >
                  Profundizar
                </button>
                <RouterLink
                  v-if="tip.actionRoute && tip.actionLabel"
                  :to="tip.actionRoute"
                  class="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  {{ tip.actionLabel }}
                  <AppIcon name="arrow-right" :size="12" />
                </RouterLink>
              </div>
            </article>
          </div>
        </section>
      </aside>

      <!-- Columna derecha: Chat conversacional -->
      <section class="ff-card flex min-w-0 flex-col p-4 sm:p-5 lg:col-span-8">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <h3 class="text-sm font-bold text-slate-50">
              Consultá un escenario o pedí consejos
            </h3>
            <p class="text-[11px] text-slate-400">
              <span class="inline-flex items-center gap-1 text-emerald-300">
                <AppIcon name="lock" :size="11" />
                Historial cifrado AES-256
              </span>
              <span v-if="!overview.aiEnabled">
                · Modo local activo (podés sumar GEMINI_API_KEY en el servidor para IA generativa)
              </span>
            </p>
          </div>

          <button
            type="button"
            class="ff-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            :disabled="overview.messages.length === 0 || store.sendingAdvisorMessage"
            @click="store.clearAdvisorHistory()"
          >
            <AppIcon name="trash" :size="13" />
            Nueva charla
          </button>
        </div>

        <div
          v-if="store.advisorFallbackNotice"
          class="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
        >
          {{ store.advisorFallbackNotice }}
        </div>

        <!-- Lista de mensajes -->
        <div
          ref="messagesContainer"
          class="my-4 min-h-[320px] max-h-[520px] flex-1 space-y-3 overflow-y-auto pr-1"
        >
          <!-- Empty state con preguntas sugeridas -->
          <div
            v-if="overview.messages.length === 0 && !store.sendingAdvisorMessage"
            class="flex h-full flex-col justify-center rounded-2xl border border-dashed border-white/15 bg-[#0d1424]/70 p-5"
          >
            <p class="text-sm font-semibold text-slate-100">
              Contame qué estás evaluando decidir
            </p>
            <p class="mt-1 text-xs text-slate-400">
              Podés preguntarme si te conviene comprar en cuotas, cuánto dolarizar este mes o cómo ordenar tus vencimientos. Probá alguna de estas consultas:
            </p>
            <div class="mt-4 grid gap-2 sm:grid-cols-2">
              <button
                v-for="prompt in overview.suggestedPrompts"
                :key="prompt"
                type="button"
                class="rounded-xl border border-white/10 bg-[#172033] p-3 text-left text-xs text-slate-200 transition hover:border-emerald-500/40 hover:bg-emerald-500/10"
                @click="handleSend(prompt)"
              >
                {{ prompt }}
              </button>
            </div>
          </div>

          <!-- Turnos -->
          <div
            v-for="msg in overview.messages"
            :key="msg.id"
            class="flex"
            :class="msg.role === 'user' ? 'justify-end' : 'justify-start'"
          >
            <div
              class="max-w-[90%] rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed sm:max-w-[82%] sm:text-sm"
              :class="
                msg.role === 'user'
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-slate-50'
                  : 'ff-card-subtle text-slate-100'
              "
            >
              <div class="mb-1.5 flex items-center justify-between gap-3 text-[10px] text-slate-400">
                <span class="font-bold uppercase tracking-wide">
                  {{ msg.role === 'user' ? 'Vos' : 'Asesor' }}
                </span>
                <span class="flex items-center gap-1.5">
                  <span
                    v-if="msg.role === 'assistant'"
                    class="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                    :class="
                      msg.mode === 'GEMINI'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-sky-500/30 bg-sky-500/10 text-sky-300'
                    "
                  >
                    {{ msg.mode === 'GEMINI' ? 'Gemini' : 'Motor local' }}
                  </span>
                  <span>{{ formatMessageTime(msg.createdAt) }}</span>
                </span>
              </div>

              <div class="space-y-1.5">
                <template
                  v-for="(block, idx) in parseContentBlocks(msg.content)"
                  :key="idx"
                >
                  <div
                    v-if="block.kind === 'bullet'"
                    class="flex items-start gap-2 pl-1"
                  >
                    <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                    <p class="min-w-0">
                      <template v-for="(tk, tIdx) in block.tokens" :key="tIdx">
                        <strong v-if="tk.bold" class="font-bold text-slate-50">{{ tk.text }}</strong>
                        <em v-else-if="tk.italic" class="italic text-slate-300">{{ tk.text }}</em>
                        <code v-else-if="tk.code" class="rounded bg-black/30 px-1 py-0.5 text-[11px] text-emerald-300">{{ tk.text }}</code>
                        <span v-else>{{ tk.text }}</span>
                      </template>
                    </p>
                  </div>
                  <p v-else>
                    <template v-for="(tk, tIdx) in block.tokens" :key="tIdx">
                      <strong v-if="tk.bold" class="font-bold text-slate-50">{{ tk.text }}</strong>
                      <em v-else-if="tk.italic" class="italic text-slate-300">{{ tk.text }}</em>
                      <code v-else-if="tk.code" class="rounded bg-black/30 px-1 py-0.5 text-[11px] text-emerald-300">{{ tk.text }}</code>
                      <span v-else>{{ tk.text }}</span>
                    </template>
                  </p>
                </template>
              </div>
            </div>
          </div>

          <!-- Estado respondiendo -->
          <div v-if="store.sendingAdvisorMessage" class="flex justify-start">
            <div class="ff-card-subtle inline-flex items-center gap-2 px-3.5 py-2.5 text-xs text-slate-300">
              <span class="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              Analizando tu situación financiera…
            </div>
          </div>
        </div>

        <!-- Sugerencias rápidas cuando ya hay conversación -->
        <div
          v-if="overview.messages.length > 0"
          class="mb-3 flex flex-wrap gap-1.5"
        >
          <button
            v-for="prompt in overview.suggestedPrompts.slice(0, 3)"
            :key="prompt"
            type="button"
            class="rounded-full border border-white/10 bg-[#172033] px-3 py-1 text-[11px] text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-200 disabled:opacity-50"
            :disabled="store.sendingAdvisorMessage"
            @click="handleSend(prompt)"
          >
            {{ prompt }}
          </button>
        </div>

        <!-- Composer -->
        <form class="space-y-2 border-t border-white/10 pt-3" @submit.prevent="handleSend()">
          <div class="flex flex-col gap-2 sm:flex-row sm:items-end">
            <textarea
              v-model="draftMessage"
              rows="2"
              maxlength="1500"
              class="ff-input resize-none"
              placeholder="Ej: ¿Puedo comprar un celular de $450.000 en 6 cuotas sin desordenar el mes?"
              aria-label="Consulta para el asesor financiero"
              @keydown="handleComposerKeydown"
            />
            <button
              type="submit"
              class="ff-btn-primary inline-flex shrink-0 items-center justify-center gap-2 px-5 py-2.5 text-xs sm:h-[60px]"
              :disabled="draftMessage.trim().length < 2 || store.sendingAdvisorMessage"
            >
              <AppIcon name="send" :size="15" />
              Enviar
            </button>
          </div>
          <div class="flex items-center justify-between text-[11px] text-slate-400">
            <span>Enter envía · Shift+Enter agrega nueva línea</span>
            <span class="tabular-nums">{{ draftMessage.length }}/1500</span>
          </div>
        </form>
      </section>
    </div>
  </div>
</template>
