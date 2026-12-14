import { createRouter, createWebHistory } from 'vue-router';
import HomeView from '../views/HomeView.vue';
import CreateWishView from '../views/CreateWishView.vue';
import MyCardsView from '../views/MyCardsView.vue';
import CardView from '../views/CardView.vue';
import AdminView from '../views/AdminView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/tao-loi-chuc',
      name: 'create-wish',
      component: CreateWishView,
    },
    {
      path: '/da-tao',
      name: 'my-cards',
      component: MyCardsView,
    },
    {
      path: '/card/:id',
      alias: '/thiep/:id',
      name: 'card-view',
      component: CardView,
    },
    {
      path: '/admin',
      name: 'admin',
      component: AdminView,
    },
  ],
  scrollBehavior(to) {
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth' };
    }
    return { top: 0, behavior: 'smooth' };
  },
});

export default router;
