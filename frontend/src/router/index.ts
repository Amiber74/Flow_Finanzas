import { createRouter, createWebHistory } from 'vue-router';
import AccountsView from '@/views/AccountsView.vue';
import CreditCardsView from '@/views/CreditCardsView.vue';
import DashboardView from '@/views/DashboardView.vue';
import PlanView from '@/views/PlanView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: DashboardView,
    },
    {
      path: '/tarjetas',
      name: 'credit-cards',
      component: CreditCardsView,
    },
    {
      path: '/cuentas',
      name: 'accounts',
      component: AccountsView,
    },
    {
      path: '/plan',
      name: 'plan',
      component: PlanView,
    },
  ],
});

export default router;
