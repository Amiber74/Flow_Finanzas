import { createRouter, createWebHistory } from 'vue-router';
import AccountsView from '@/views/AccountsView.vue';
import AdvisorView from '@/views/AdvisorView.vue';
import CreditCardsView from '@/views/CreditCardsView.vue';
import DashboardView from '@/views/DashboardView.vue';
import PlanView from '@/views/PlanView.vue';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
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
    {
      path: '/asesor',
      name: 'advisor',
      component: AdvisorView,
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
});

export default router;
