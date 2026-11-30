import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { advisorService } from '@/services/advisor.service';
import { financeService } from '@/services/finance.service';
import type {
  Account,
  AdvisorChatResponse,
  AdvisorOverview,
  CardsProjection,
  Category,
  CategoryScope,
  CreditCard,
  Currency,
  DashboardData,
  InstallmentPlan,
  PayCycle,
  RecurringExpense,
  SavingsRule,
  Transaction,
} from '@/types/finance';

export interface ToastMessage {
  id: number;
  kind: 'success' | 'error' | 'info';
  text: string;
}

export const useFinanceStore = defineStore('finance', () => {
  const dashboard = ref<DashboardData | null>(null);
  const accounts = ref<Account[]>([]);
  const creditCards = ref<CreditCard[]>([]);
  const installmentPlans = ref<InstallmentPlan[]>([]);
  const projection = ref<CardsProjection | null>(null);
  const recurringExpenses = ref<RecurringExpense[]>([]);
  const savingsRules = ref<SavingsRule[]>([]);
  const categories = ref<Category[]>([]);
  const cycles = ref<PayCycle[]>([]);
  const transactions = ref<Transaction[]>([]);

  const loadingDashboard = ref(false);
  const busyAction = ref(false);
  const errorMessage = ref<string | null>(null);
  const currencyFilter = ref<'ALL' | Currency>('ALL');
  const quickExpenseModalOpen = ref(false);
  const toasts = ref<ToastMessage[]>([]);

  const advisorOverview = ref<AdvisorOverview | null>(null);
  const loadingAdvisor = ref(false);
  const sendingAdvisorMessage = ref(false);
  const advisorFallbackNotice = ref<string | null>(null);

  let nextToastId = 1;

  const activeCycle = computed(() => dashboard.value?.activeCycle ?? null);
  const operatingAccounts = computed(() =>
    accounts.value.filter((a) => a.type !== 'SAVINGS' && a.isActive),
  );
  const savingsAccounts = computed(() =>
    accounts.value.filter((a) => a.type === 'SAVINGS' && a.isActive),
  );
  const expenseCategories = computed(() =>
    categories.value.filter(
      (c) => c.isActive && (c.scope === 'EXPENSE' || c.scope === 'BOTH'),
    ),
  );
  const incomeCategories = computed(() =>
    categories.value.filter(
      (c) => c.isActive && (c.scope === 'INCOME' || c.scope === 'BOTH'),
    ),
  );

  function notify(kind: ToastMessage['kind'], text: string): void {
    const id = nextToastId++;
    toasts.value.push({ id, kind, text });
    window.setTimeout(() => {
      dismissToast(id);
    }, 4200);
  }

  function dismissToast(id: number): void {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  async function refreshDashboard(): Promise<void> {
    loadingDashboard.value = true;
    errorMessage.value = null;
    try {
      const [dash, cards, accs, cats] = await Promise.all([
        financeService.getDashboard(),
        financeService.getCreditCards(),
        financeService.getAccounts(),
        financeService.getCategories(),
      ]);
      dashboard.value = dash;
      creditCards.value = cards;
      accounts.value = accs;
      categories.value = cats;
      void loadAdvisorOverview(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No pudimos conectar con el servidor.';
      errorMessage.value = msg;
    } finally {
      loadingDashboard.value = false;
    }
  }

  async function loadCardsData(months = 12): Promise<void> {
    const [cards, plans, proj, cats] = await Promise.all([
      financeService.getCreditCards(),
      financeService.getInstallmentPlans(),
      financeService.getCardsProjection(
        dashboard.value?.period,
        months,
      ),
      financeService.getCategories(),
    ]);
    creditCards.value = cards;
    installmentPlans.value = plans;
    projection.value = proj;
    categories.value = cats;
  }

  async function loadPlanData(): Promise<void> {
    const [accs, recurring, rules, allCycles, txs, cats] = await Promise.all([
      financeService.getAccounts(),
      financeService.getRecurringExpenses(),
      financeService.getSavingsRules(),
      financeService.getPayCycles(),
      financeService.getTransactions({ limit: 80 }),
      financeService.getCategories(),
    ]);
    accounts.value = accs;
    recurringExpenses.value = recurring;
    savingsRules.value = rules;
    cycles.value = allCycles;
    transactions.value = txs;
    categories.value = cats;
  }

  async function createCategoryQuick(payload: {
    name: string;
    scope: CategoryScope;
    color?: string;
  }): Promise<Category | null> {
    try {
      const created = await financeService.createCategory(payload);
      categories.value = await financeService.getCategories();
      notify('success', `Categoría "${created.name}" creada.`);
      return created;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo crear la categoría.';
      notify('error', msg);
      return null;
    }
  }

  async function runAction<T>(
    task: () => Promise<T>,
    successMsg?: string,
  ): Promise<T | null> {
    busyAction.value = true;
    try {
      const result = await task();
      await refreshDashboard();
      if (successMsg) {
        notify('success', successMsg);
      }
      return result;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Error al ejecutar la operación.';
      notify('error', msg);
      return null;
    } finally {
      busyAction.value = false;
    }
  }

  async function loadAdvisorOverview(silent = false): Promise<void> {
    loadingAdvisor.value = true;
    try {
      advisorOverview.value = await advisorService.getOverview();
    } catch (err) {
      if (!silent && !advisorOverview.value) {
        const msg =
          err instanceof Error
            ? err.message
            : 'No pudimos cargar el diagnóstico del asesor.';
        notify('error', msg);
      }
    } finally {
      loadingAdvisor.value = false;
    }
  }

  async function sendAdvisorMessage(
    message: string,
  ): Promise<AdvisorChatResponse | null> {
    const trimmed = message.trim();
    if (trimmed.length < 2) {
      return null;
    }

    sendingAdvisorMessage.value = true;
    advisorFallbackNotice.value = null;
    try {
      const response = await advisorService.sendMessage(trimmed);
      advisorFallbackNotice.value = response.fallbackNotice;
      if (advisorOverview.value) {
        advisorOverview.value = {
          ...advisorOverview.value,
          messages: [
            ...advisorOverview.value.messages,
            response.userMessage,
            response.assistantMessage,
          ],
        };
      } else {
        await loadAdvisorOverview();
      }
      return response;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No pudimos procesar tu consulta con el asesor.';
      notify('error', msg);
      return null;
    } finally {
      sendingAdvisorMessage.value = false;
    }
  }

  async function clearAdvisorHistory(): Promise<void> {
    try {
      await advisorService.clearMessages();
      advisorFallbackNotice.value = null;
      if (advisorOverview.value) {
        advisorOverview.value = {
          ...advisorOverview.value,
          messages: [],
        };
      }
      notify('success', 'Historial del asesor reiniciado.');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No pudimos reiniciar la conversación.';
      notify('error', msg);
    }
  }

  function resetState(): void {
    dashboard.value = null;
    accounts.value = [];
    creditCards.value = [];
    installmentPlans.value = [];
    projection.value = null;
    recurringExpenses.value = [];
    savingsRules.value = [];
    categories.value = [];
    cycles.value = [];
    transactions.value = [];
    errorMessage.value = null;
    quickExpenseModalOpen.value = false;
    advisorOverview.value = null;
    loadingAdvisor.value = false;
    sendingAdvisorMessage.value = false;
    advisorFallbackNotice.value = null;
  }

  return {
    dashboard,
    accounts,
    creditCards,
    installmentPlans,
    projection,
    recurringExpenses,
    savingsRules,
    categories,
    cycles,
    transactions,
    loadingDashboard,
    busyAction,
    errorMessage,
    currencyFilter,
    quickExpenseModalOpen,
    toasts,
    advisorOverview,
    loadingAdvisor,
    sendingAdvisorMessage,
    advisorFallbackNotice,
    activeCycle,
    operatingAccounts,
    savingsAccounts,
    expenseCategories,
    incomeCategories,
    notify,
    dismissToast,
    refreshDashboard,
    loadCardsData,
    loadPlanData,
    loadAdvisorOverview,
    sendAdvisorMessage,
    clearAdvisorHistory,
    createCategoryQuick,
    runAction,
    resetState,
  };
});
